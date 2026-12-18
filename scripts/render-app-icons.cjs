const path = require('node:path');
const fs = require('node:fs/promises');
const sharp = require('sharp');

const root = path.resolve(__dirname, '..');
const source = path.join(root, 'assets/images/icon-source.png');
const outputs = [
  ['assets/images/icon-192.png', 192],
  ['assets/images/icon-512.png', 512],
  ['assets/images/icon-maskable-512.png', 512],
  ['assets/line/profile-icon.png', 640]
];

// Store the exact search PNG as a single ICO entry, without re-encoding it.
async function renderFavicon() {
  const png = await fs.readFile(path.join(root, 'assets/images/icon-192.png'));
  const header = Buffer.alloc(22);
  header.writeUInt16LE(1, 2); // ICO
  header.writeUInt16LE(1, 4); // one directory entry
  header[6] = header[7] = 192;
  header.writeUInt16LE(1, 10);
  header.writeUInt16LE(32, 12);
  header.writeUInt32LE(png.length, 14);
  header.writeUInt32LE(header.length, 18);
  await fs.writeFile(path.join(root, 'favicon.ico'), Buffer.concat([header, png]));
}

const selected = process.argv.includes('--favicon-only') ? [] : outputs;
Promise.all(selected.map(async ([name, size]) => {
  const target = path.join(root, name);
  const info = await sharp(source).resize(size, size).png({ compressionLevel: 9 }).toFile(target);
  process.stdout.write(`${name}: ${info.width}x${info.height}\n`);
})).then(renderFavicon).catch(error => { console.error(error); process.exitCode = 1; });
