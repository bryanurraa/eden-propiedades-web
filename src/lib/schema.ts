import { SITE, withBase } from '../config/site';
import type { Property } from './types';

function toAbsoluteUrl(pathOrUrl: string, siteOrigin: string): string {
  if (!pathOrUrl) return siteOrigin;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return new URL(withBase(pathOrUrl), siteOrigin).toString();
}

export function buildRealEstateAgentSchema(siteOrigin: string, logoPath: string) {
  const sameAs = [SITE.social.facebook, SITE.social.instagram].filter(Boolean);
  return {
    '@context': 'https://schema.org',
    '@type': 'RealEstateAgent',
    name: SITE.name,
    legalName: SITE.legalName,
    description: SITE.description,
    url: siteOrigin,
    logo: toAbsoluteUrl(logoPath, siteOrigin),
    image: toAbsoluteUrl(SITE.heroImagePath, siteOrigin),
    telephone: SITE.whatsappDisplay,
    email: SITE.email,
    priceRange: 'UF',
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Ruta E-30-F km 7',
      addressLocality: 'Papudo',
      addressRegion: 'Región de Valparaíso',
      addressCountry: 'CL',
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: SITE.officeCoords.lat,
      longitude: SITE.officeCoords.lng,
    },
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
        opens: '09:30',
        closes: '19:00',
      },
    ],
    areaServed: [
      { '@type': 'City', name: 'Papudo' },
      { '@type': 'City', name: 'La Ligua' },
      { '@type': 'Place', name: 'Punta Puyai' },
      { '@type': 'Place', name: 'Los Molles' },
      { '@type': 'AdministrativeArea', name: 'Región de Valparaíso' },
      { '@type': 'AdministrativeArea', name: 'Región Metropolitana de Santiago' },
    ],
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

function mapPropertySchemaType(tipo: string): string {
  const t = tipo.toLowerCase();
  if (t.includes('casa')) return 'SingleFamilyResidence';
  if (t.includes('departamento') || t.includes('depto')) return 'Apartment';
  if (t.includes('parcela') || t.includes('terreno') || t.includes('sitio')) return 'Landform';
  return 'Residence';
}

export function buildPropertyListingSchema(
  property: Property,
  ufValue: number,
  canonicalUrl: string,
  siteOrigin: string
) {
  const priceClp =
    property.precio > 0
      ? property.moneda === 'UF'
        ? Math.round(property.precio * ufValue)
        : Math.round(property.precio)
      : undefined;

  const images = (property.fotos.length > 0 ? property.fotos : [property.fotoPortada])
    .filter(Boolean)
    .slice(0, 8)
    .map((f) => toAbsoluteUrl(f, siteOrigin));

  const about: Record<string, unknown> = {
    '@type': mapPropertySchemaType(property.tipo),
    name: property.titulo,
    address: {
      '@type': 'PostalAddress',
      addressLocality: property.comuna,
      ...(property.sector ? { streetAddress: property.sector } : {}),
      addressCountry: 'CL',
    },
  };

  if (property.coordenadas) {
    about.geo = {
      '@type': 'GeoCoordinates',
      latitude: property.coordenadas.lat,
      longitude: property.coordenadas.lng,
    };
  }
  if (property.dormitorios !== null) about.numberOfBedrooms = property.dormitorios;
  if (property.banos !== null) about.numberOfBathroomsTotal = property.banos;
  if (property.m2Construidos !== null) {
    about.floorSize = {
      '@type': 'QuantitativeValue',
      value: property.m2Construidos,
      unitCode: 'MTK',
    };
  }

  return {
    '@context': 'https://schema.org',
    '@type': 'RealEstateListing',
    name: property.titulo,
    url: canonicalUrl,
    datePosted: property.fechaPublicacion,
    image: images,
    description: `${property.operacion} de ${property.tipo} en ${property.comuna}${property.sector ? `, sector ${property.sector}` : ''}.`,
    ...(priceClp
      ? {
          offers: {
            '@type': 'Offer',
            price: priceClp,
            priceCurrency: 'CLP',
            availability:
              property.estado === 'Reservada'
                ? 'https://schema.org/LimitedAvailability'
                : 'https://schema.org/InStock',
            url: canonicalUrl,
            seller: {
              '@type': 'RealEstateAgent',
              name: SITE.name,
              url: siteOrigin,
            },
          },
        }
      : {}),
    about,
  };
}

export function buildBreadcrumbSchema(items: Array<{ name: string; url: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function buildFaqSchema(faqs: Array<{ question: string; answer: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}
