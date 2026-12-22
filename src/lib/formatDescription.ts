export type DescriptionBlock =
  | { type: 'heading'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; items: string[] };

/**
 * Elimina cualquier emoji, flecha decorativa o simbolo (incluso en medio del texto)
 * y normaliza fuentes decorativas Unicode (tipicas de posts de Instagram)
 * para garantizar una lectura limpia y editorial.
 */
export function stripAllDecorativeEmojis(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{23E9}-\u{23FA}\u{FE0F}\u{200D}]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Formatea y alinea automaticamente el texto libre de `Descripcion_Comercial`
 * (incluso si proviene de posts de Instagram/WordPress con emojis, destellos,
 * guiones dispares, hashtags o telefonos repetidos) para renderizarlo limpio y consistente.
 */
export function parseCommercialDescription(raw = ''): DescriptionBlock[] {
  if (!raw || !raw.trim()) return [];

  const rawLines = raw
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.replace(/\u200b/g, '').trim());

  const blocks: DescriptionBlock[] = [];
  let currentList: string[] = [];

  const flushList = () => {
    if (currentList.length === 0) return;
    // Un punto suelto se lee mejor como una frase
    blocks.push(currentList.length === 1 ? { type: 'paragraph', text: currentList[0] } : { type: 'list', items: currentList });
    currentList = [];
  };

  // Patrones de cierre repetitivo de redes/WP que la ficha ya muestra en su columna de contacto
  const skipLinePatterns = [
    /^#[a-zA-ZáéíóúñÁÉÍÓÚÑ0-9_]+(\s+#[a-zA-ZáéíóúñÁÉÍÓÚÑ0-9_]+)*$/,
    /^(?:contacto(?:\s+y\s+consultas)?|agenda\s+tu\s+visita(?:\s+con\s+nosotros)?|whatsapp|web)\s*[:\-]?\s*(?:\+?\d[\d\s-]{7,}|www\.[^\s]+|\.)?$/i,
    /^\+?56\s*9?\s*9410\s*0285\s*$/i,
    /^(?:https?:\/\/)?(?:www\.)?eden-propiedades\.cl?\s*$/i,
    /^eden\s+propiedades(?:\s*[|·\-].*)?$/i,
    /^(?:conectamos\s+personas\s+con\s+nuevos\s+comienzos|dedicaci[oó]n\s+y\s+compromiso\s+en\s+cada\s+propiedad)\.?$/i,
  ];

  const leadingEmojiRe =
    /^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\uFE0F\u200D]+\s*/u;

  const isBulletLine = (line: string): boolean => {
    if (/^[-–—•*✓✔▪▫➤►]\s+/.test(line)) return true;
    if (
      leadingEmojiRe.test(line) &&
      line.length <= 130 &&
      !/^(?:¡|!|descubre|disfruta|haz\s+de|te\s+invitamos|oportunidad|el\s+equilibrio)/i.test(
        line.replace(leadingEmojiRe, '').trim()
      )
    ) {
      return true;
    }
    return false;
  };

  const isHeadingLine = (line: string): boolean => {
    const clean = stripAllDecorativeEmojis(line);
    if (!clean || clean.length > 72) return false;
    if (/:$/.test(clean) && !/\$\d/.test(clean) && !/modalidad\s+de\s+venta|valor/i.test(clean)) {
      return true;
    }
    if (
      /^(?:caracter[ií]sticas(?:\s+principales|\s+de\s+la\s+propiedad|\s+del\s+departamento)?|distribuci[oó]n(?:\s+interior)?|equipamiento(?:\s+del\s+condominio)?|ubicaci[oó]n\s+y\s+conectividad|entorno\s+y\s+servicios|detalles\s+destacados)$/i.test(
        clean
      )
    ) {
      return true;
    }
    return false;
  };

  let loneBullet = false;
  for (const line of rawLines) {
    // Una linea en blanco no corta la lista: en los avisos suele haber una entre cada punto
    if (!line) continue;

    // En muchos avisos el punto viene solo en una linea y su texto en la siguiente
    if (/^[-–—•*✓✔▪▫➤►]$/.test(line)) {
      loneBullet = true;
      continue;
    }
    const afterBullet = loneBullet;
    loneBullet = false;

    const noTags = line.replace(/(?:\s+#[a-zA-ZáéíóúñÁÉÍÓÚÑ0-9_]+){2,}$/, '').trim();
    const cleanedForSkip = stripAllDecorativeEmojis(noTags);
    if (!cleanedForSkip || skipLinePatterns.some((re) => re.test(cleanedForSkip))) {
      continue;
    }

    if (!afterBullet && isHeadingLine(noTags)) {
      flushList();
      const title = stripAllDecorativeEmojis(noTags).replace(/:$/, '').trim();
      if (title) blocks.push({ type: 'heading', text: title });
      continue;
    }

    if (afterBullet || isBulletLine(noTags)) {
      const cleanedItem = stripAllDecorativeEmojis(
        noTags
          .replace(/^[-–—•*✓✔▪▫➤►]\s+/, '')
          .replace(leadingEmojiRe, '')
          .replace(/^[-–—•*]\s+/, '')
      );
      if (cleanedItem) currentList.push(cleanedItem);
      continue;
    }

    flushList();
    const cleanPara = stripAllDecorativeEmojis(noTags);
    if (cleanPara) {
      blocks.push({ type: 'paragraph', text: cleanPara });
    }
  }

  flushList();
  // Un titulo final sin nada debajo anunciaba el telefono, que ya esta en la columna de contacto
  while (blocks.at(-1)?.type === 'heading') blocks.pop();
  return blocks;
}
