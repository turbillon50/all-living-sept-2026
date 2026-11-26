import "server-only";
import { env } from "@/core/env";
import { normalizeExperience, type Experience } from "./normalize";

export type { Experience } from "./normalize";
export { VIATOR_PARTNER_ID } from "./normalize";

export type ViatorFailure = { kind: "no_key" } | { kind: "error"; status: number; provider: string };

export class ViatorUnavailable extends Error {
  constructor(public readonly failure: ViatorFailure) {
    super("No pudimos consultar las experiencias.");
  }
}

export function viatorReady() {
  return Boolean(env().VIATOR_API_KEY);
}

function baseUrl() {
  return env().VIATOR_ENV === "sandbox" ? "https://api.sandbox.viator.com/partner" : "https://api.viator.com/partner";
}

async function request(path: string, body: unknown): Promise<unknown> {
  const key = env().VIATOR_API_KEY;
  if (!key) throw new ViatorUnavailable({ kind: "no_key" });
  const response = await fetch(`${baseUrl()}${path}`, {
    method: "POST",
    headers: {
      "exp-api-key": key,
      Accept: "application/json;version=2.0",
      "Accept-Language": "es-MX",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
    // El catálogo de tours cambia despacio; media hora de caché evita castigar la cuota.
    next: { revalidate: 1_800 },
  });
  if (!response.ok) {
    const raw = (await response.text().catch(() => "")).slice(0, 300);
    let message = raw;
    try {
      const parsed = JSON.parse(raw) as { message?: string; code?: string };
      message = parsed.message ?? parsed.code ?? raw;
    } catch {
      /* Respuesta no JSON del proveedor. */
    }
    throw new ViatorUnavailable({ kind: "error", status: response.status, provider: message || `HTTP ${response.status}` });
  }
  return response.json();
}

/** Productos de un destino de Viator, ordenados por calificación de viajeros. */
export async function searchExperiences(input: { destinationId: string; count?: number; currency?: string }): Promise<Experience[]> {
  if (!/^[0-9]{1,8}$/.test(input.destinationId)) return [];
  const count = Math.max(1, Math.min(20, input.count ?? 8));
  const data = await request("/products/search", {
    filtering: { destination: input.destinationId },
    pagination: { start: 1, count },
    currency: input.currency ?? "USD",
    sorting: { sort: "TRAVELER_RATING" },
  });
  const products = (data as { products?: unknown[] }).products;
  return (Array.isArray(products) ? products : [])
    .map(normalizeExperience)
    .filter((experience): experience is Experience => experience !== null);
}
