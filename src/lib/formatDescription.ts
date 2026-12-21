export type DescriptionBlock =
  | { type: 'heading'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; items: string[] };

/**
 * Formatea y alinea automaticamente el texto libre de `Descripcion_Comercial`
 * (incluso si proviene de posts de Instagram/WordPress con emojis, guiones dispares,
 * hashtags o telefonos repetidos) para renderizarlo limpio y consistente en la ficha.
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
    if (currentList.length > 0) {
      blocks.push({ type: 'list', items: currentList });
      currentList = [];
    }
  };

  // Patrones de cierre repetitivo de redes/WP que la ficha ya muestra en su tarjeta lateral
  const skipLinePatterns = [
    /^#[a-zA-ZáéíóúñÁÉÍÓÚÑ0-9_]+(\s+#[a-zA-ZáéíóúñÁÉÍÓÚÑ0-9_]+)*$/,
    /^(?:📲|📞|🌐|🏢|✉️)?\s*(?:contacto(?:\s+y\s+consultas)?|agenda\s+tu\s+visita|whatsapp|web)\s*[:\-]?\s*(?:\+?\d[\d\s-]{7,}|www\.[^\s]+)?$/i,
    /^(?:📲|📞)?\s*\+?56\s*9?\s*9410\s*0285\s*$/i,
    /^(?:🌐)?\s*(?:https?:\/\/)?(?:www\.)?eden-propiedades\.cl?\s*$/i,
    /^(?:🏢)?\s*eden\s+propiedades(?:\s*[|·\-].*)?$/i,
    /^(?:conectamos\s+personas\s+con\s+nuevos\s+comienzos|dedicaci[oó]n\s+y\s+compromiso\s+en\s+cada\s+propiedad)\.?$/i,
  ];

  // Emojis frecuentes al inicio de viñetas inmobiliarias
  const leadingEmojiRe =
    /^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\u200D]+\s*/u;

  const isBulletLine = (line: string): boolean => {
    if (/^[-–—•*✓✔▪▫➤►]\s+/.test(line)) return true;
    // Linea corta que comienza con emoji de atributo (dormitorios, banos, m2, piscina, etc.)
    if (leadingEmojiRe.test(line) && line.length <= 130 && !/^(?:¡|!|descubre|disfruta|haz\s+de|te\s+invitamos|oportunidad)/i.test(line.replace(leadingEmojiRe, ''))) {
      return true;
    }
    return false;
  };

  const isHeadingLine = (line: string): boolean => {
    const clean = line.replace(leadingEmojiRe, '').trim();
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

  for (const line of rawLines) {
    if (!line) {
      flushList();
      continue;
    }

    if (skipLinePatterns.some((re) => re.test(line))) {
      continue;
    }

    // Remover hashtags sueltos al final de una linea normal
    const withoutTrailingTags = line.replace(/(?:\s+#[a-zA-ZáéíóúñÁÉÍÓÚÑ0-9_]+){2,}$/, '').trim();
    if (!withoutTrailingTags) continue;

    if (isHeadingLine(withoutTrailingTags)) {
      flushList();
      const title = withoutTrailingTags.replace(leadingEmojiRe, '').replace(/:$/, '').trim();
      if (title) blocks.push({ type: 'heading', text: title });
      continue;
    }

    if (isBulletLine(withoutTrailingTags)) {
      const cleanedItem = withoutTrailingTags
        .replace(/^[-–—•*✓✔▪▫➤►]\s+/, '')
        .replace(leadingEmojiRe, '')
        .replace(/^[-–—•*]\s+/, '')
        .trim();
      if (cleanedItem) currentList.push(cleanedItem);
      continue;
    }

    flushList();
    const cleanPara = withoutTrailingTags.replace(leadingEmojiRe, '').trim();
    if (cleanPara) {
      blocks.push({ type: 'paragraph', text: cleanPara });
    }
  }

  flushList();
  return blocks;
}
