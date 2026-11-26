import type { StayDetail, StayRate, StayResult, StayRoom } from "./types";

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const text = (value: unknown): string | null => {
  const clean = typeof value === "string" ? value.trim() : "";
  return clean ? clean : null;
};

/** Duffel entrega los montos como cadena. Un monto que no sea positivo invalida la oferta. */
export function amount(value: unknown): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function currencyCode(value: unknown): string | null {
  return typeof value === "string" && /^[A-Z]{3}$/.test(value) ? value : null;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Noches reales entre dos fechas ISO. Devuelve 0 cuando las fechas no sirven. */
export function nightsBetween(checkIn: unknown, checkOut: unknown): number {
  if (typeof checkIn !== "string" || typeof checkOut !== "string") return 0;
  if (!ISO_DATE.test(checkIn) || !ISO_DATE.test(checkOut)) return 0;
  const from = Date.parse(`${checkIn}T00:00:00Z`);
  const to = Date.parse(`${checkOut}T00:00:00Z`);
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return 0;
  return Math.round((to - from) / 86_400_000);
}

/** Sólo fotos https de un host de imágenes; nunca una URL con credenciales. */
export function photoUrls(value: unknown, limit = 8): string[] {
  const out: string[] = [];
  for (const candidate of list(value)) {
    const raw = typeof candidate === "string" ? candidate : text(record(candidate).url);
    if (!raw) continue;
    try {
      const url = new URL(raw);
      if (url.protocol !== "https:" || url.username || url.password) continue;
      if (!out.includes(url.href)) out.push(url.href);
    } catch {
      continue;
    }
    if (out.length >= limit) break;
  }
  return out;
}

/** Estrellas declaradas: 1–5 entero. Cualquier otra cosa es "sin clasificación". */
export function stars(value: unknown): number | null {
  const n = typeof value === "number" ? value : NaN;
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
}

/** Calificación de huéspedes en escala 0–10. */
export function reviewScore(value: unknown): number | null {
  const n = typeof value === "number" ? value : NaN;
  return Number.isFinite(n) && n > 0 && n <= 10 ? Math.round(n * 10) / 10 : null;
}

function count(value: unknown): number | null {
  const n = typeof value === "number" ? value : NaN;
  return Number.isInteger(n) && n >= 0 ? n : null;
}

export function amenityLabels(value: unknown, limit = 6): string[] {
  const out: string[] = [];
  for (const item of list(value)) {
    const label = text(record(item).description);
    if (label && !out.includes(label)) out.push(label);
    if (out.length >= limit) break;
  }
  return out;
}

const BOARD_LABELS: Record<string, string> = {
  all_inclusive: "Todo incluido",
  breakfast: "Con desayuno",
  room_only: "Sólo habitación",
  half_board: "Media pensión",
  full_board: "Pensión completa",
  dinner_bed_and_breakfast: "Cena y desayuno",
  self_catering: "Con cocina",
};

export function boardLabel(value: unknown): string | null {
  const key = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (!key) return null;
  return BOARD_LABELS[key] ?? key.replace(/_/g, " ");
}

/** Duffel manda el tipo de cama en inglés; la app es en español de México. */
const BED_LABELS: Record<string, [string, string]> = {
  single: ["cama individual", "camas individuales"],
  twin: ["cama individual", "camas individuales"],
  double: ["cama matrimonial", "camas matrimoniales"],
  queen: ["cama queen size", "camas queen size"],
  king: ["cama king size", "camas king size"],
  sofa_bed: ["sofá cama", "sofás cama"],
  bunk: ["litera", "literas"],
  full: ["cama matrimonial", "camas matrimoniales"],
};

export function bedLabel(value: unknown): string | null {
  const beds = list(value)
    .map((bed) => {
      const item = record(bed);
      const type = text(item.type);
      const n = count(item.count) ?? 1;
      if (!type) return null;
      const known = BED_LABELS[type.trim().toLowerCase()];
      // Un tipo que no conocemos se muestra tal cual, no se inventa una traducción.
      return `${n} ${known ? known[n === 1 ? 0 : 1] : type.replace(/_/g, " ")}`;
    })
    .filter((label): label is string => label !== null);
  return beds.length ? beds.join(" · ") : null;
}

/**
 * Un resultado de búsqueda de Duffel Stays. Devuelve `null` cuando falta lo
 * indispensable para presentarlo honestamente (id, nombre, precio o moneda).
 */
export function normalizeResult(raw: unknown): StayResult | null {
  const item = record(raw);
  const accommodation = record(item.accommodation);
  const id = text(item.id);
  const name = text(accommodation.name);
  const total = amount(item.cheapest_rate_total_amount);
  // Duffel manda `cheapest_rate_total_currency` en algunos casos y `cheapest_rate_currency` en otros.
  const currency = currencyCode(item.cheapest_rate_total_currency) ?? currencyCode(item.cheapest_rate_currency) ?? currencyCode(item.cheapest_rate_public_currency);
  const checkIn = typeof item.check_in_date === "string" ? item.check_in_date : "";
  const checkOut = typeof item.check_out_date === "string" ? item.check_out_date : "";
  const nights = nightsBetween(checkIn, checkOut);
  if (!id || !name || total === null || !currency || nights === 0) return null;

  const address = record(accommodation.location).address;
  const photos = photoUrls(accommodation.photos);
  const guests = list(item.guests).length;
  const ratings = list(accommodation.ratings)
    .map((entry) => stars(record(entry).value))
    .find((value): value is number => value !== null);

  return {
    id,
    name,
    stars: stars(accommodation.rating) ?? ratings ?? null,
    reviewScore: reviewScore(accommodation.review_score),
    reviewCount: count(accommodation.review_count),
    city: text(record(address).city_name),
    region: text(record(address).region),
    country: text(record(address).country_code),
    address: text(record(address).line_one),
    photo: photos[0] ?? null,
    photos,
    amenities: amenityLabels(accommodation.amenities),
    totalAmount: total,
    currency,
    nightlyAmount: Math.round((total / nights) * 100) / 100,
    nights,
    checkIn,
    checkOut,
    rooms: count(item.rooms) ?? 1,
    guests: guests > 0 ? guests : 1,
    expiresAt: text(item.expires_at),
  };
}

/** Una tarifa pública. Se omiten comisión estimada, costo base y datos de pago del proveedor. */
export function normalizeRate(raw: unknown, nights: number): StayRate | null {
  const item = record(raw);
  const id = text(item.id);
  const total = amount(item.total_amount);
  const currency = currencyCode(item.total_currency) ?? currencyCode(item.public_currency);
  if (!id || total === null || !currency || nights <= 0) return null;

  // Hay reembolso sólo si el proveedor declara un tramo con monto de reembolso positivo.
  // La política es escalonada: nos quedamos con el tramo de mayor reembolso y su fecha límite.
  const refundableEntry = list(item.cancellation_timeline)
    .filter((entry) => amount(record(entry).refund_amount) !== null)
    .sort((a, b) => (amount(record(b).refund_amount) ?? 0) - (amount(record(a).refund_amount) ?? 0))[0];
  const conditions = list(item.conditions)
    .map((entry) => {
      const condition = record(entry);
      return text(condition.description) ?? text(condition.title);
    })
    .filter((value): value is string => value !== null)
    .slice(0, 6);

  return {
    id,
    name: text(item.name),
    boardType: boardLabel(item.board_type),
    totalAmount: total,
    currency,
    nightlyAmount: Math.round((total / nights) * 100) / 100,
    refundable: refundableEntry !== undefined,
    cancellationUntil: refundableEntry ? text(record(refundableEntry).before) : null,
    conditions,
    availableQuantity: count(item.quantity_available),
  };
}

export function normalizeRoom(raw: unknown, nights: number): StayRoom | null {
  const item = record(raw);
  const name = text(item.name);
  const rates = list(item.rates)
    .map((rate) => normalizeRate(rate, nights))
    .filter((rate): rate is StayRate => rate !== null)
    .sort((a, b) => a.totalAmount - b.totalAmount);
  if (!name || rates.length === 0) return null;
  return { name, beds: bedLabel(item.beds), photos: photoUrls(item.photos, 4), rates };
}

/** Detalle con habitaciones y tarifas, a partir de `fetch_all_rates`. */
export function normalizeDetail(raw: unknown, fallback: { checkIn: string; checkOut: string }): StayDetail | null {
  const data = record(raw);
  const accommodation = record(data.accommodation);
  const id = text(data.id);
  const name = text(accommodation.name);
  const checkIn = typeof data.check_in_date === "string" ? data.check_in_date : fallback.checkIn;
  const checkOut = typeof data.check_out_date === "string" ? data.check_out_date : fallback.checkOut;
  const nights = nightsBetween(checkIn, checkOut);
  if (!id || !name || nights === 0) return null;

  const rooms = list(accommodation.rooms)
    .map((room) => normalizeRoom(room, nights))
    .filter((room): room is StayRoom => room !== null)
    .sort((a, b) => (a.rates[0]?.totalAmount ?? 0) - (b.rates[0]?.totalAmount ?? 0));
  const cheapest = rooms[0]?.rates[0] ?? null;
  const address = record(record(accommodation.location).address);

  return {
    id,
    name,
    stars: stars(accommodation.rating),
    reviewScore: reviewScore(accommodation.review_score),
    reviewCount: count(accommodation.review_count),
    description: text(accommodation.description)?.slice(0, 1800) ?? null,
    address: text(address.line_one),
    city: text(address.city_name),
    photos: photoUrls(accommodation.photos, 10),
    amenities: amenityLabels(accommodation.amenities, 12),
    checkIn,
    checkOut,
    nights,
    rooms,
    currency: cheapest?.currency ?? null,
    cheapestNightly: cheapest?.nightlyAmount ?? null,
  };
}
