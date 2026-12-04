import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root, 'dist');
const manifest = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'));
const assets = Object.create(null);
const files = Object.create(null);
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');

for (const entry of readdirSync(dist, { recursive: true, withFileTypes: true })) {
  if (entry.isDirectory()) continue;
  const source = join(entry.parentPath, entry.name);
  const name = relative(dist, source).split(sep).join('/');
  if (!entry.isFile() || name === 'manifest.json' || name === 'signature.json') {
    throw new Error(`Unexpected build output: ${name}`);
  }
  assets[name] = readFileSync(source);
}

if (!assets[manifest.entry]) throw new Error(`Missing built entry: ${manifest.entry}`);
for (const name of Object.keys(assets).sort()) files[name] = hash(assets[name]);

const archive = zipSync(
  {
    'manifest.json': Buffer.from(JSON.stringify({ ...manifest, files })),
    ...Object.fromEntries(Object.keys(files).map((name) => [name, assets[name]])),
  },
  { level: 6, mtime: new Date(1980, 0, 1), os: 3, attrs: (0o100644 << 16) >>> 0 },
);

const release = join(root, 'release');
const output = join(release, `chess-3d-${manifest.version}-unsigned.zip`);
mkdirSync(release, { recursive: true });
writeFileSync(output, archive);
console.log(`${output} (${archive.length} bytes, SHA-256 ${hash(archive)})`);
