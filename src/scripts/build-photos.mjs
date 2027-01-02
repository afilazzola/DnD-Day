// Regenerates web-sized photos, gallery thumbnails, the transparent logo and
// the social share image. Run from src/:  node scripts/build-photos.mjs
// The originals in public/gallery and public/images are never modified.
import sharp from 'sharp';
import fs from 'node:fs';

const GALLERY = 'public/gallery';
const OUT = 'public/photos';
fs.mkdirSync(`${OUT}/thumbs`, { recursive: true });

// name -> [source, brightness, optional crop as fractions: left, top, width, height]
const photos = {
  'dm-reading': ['IMG_2592', 1.08],
  'table-round': ['IMG_2594', 1.05],
  'whole-room': ['IMG_2595', 1.08],
  'dm-airships': ['IMG_2599', 1.35],
  'miniatures': ['IMG_2602', 1.05],
  'table-watching': ['IMG_2611', 1.05],
  'cathedral-table': ['IMG_2613', 1.12],
  'table-laughing': ['IMG_2616', 1.05],
  'stone-arch': ['IMG_2623', 1.05, [0, 0.08, 1, 0.62]],
  'ruins': ['IMG_2625', 1.12],
  'dm-dice': ['IMG_2626', 1.1],
  'terrain-table': ['IMG_2631', 1.5, [0.17, 0.58, 0.48, 0.25]],
  'watchtower': ['IMG_2605', 1.7, [0.26, 0.31, 0.5, 0.25]],
  'group': ['IMG_2631', 1.4, [0.02, 0.2, 0.93, 0.7]],
};

// Illustrations kept from Part One: name -> [source, width, height, crop position]
const art = {
  'athkatla': ['athkalta', 1400, 700, 'centre'],
  'blackmantle': ['High_Forgemaster_Blackmantle', 800, 1000, 'top'],
  'duergar': ['Blackmantle_Duergar', 800, 1000, 'centre'],
  'orcs': ['Orc_War-Clans', 800, 1000, 'centre'],
};

// Photos of the Alandor Keep model. The model is real, the landscape around it was added.
const build = ['alandor-keep-build.jpg', 'alandor-keep-gate.png'];

async function load([id, brightness, crop]) {
  const input = await sharp(`${GALLERY}/${id}.jpg`).rotate().toBuffer();
  let img = sharp(input);
  if (crop) {
    const { width, height } = await sharp(input).metadata();
    img = img.extract({
      left: Math.round(width * crop[0]),
      top: Math.round(height * crop[1]),
      width: Math.round(width * crop[2]),
      height: Math.round(height * crop[3]),
    });
  }
  return img.modulate({ brightness });
}

await Promise.all([
  ...Object.entries(photos).map(async ([name, spec]) =>
    (await load(spec)).resize({ width: 1400, withoutEnlargement: true }).webp({ quality: 78 }).toFile(`${OUT}/${name}.webp`)
  ),
  ...Object.entries(art).map(([name, [file, width, height, position]]) =>
    sharp(`public/images/${file}.jpg`).resize(width, height, { fit: 'cover', position }).webp({ quality: 80 }).toFile(`${OUT}/${name}.webp`)
  ),
  ...build.map((file) =>
    sharp(`public/images/${file}`).webp({ quality: 84 }).toFile(`${OUT}/${file.replace(/\.\w+$/, '.webp')}`)
  ),
  ...fs.readdirSync(GALLERY).map((file) =>
    sharp(`${GALLERY}/${file}`).rotate().resize(480, 480, { fit: 'cover' }).webp({ quality: 72 })
      .toFile(`${OUT}/thumbs/${file.replace(/\.jpg$/i, '.webp')}`)
  ),
]);

// Social share image
await (await load(photos.group)).resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 82 }).toFile('public/images/og-image.jpg');

// Logo: turn the solid black background into transparency (brightness becomes alpha)
const { data, info } = await sharp('public/images/logo.png').removeAlpha().raw().toBuffer({ resolveWithObject: true });
const rgba = Buffer.alloc(info.width * info.height * 4);
for (let i = 0; i < info.width * info.height; i++) {
  const [r, g, b] = [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]];
  const max = Math.max(r, g, b);
  const a = max < 24 ? 0 : max;
  if (a) [r, g, b].forEach((v, c) => (rgba[i * 4 + c] = Math.min(255, Math.round((v * 255) / max))));
  rgba[i * 4 + 3] = a;
}
const cut = await sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
await sharp(cut).trim().resize({ height: 180 }).png({ palette: true }).toFile('public/images/logo-transparent.png');
