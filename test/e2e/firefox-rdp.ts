import net from 'node:net';

type Packet = Record<string, any>;

/**
 * A minimal client for Firefox's remote debugging protocol, enough to install
 * an unpacked extension as a temporary add-on (like about:debugging) and to
 * run code in its background page. Firefox must be started with
 * `-start-debugger-server <port>`.
 *
 * Each packet is `<byte length>:<JSON>`. Requests to an actor are answered in
 * order; some answers arrive later as separate event packets.
 */
export class FirefoxRemote {
  private buffer = Buffer.alloc(0);
  private pending = new Map<string, { resolve: (p: Packet) => void; reject: (e: Error) => void }[]>();
  private listeners: ((p: Packet) => boolean)[] = [];
  /** Event packets nobody was waiting for yet. */
  private events: Packet[] = [];
  private targets = new Map<string, Promise<Packet>>();
  private evaluations = 0;

  private constructor(private socket: net.Socket) {
    socket.on('data', (chunk) => this.receive(chunk));
    socket.on('close', () => this.failAll(new Error('Firefox closed the debugging connection')));
    socket.on('error', (error) => this.failAll(error));
  }

  static async connect(port: number): Promise<FirefoxRemote> {
    const remote = new FirefoxRemote(await connectWithRetries(port));
    await remote.nextFrom('root'); // greeting
    return remote;
  }

  /** Sends a request and resolves with the actor's reply. */
  request(to: string, type: string, args: Packet = {}): Promise<Packet> {
    const reply = this.nextFrom(to);
    const json = JSON.stringify({ to, type, ...args });
    this.socket.write(`${Buffer.byteLength(json)}:${json}`);
    return reply.then((packet) => {
      if (packet.error) throw new Error(`${type} failed: ${packet.error}: ${packet.message ?? ''}`);
      return packet;
    });
  }

  async installTemporaryAddon(addonPath: string): Promise<void> {
    const root = await this.request('root', 'getRoot');
    await this.request(root.addonsActor, 'installTemporaryAddon', { addonPath });
  }

  /** Runs `code` (an expression, may be a promise) in an add-on's background page and returns its value. */
  async evaluateInAddon(addonId: string, code: string): Promise<unknown> {
    const { addons } = await this.request('root', 'listAddons');
    const addon = addons.find((a: Packet) => a.id === addonId);
    if (!addon) throw new Error(`Add-on ${addonId} is not installed`);
    if (!this.targets.has(addon.actor)) this.targets.set(addon.actor, this.backgroundTarget(addon.actor));
    const form = await this.targets.get(addon.actor)!;
    // The console can't await, so the code stores its result in a global
    // that is read back until it's there.
    const slot = `__noSpoilTest${++this.evaluations}`;
    await this.evaluate(form.consoleActor, `(async () => {
      try { globalThis.${slot} = { value: JSON.stringify(await (${code})) }; }
      catch (error) { globalThis.${slot} = { error: String(error) }; }
    })(); undefined`);
    for (let attempt = 0; attempt < 100; attempt++) {
      const outcome = await this.evaluate(form.consoleActor, `JSON.stringify(globalThis.${slot} ?? null)`);
      const parsed = JSON.parse(outcome as string);
      if (parsed?.error) throw new Error(`Evaluation failed: ${parsed.error}`);
      if (parsed) return parsed.value === undefined ? undefined : JSON.parse(parsed.value);
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error(`Evaluation did not finish: ${code}`);
  }

  /** Evaluates `text` synchronously in a console actor and returns the raw result. */
  private async evaluate(consoleActor: string, text: string): Promise<unknown> {
    const { resultID } = await this.request(consoleActor, 'evaluateJSAsync', { text });
    const result = await this.event((p) => p.type === 'evaluationResult' && p.resultID === resultID);
    if (result.hasException) throw new Error(`Evaluation failed: ${JSON.stringify(result.exceptionMessage)}`);
    return result.result?.type === 'undefined' ? undefined : result.result;
  }

  /** Finds the add-on's background page through its descriptor's watcher. */
  private async backgroundTarget(descriptorActor: string): Promise<Packet> {
    const { actor: watcher } = await this.request(descriptorActor, 'getWatcher', { isServerTargetSwitchingEnabled: true });
    await this.request(watcher, 'watchTargets', { targetType: 'frame' });
    // The first frame may be a placeholder document; the background page's
    // URL ends in _generated_background_page.html.
    for (;;) {
      const { target } = await this.event((p) => p.type === 'target-available-form' && p.from === watcher);
      if (String(target.url).includes('background')) return target;
    }
  }

  close() {
    this.socket.destroy();
  }

  private nextFrom(actor: string): Promise<Packet> {
    return new Promise((resolve, reject) => {
      const queue = this.pending.get(actor) ?? [];
      queue.push({ resolve, reject });
      this.pending.set(actor, queue);
    });
  }

  /** Resolves with the first event, received already or later, that matches. */
  private event(matches: (p: Packet) => boolean): Promise<Packet> {
    const index = this.events.findIndex(matches);
    if (index >= 0) return Promise.resolve(this.events.splice(index, 1)[0]);
    return new Promise((resolve) => {
      const listener = (packet: Packet) => {
        if (!matches(packet)) return false;
        this.listeners = this.listeners.filter((l) => l !== listener);
        resolve(packet);
        return true;
      };
      this.listeners.push(listener);
    });
  }

  private receive(chunk: Buffer) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    for (;;) {
      const colon = this.buffer.indexOf(':');
      if (colon < 0) return;
      const length = Number(this.buffer.subarray(0, colon).toString());
      if (this.buffer.length < colon + 1 + length) return;
      const packet: Packet = JSON.parse(this.buffer.subarray(colon + 1, colon + 1 + length).toString());
      this.buffer = this.buffer.subarray(colon + 1 + length);
      // Event packets carry a "type"; replies to requests don't, except errors.
      const isReply = !packet.type || packet.error;
      if (isReply) {
        this.pending.get(packet.from)?.shift()?.resolve(packet);
      } else if (!this.listeners.some((listener) => listener(packet))) {
        this.events.push(packet);
        if (this.events.length > 200) this.events.shift();
      }
    }
  }

  private failAll(error: Error) {
    for (const queue of this.pending.values()) for (const waiter of queue) waiter.reject(error);
    this.pending.clear();
  }
}

/** Firefox opens the debugger port a moment after the browser starts. */
async function connectWithRetries(port: number, attempts = 50): Promise<net.Socket> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await new Promise<net.Socket>((resolve, reject) => {
        const socket = net.connect(port, '127.0.0.1', () => resolve(socket));
        socket.once('error', reject);
      });
    } catch (error) {
      if (attempt >= attempts) throw error;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
}

/** Asks the OS for a free TCP port. */
export function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as net.AddressInfo;
      server.close(() => resolve(port));
    });
    server.once('error', reject);
  });
}
