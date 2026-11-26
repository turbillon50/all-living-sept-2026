import "server-only";
import { env } from "@/core/env";
import { normalizeDetail, normalizeResult } from "./normalize";
import type { StayDetail, StayResult, StaysFailure } from "./types";

const BASE = "https://api.duffel.com";
const RADIUS_KM = 25;
const MAX_RESULTS = 60;

export class StaysUnavailable extends Error {
  constructor(public readonly failure: StaysFailure) {
    super("No pudimos consultar el hospedaje.");
  }
}

/** Duffel Stays usa el mismo token que vuelos; el flag permite apagarlo sin tocar vuelos. */
export function staysReady() {
  return env().STAYS_PROVIDER === "duffel" && Boolean(env().DUFFEL_ACCESS_TOKEN);
}

export function staysDisabledReason(): StaysFailure | null {
  if (env().STAYS_PROVIDER !== "duffel") return { kind: "disabled" };
  if (!env().DUFFEL_ACCESS_TOKEN) return { kind: "no_token" };
  return null;
}

/** El mensaje del proveedor se guarda para reportarlo, nunca el token. */
async function post(path: string, body: unknown): Promise<unknown> {
  const response = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "Duffel-Version": "v2",
      Authorization: `Bearer ${env().DUFFEL_ACCESS_TOKEN}`,
    },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(25_000),
  });
  if (!response.ok) {
    const raw = (await response.text().catch(() => "")).slice(0, 400);
    let message = raw;
    try {
      const parsed = JSON.parse(raw) as { errors?: Array<{ message?: string; title?: string }> };
      message = parsed.errors?.[0]?.message ?? parsed.errors?.[0]?.title ?? raw;
    } catch {
      /* El proveedor contestó texto plano (p. ej. el 403 de modo live). */
    }
    // 403 en live es "cuenta no aprobada para Stays": es un permiso, no una falla pasajera.
    const kind = response.status === 403 || response.status === 401 ? "not_approved" : "error";
    throw new StaysUnavailable({ kind, status: response.status, provider: message || `HTTP ${response.status}` });
  }
  return response.json();
}

export type StaySearchInput = {
  latitude: number;
  longitude: number;
  checkIn: string;
  checkOut: string;
  guests: number;
  rooms?: number;
};

/** Búsqueda por coordenadas: funciona para cualquier ciudad del mundo, no sólo el Caribe. */
export async function searchStays(input: StaySearchInput): Promise<{ results: StayResult[]; total: number }> {
  const disabled = staysDisabledReason();
  if (disabled) throw new StaysUnavailable(disabled);

  const guests = Math.max(1, Math.min(9, Math.trunc(input.guests) || 2));
  const data = await post("/stays/search", {
    data: {
      location: { radius: RADIUS_KM, geographic_coordinates: { latitude: input.latitude, longitude: input.longitude } },
      check_in_date: input.checkIn,
      check_out_date: input.checkOut,
      rooms: Math.max(1, Math.min(5, Math.trunc(input.rooms ?? 1) || 1)),
      guests: Array.from({ length: guests }, () => ({ type: "adult" })),
    },
  });

  const raw = (data as { data?: { results?: unknown[] } }).data?.results ?? [];
  const results = raw
    .map(normalizeResult)
    .filter((result): result is StayResult => result !== null)
    .sort((a, b) => a.nightlyAmount - b.nightlyAmount);
  return { results: results.slice(0, MAX_RESULTS), total: results.length };
}

/** Detalle con habitaciones y tarifas. El id de búsqueda caduca: el llamador maneja el error. */
export async function stayRates(resultId: string, fallback: { checkIn: string; checkOut: string }): Promise<StayDetail | null> {
  const disabled = staysDisabledReason();
  if (disabled) throw new StaysUnavailable(disabled);
  if (!/^srr_[A-Za-z0-9]+$/.test(resultId)) return null;
  const data = await post(`/stays/search_results/${resultId}/actions/fetch_all_rates`, {});
  return normalizeDetail((data as { data?: unknown }).data, fallback);
}
