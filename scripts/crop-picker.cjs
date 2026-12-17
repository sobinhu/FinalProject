// Node.js 22+ with sharp: npm install --no-save --package-lock=false sharp
// Run from the project root: node scripts/crop-picker.cjs
const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');
const root = path.resolve(__dirname, '../assets/images/characters');
// Exclude preview and obsolete raster meters/values (now drawn in CSS).
const pickerLayer = /^(background|character|effect|attribute|slogan|rank|star[1-9]\d*|stats|nameplate|power)\.png$/;

async function crop(source, target) {
  const { data, info: { width: originalWidth, height: originalHeight } } =
    await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let x = originalWidth, y = originalHeight, right = -1, bottom = -1;
  for (let row = 0, a = 3; row < originalHeight; row++) {
    for (let col = 0; col < originalWidth; col++, a += 4) {
      if (data[a] === 0) continue;
      x = Math.min(x, col);
      y = Math.min(y, row);
      right = Math.max(right, col);
      bottom = row;
    }
  }
  // PNG requires at least one pixel, even for an empty layer.
  if (right < 0) x = y = right = bottom = 0;
  const width = right - x + 1, height = bottom - y + 1;
  if (width === originalWidth && height === originalHeight) {
    await fs.copyFile(source, target);
  } else {
    await sharp(source).extract({ left: x, top: y, width, height })
      .keepIccProfile().png({ palette: false }).toFile(target);
  }
  return { originalWidth, originalHeight, x, y, width, height };
}

async function main() {
  const manifest = {};
  for (const folder of (await fs.readdir(root)).sort()) {
    const dir = path.join(root, folder, 'layers');
    let files;
    try {
      files = (await fs.readdir(dir)).filter(file => pickerLayer.test(file)).sort();
    } catch (error) {
      if (['ENOTDIR', 'ENOENT'].includes(error.code)) continue;
      throw error;
    }
    if (!files.length) continue;
    const output = path.join(dir, 'optimized');
    await fs.mkdir(output, { recursive: true });
    const layers = manifest[folder.normalize('NFC')] = {};
    let before = 0, after = 0;
    for (const file of files) {
      const box = await crop(path.join(dir, file), path.join(output, file));
      if (file === 'background.png') {
        await sharp(path.join(output, file)).keepIccProfile()
          .webp({ quality: 92, effort: 6, smartSubsample: true })
          .toFile(path.join(output, 'background.webp'));
        box.webp = true;
      }
      layers[path.basename(file, '.png')] = box;
      before += box.originalWidth * box.originalHeight;
      after += box.width * box.height;
    }
    console.log(folder, files.length, before, after);
  }
  await fs.writeFile(path.join(root, 'picker-layers.json'), JSON.stringify(manifest, null, 2) + '\n');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
