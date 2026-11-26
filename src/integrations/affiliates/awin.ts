import { env } from "@/core/env";

/**
 * Respaldo afiliado Awin: cuando un proveedor directo no tiene resultados (o no está
 * habilitado), ofrecemos la misma búsqueda en un anunciante. El enlace es de afiliado,
 * así que siempre se marca `rel="sponsored nofollow"` en la UI.
 *
 * Formato fijo acordado:
 * https://www.awin1.com/cread.php?awinmid={MID}&awinaffid={PUBLISHER}&clickref={pantalla}&clickref2={usuario_anon}&ued={URL_codificada}
 */
export const AWIN_ADVERTISERS = ["expedia", "hoteles", "xcaret", "viator", "temptation"] as const;
export type AwinAdvertiser = (typeof AWIN_ADVERTISERS)[number];

export type AwinLinkInput = {
  advertiser: AwinAdvertiser;
  /** URL de destino en el sitio del anunciante (debe ser https). */
  target: string;
  /** Pantalla desde la que se hace clic, p. ej. "explore" o "experiencias". */
  screen: string;
  /** Identificador anónimo y estable del visitante. Nunca un correo ni un id de Clerk. */
  anonymousUser?: string | null;
};

const BASE = "https://www.awin1.com/cread.php";
const MID_VARS: Record<AwinAdvertiser, "AWIN_MID_EXPEDIA" | "AWIN_MID_HOTELES" | "AWIN_MID_XCARET" | "AWIN_MID_VIATOR" | "AWIN_MID_TEMPTATION"> = {
  expedia: "AWIN_MID_EXPEDIA",
  hoteles: "AWIN_MID_HOTELES",
  xcaret: "AWIN_MID_XCARET",
  viator: "AWIN_MID_VIATOR",
  temptation: "AWIN_MID_TEMPTATION",
};

/** Nombre visible del anunciante. Se usa como "Ver más opciones en …". */
export const ADVERTISER_LABELS: Record<AwinAdvertiser, string> = {
  expedia: "Expedia",
  hoteles: "Hoteles.com",
  xcaret: "Xcaret",
  viator: "Viator",
  temptation: "Temptation",
};

/** Un clickref de Awin acepta pocos caracteres; cualquier otro se descarta. */
function clickref(value: string | null | undefined, fallback: string): string {
  const clean = (value ?? "").trim().replace(/[^A-Za-z0-9_-]/g, "").slice(0, 60);
  return clean || fallback;
}

/** El MID debe ser numérico: una variable mal puesta no debe generar un enlace roto. */
export function advertiserId(advertiser: AwinAdvertiser): string | null {
  const raw = env()[MID_VARS[advertiser]];
  const clean = (raw ?? "").trim();
  return /^[0-9]{1,12}$/.test(clean) ? clean : null;
}

export function publisherId(): string | null {
  const clean = env().AWIN_PUBLISHER_ID.trim();
  return /^[0-9]{1,12}$/.test(clean) ? clean : null;
}

/**
 * Devuelve el deeplink o `null` cuando falta el anunciante en variables: en ese caso
 * el botón simplemente no se muestra. Nunca inventamos un MID.
 */
export function awinLink({ advertiser, target, screen, anonymousUser }: AwinLinkInput): string | null {
  const mid = advertiserId(advertiser);
  const affid = publisherId();
  if (!mid || !affid) return null;

  let destination: URL;
  try {
    destination = new URL(target);
  } catch {
    return null;
  }
  // Solo https y sin credenciales incrustadas: el `ued` viaja a un tercero.
  if (destination.protocol !== "https:" || destination.username || destination.password) return null;

  const params = new URLSearchParams({
    awinmid: mid,
    awinaffid: affid,
    clickref: clickref(screen, "allliving"),
    clickref2: clickref(anonymousUser, "anon"),
    ued: destination.href,
  });
  return `${BASE}?${params.toString()}`;
}

/** Anunciantes configurados hoy, en el orden en que se ofrecen. */
export function availableAdvertisers(only?: readonly AwinAdvertiser[]): AwinAdvertiser[] {
  return (only ?? AWIN_ADVERTISERS).filter((advertiser) => advertiserId(advertiser) !== null);
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const date = (value: string | null | undefined) => (value && ISO_DATE.test(value) ? value : null);

/** Búsqueda de hospedaje en el anunciante, con el destino y las fechas que el visitante ya eligió. */
export function staySearchUrl(advertiser: AwinAdvertiser, input: { destination: string; checkIn?: string | null; checkOut?: string | null; guests?: number }): string | null {
  const place = input.destination.trim();
  if (!place) return null;
  const checkIn = date(input.checkIn);
  const checkOut = date(input.checkOut);
  const guests = Math.max(1, Math.min(30, Math.trunc(input.guests ?? 2) || 2));

  if (advertiser === "expedia" || advertiser === "hoteles") {
    const host = advertiser === "expedia" ? "https://www.expedia.mx/Hotel-Search" : "https://mx.hoteles.com/Hotel-Search";
    const params = new URLSearchParams({ destination: place, adults: String(guests) });
    if (checkIn) params.set("startDate", checkIn);
    if (checkOut) params.set("endDate", checkOut);
    return `${host}?${params.toString()}`;
  }
  if (advertiser === "xcaret") return `https://www.xcaret.com/es/?destino=${encodeURIComponent(place)}`;
  if (advertiser === "temptation") return "https://www.temptationcancun.com/es";
  return `https://www.viator.com/es-MX/searchResults/all?text=${encodeURIComponent(place)}`;
}
