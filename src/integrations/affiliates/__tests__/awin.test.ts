import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** El helper lee `env()`, que cachea el primer parseo: se recarga el módulo por caso. */
async function load(vars: Record<string, string | undefined>) {
  vi.resetModules();
  for (const [key, value] of Object.entries(vars)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  return import("../awin");
}

const ORIGINAL = { ...process.env };
beforeEach(() => {
  for (const key of Object.keys(process.env)) if (key.startsWith("AWIN_")) delete process.env[key];
});
afterEach(() => {
  process.env = { ...ORIGINAL };
  vi.resetModules();
});

describe("deeplink de Awin", () => {
  it("arma el enlace con el formato exacto acordado", async () => {
    const { awinLink } = await load({ AWIN_MID_EXPEDIA: "1234", AWIN_PUBLISHER_ID: "3147688" });
    const href = awinLink({ advertiser: "expedia", target: "https://www.expedia.mx/Hotel-Search?destination=Canc%C3%BAn", screen: "explore", anonymousUser: "abc123" });
    expect(href).toBe(
      "https://www.awin1.com/cread.php?awinmid=1234&awinaffid=3147688&clickref=explore&clickref2=abc123&ued=" +
        encodeURIComponent("https://www.expedia.mx/Hotel-Search?destination=Canc%C3%BAn"),
    );
  });

  it("usa 3147688 como publisher cuando nadie lo sobreescribe", async () => {
    const { publisherId } = await load({ AWIN_PUBLISHER_ID: undefined });
    expect(publisherId()).toBe("3147688");
  });

  it("no genera enlace si el anunciante no está en variables", async () => {
    const { awinLink, availableAdvertisers } = await load({ AWIN_MID_EXPEDIA: undefined });
    expect(awinLink({ advertiser: "expedia", target: "https://www.expedia.mx/", screen: "explore" })).toBeNull();
    expect(availableAdvertisers()).toEqual([]);
  });

  it("ignora un MID que no sea numérico en vez de publicar un enlace roto", async () => {
    const { awinLink, advertiserId } = await load({ AWIN_MID_HOTELES: "no-soy-un-id" });
    expect(advertiserId("hoteles")).toBeNull();
    expect(awinLink({ advertiser: "hoteles", target: "https://mx.hoteles.com/", screen: "explore" })).toBeNull();
  });

  it("sólo acepta destinos https y sin credenciales incrustadas", async () => {
    const { awinLink } = await load({ AWIN_MID_EXPEDIA: "1234" });
    const base = { advertiser: "expedia" as const, screen: "explore" };
    expect(awinLink({ ...base, target: "http://www.expedia.mx/" })).toBeNull();
    expect(awinLink({ ...base, target: "https://user:pass@www.expedia.mx/" })).toBeNull();
    expect(awinLink({ ...base, target: "javascript:alert(1)" })).toBeNull();
    expect(awinLink({ ...base, target: "no-es-url" })).toBeNull();
    expect(awinLink({ ...base, target: "https://www.expedia.mx/" })).toContain("ued=https%3A%2F%2Fwww.expedia.mx%2F");
  });

  it("limpia los clickref y pone respaldo cuando quedan vacíos", async () => {
    const { awinLink } = await load({ AWIN_MID_EXPEDIA: "1234" });
    const href = awinLink({ advertiser: "expedia", target: "https://www.expedia.mx/", screen: "ex plore/🙂", anonymousUser: "???" });
    expect(href).toContain("clickref=explore");
    expect(href).toContain("clickref2=anon");
  });

  it("lista sólo los anunciantes configurados, en el orden pedido", async () => {
    const { availableAdvertisers } = await load({ AWIN_MID_EXPEDIA: "1", AWIN_MID_VIATOR: "2" });
    expect(availableAdvertisers()).toEqual(["expedia", "viator"]);
    expect(availableAdvertisers(["viator", "xcaret"])).toEqual(["viator"]);
  });
});

describe("URL de búsqueda en el anunciante", () => {
  it("lleva destino, fechas y huéspedes a Expedia y Hoteles.com", async () => {
    const { staySearchUrl } = await load({});
    const expedia = staySearchUrl("expedia", { destination: "Playa del Carmen", checkIn: "2027-01-15", checkOut: "2027-01-18", guests: 3 });
    expect(expedia).toContain("https://www.expedia.mx/Hotel-Search?");
    expect(expedia).toContain("destination=Playa+del+Carmen");
    expect(expedia).toContain("startDate=2027-01-15");
    expect(expedia).toContain("endDate=2027-01-18");
    expect(expedia).toContain("adults=3");
    expect(staySearchUrl("hoteles", { destination: "Tulum" })).toContain("mx.hoteles.com");
  });

  it("descarta fechas con formato inválido en lugar de mandarlas al anunciante", async () => {
    const { staySearchUrl } = await load({});
    const url = staySearchUrl("expedia", { destination: "Cancún", checkIn: "15/01/2027", checkOut: "" });
    expect(url).not.toContain("startDate");
    expect(url).not.toContain("endDate");
  });

  it("sin destino no hay búsqueda que ofrecer", async () => {
    const { staySearchUrl } = await load({});
    expect(staySearchUrl("expedia", { destination: "   " })).toBeNull();
  });
});
