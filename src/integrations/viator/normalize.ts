export type Experience = {
  code: string;
  title: string;
  summary: string | null;
  photo: string | null;
  /** Calificación de viajeros 0–5 y total de reseñas. */
  rating: number | null;
  reviewCount: number | null;
  /** Precio "desde" por persona, tal como lo entrega el proveedor. */
  fromPrice: number | null;
  currency: string | null;
  durationLabel: string | null;
  freeCancellation: boolean;
  /** URL de Viator; siempre con el pid de afiliado de All Living. */
  url: string;
};

/** pid afiliado de All Living. No es secreto: aparece en la URL pública del producto. */
export const VIATOR_PARTNER_ID = "P00303684";

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const text = (value: unknown): string | null => {
  const clean = typeof value === "string" ? value.trim() : "";
  return clean ? clean : null;
};

/** Imagen más grande que no pase de 720px de ancho: suficiente para una tarjeta. */
function photo(images: unknown): string | null {
  const variants = list(images)
    .flatMap((image) => list(record(image).variants))
    .map((variant) => {
      const item = record(variant);
      const url = text(item.url);
      const width = typeof item.width === "number" ? item.width : 0;
      return url && width ? { url, width } : null;
    })
    .filter((variant): variant is { url: string; width: number } => variant !== null)
    .filter((variant) => variant.width <= 720)
    .sort((a, b) => b.width - a.width);
  for (const variant of variants) {
    try {
      const url = new URL(variant.url);
      if (url.protocol === "https:" && !url.username && !url.password) return url.href;
    } catch {
      continue;
    }
  }
  return null;
}

export function durationLabel(value: unknown): string | null {
  const item = record(value);
  const fixed = typeof item.fixedDurationInMinutes === "number" ? item.fixedDurationInMinutes : null;
  const from = typeof item.variableDurationFromMinutes === "number" ? item.variableDurationFromMinutes : null;
  const to = typeof item.variableDurationToMinutes === "number" ? item.variableDurationToMinutes : null;
  const label = (minutes: number) => {
    if (minutes >= 1440) {
      const days = Math.round(minutes / 1440);
      return `${days} ${days === 1 ? "día" : "días"}`;
    }
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    if (hours && rest) return `${hours} h ${rest} min`;
    if (hours) return `${hours} ${hours === 1 ? "hora" : "horas"}`;
    return `${minutes} min`;
  };
  if (fixed && fixed > 0) return label(fixed);
  if (from && to && to > from) return `${label(from)} – ${label(to)}`;
  if (from && from > 0) return `desde ${label(from)}`;
  return null;
}

/**
 * El `productUrl` de Viator ya viene con el pid de afiliado de la cuenta. Sólo lo
 * aceptamos si realmente apunta a viator.com, y le reponemos nuestro pid: así un
 * cambio del proveedor no nos deja mandando tráfico a la cuenta de alguien más.
 */
export function affiliateUrl(value: unknown): string | null {
  const raw = text(value);
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || !/(^|\.)viator\.com$/.test(url.hostname)) return null;
    url.searchParams.set("pid", VIATOR_PARTNER_ID);
    return url.href;
  } catch {
    return null;
  }
}

/** Sólo campos públicos del catálogo. Devuelve null si falta lo indispensable. */
export function normalizeExperience(raw: unknown): Experience | null {
  const item = record(raw);
  const code = text(item.productCode);
  const title = text(item.title);
  const url = affiliateUrl(item.productUrl);
  if (!code || !title || !url) return null;

  const reviews = record(item.reviews);
  const rating = typeof reviews.combinedAverageRating === "number" ? Math.round(reviews.combinedAverageRating * 10) / 10 : null;
  const reviewCount = Number.isInteger(reviews.totalReviews) ? (reviews.totalReviews as number) : null;
  const pricing = record(item.pricing);
  const summary = record(pricing.summary);
  const fromPrice = typeof summary.fromPrice === "number" ? summary.fromPrice : null;
  const flags = list(item.flags).filter((flag): flag is string => typeof flag === "string");

  return {
    code,
    title,
    summary: text(item.description)?.replace(/\s+/g, " ").slice(0, 180) ?? null,
    photo: photo(item.images),
    rating: rating !== null && rating > 0 && rating <= 5 ? rating : null,
    reviewCount,
    fromPrice: fromPrice !== null && fromPrice > 0 ? fromPrice : null,
    currency: typeof pricing.currency === "string" && /^[A-Z]{3}$/.test(pricing.currency) ? pricing.currency : null,
    durationLabel: durationLabel(item.duration),
    freeCancellation: flags.includes("FREE_CANCELLATION"),
    url,
  };
}
