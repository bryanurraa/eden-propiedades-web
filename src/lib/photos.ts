import fs from 'node:fs';
import path from 'node:path';
import { SMALL_WIDTHS, smallPhotoPath } from '../../scripts/small-photos.mjs';
import { withBase } from '../config/site';

const FULL_WIDTH = 1440;

const listSmallWidths = (src: string): number[] =>
  src.startsWith('/') && /\.webp$/i.test(src)
    ? SMALL_WIDTHS.filter((width) => fs.existsSync(path.join(process.cwd(), 'public', smallPhotoPath(src, width))))
    : [];

/**
 * Atributos para que cada pantalla baje la foto del tamano que necesita. Vacio si no tiene copias livianas.
 * En celular conviene pedir menos ancho que el real (75vw): si no, los de pantalla muy fina bajan la foto completa.
 */
export function photoSet(src: string, sizes: string): { srcset?: string; sizes?: string } {
  const widths = listSmallWidths(src);
  if (widths.length === 0) return {};
  const options = widths.map((width) => `${encodeURI(withBase(smallPhotoPath(src, width)))} ${width}w`);
  return { srcset: [...options, `${encodeURI(withBase(src))} ${FULL_WIDTH}w`].join(', '), sizes };
}

export function smallPhoto(src: string): string {
  const [width] = listSmallWidths(src);
  return withBase(width ? smallPhotoPath(src, width) : src);
}
