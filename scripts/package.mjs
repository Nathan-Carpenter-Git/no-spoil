// Builds the store uploads: dist/no-spoil-<version>-chrome.zip and
// dist/no-spoil-<version>-firefox.zip. Run with: npm run package
//
// extension/manifest.json works in both browsers for development. Each
// store gets only the keys its browser uses.
import { cp, mkdir, rm, readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const source = path.join(root, 'extension');
const dist = path.join(root, 'dist');
const manifest = JSON.parse(await readFile(path.join(source, 'manifest.json'), 'utf8'));

const builds = {
  chrome: (m) => {
    delete m.browser_specific_settings;
    m.background = { service_worker: 'background.js' };
    return m;
  },
  firefox: (m) => {
    delete m.minimum_chrome_version;
    m.background = { scripts: m.background.scripts };
    return m;
  },
};

await rm(dist, { recursive: true, force: true });
for (const [browser, adapt] of Object.entries(builds)) {
  const dir = path.join(dist, browser);
  await mkdir(dir, { recursive: true });
  await cp(source, dir, { recursive: true });
  await writeFile(path.join(dir, 'manifest.json'), JSON.stringify(adapt(structuredClone(manifest)), null, 2) + '\n');
  const zip = path.join(dist, `no-spoil-${manifest.version}-${browser}.zip`);
  execFileSync(path.join(root, 'node_modules/.bin/web-ext'), ['build', '--source-dir', dir, '--artifacts-dir', dist, '--filename', path.basename(zip), '--overwrite-dest'], { stdio: 'inherit' });
  console.log(`built ${path.relative(root, zip)}`);
}
