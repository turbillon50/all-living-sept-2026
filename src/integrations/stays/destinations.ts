import "server-only";

export type Destination = {
  slug: string;
  name: string;
  /** Etiqueta larga para mostrar de dónde es la ciudad. */
  region: string;
  latitude: number;
  longitude: number;
  /** Id de destino de Viator, cuando lo tenemos confirmado. */
  viatorDestinationId?: string;
};

/**
 * Los tres destinos de casa, con coordenadas fijas y su id de Viator ya verificado.
 * Cualquier otra ciudad del mundo se resuelve con `geocode`.
 */
export const HOME_DESTINATIONS: Destination[] = [
  { slug: "cancun", name: "Cancún", region: "Quintana Roo, México", latitude: 21.1619, longitude: -86.8515, viatorDestinationId: "631" },
  { slug: "playa-del-carmen", name: "Playa del Carmen", region: "Quintana Roo, México", latitude: 20.6274, longitude: -87.0799, viatorDestinationId: "5501" },
  { slug: "tulum", name: "Tulum", region: "Quintana Roo, México", latitude: 20.2117, longitude: -87.4633, viatorDestinationId: "23012" },
];

export function findHomeDestination(query: string): Destination | null {
  const needle = query.trim().toLowerCase();
  if (!needle) return null;
  const normalize = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  return (
    HOME_DESTINATIONS.find((d) => d.slug === needle || normalize(d.name) === normalize(needle)) ?? null
  );
}

type GeoResult = { name?: unknown; admin1?: unknown; country?: unknown; country_code?: unknown; latitude?: unknown; longitude?: unknown; population?: unknown };

/**
 * Geocodificación de ciudades con Open-Meteo: gratuita y sin llave, así que no
 * agrega gasto ni una credencial más que cuidar. Sólo se usa para traducir el
 * nombre que escribe el visitante a coordenadas para Duffel Stays.
 */
export async function geocode(query: string): Promise<Destination | null> {
  const place = query.trim();
  if (place.length < 2) return null;

  const home = findHomeDestination(place);
  if (home) return home;

  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.searchParams.set("name", place);
  url.searchParams.set("count", "5");
  url.searchParams.set("language", "es");
  url.searchParams.set("format", "json");

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(8_000), next: { revalidate: 86_400 } });
    if (!response.ok) return null;
    const payload = (await response.json()) as { results?: GeoResult[] };
    const candidates = (payload.results ?? []).filter(
      (r) => typeof r.latitude === "number" && typeof r.longitude === "number" && typeof r.name === "string",
    );
    if (candidates.length === 0) return null;
    // La ciudad más poblada es la que la gente quiere decir al escribir un nombre repetido.
    const [best] = candidates.sort((a, b) => (Number(b.population) || 0) - (Number(a.population) || 0));
    if (!best) return null;
    const name = String(best.name);
    const region = [best.admin1, best.country].filter((part) => typeof part === "string" && part).join(", ");
    return {
      slug: name.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
      name,
      region: region || String(best.country_code ?? ""),
      latitude: Number(best.latitude),
      longitude: Number(best.longitude),
    };
  } catch {
    return null;
  }
}
