import fs from 'node:fs';
import path from 'node:path';

/** Anchos de las copias livianas para celular. La foto completa mide hasta 1440. */
export const SMALL_WIDTHS = [640, 960];

export const smallPhotoPath = (file, width) => file.replace(/\.webp$/i, `-${width}.webp`);

/**
 * Deja una foto en la pagina junto a sus copias livianas (`foto-640.webp`).
 * Se guardan al lado de `photo.cacheFile` para no rehacerlas en cada sincronizacion.
 */
export async function publishPhoto(dir, photo, sharp) {
  const target = path.join(dir, photo.filename);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(target, photo.buf);
  if (!sharp || !/\.webp$/i.test(photo.filename)) return;
  for (const width of SMALL_WIDTHS) {
    const cached = `${photo.cacheFile}.${width}.webp`;
    if (!photo.fromCache || !fs.existsSync(cached)) {
      await sharp(photo.buf).resize({ width, withoutEnlargement: true }).webp({ quality: 75 }).toFile(cached);
    }
    fs.copyFileSync(cached, smallPhotoPath(target, width));
  }
}
