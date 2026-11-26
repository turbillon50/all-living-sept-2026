import { describe, expect, it } from "vitest";
import { amount, bedLabel, boardLabel, nightsBetween, normalizeDetail, normalizeRate, normalizeResult, normalizeRoom, photoUrls, reviewScore, stars } from "../normalize";

/** Recorte real de la respuesta de `POST /stays/search` (token de prueba, Cancún). */
const result = {
  id: "srr_0000BCpjyrfExQUpIixXTF",
  check_in_date: "2027-01-15",
  check_out_date: "2027-01-18",
  rooms: 1,
  guests: [{ type: "adult" }, { type: "adult" }],
  expires_at: "2026-11-26T08:12:22Z",
  cheapest_rate_total_amount: "3128.67",
  cheapest_rate_currency: "USD",
  accommodation: {
    name: "Secrets Playa Blanca Costa Mujeres - Adults Only - All Inclusive",
    rating: 5,
    review_score: 9.2,
    review_count: 841,
    photos: [{ url: "https://q-xx.bstatic.com/xdata/images/hotel/max500/888758227.jpg?k=abc" }, { url: "https://pix8.agoda.net/x.jpg" }],
    amenities: [{ description: "Wi-Fi", type: "wifi" }, { description: "Gym", type: "gym" }],
    location: { address: { line_one: "Carr Punta Sam - Isla Blanca, Mz 2, Lt 10", city_name: "Costa Mujeres", region: "QROO", country_code: "MX" } },
  },
};

describe("noches de la estancia", () => {
  it("cuenta las noches reales entre dos fechas", () => {
    expect(nightsBetween("2027-01-15", "2027-01-18")).toBe(3);
    expect(nightsBetween("2027-01-15", "2027-01-16")).toBe(1);
  });
  it("rechaza fechas invertidas, iguales o mal formadas", () => {
    expect(nightsBetween("2027-01-18", "2027-01-15")).toBe(0);
    expect(nightsBetween("2027-01-15", "2027-01-15")).toBe(0);
    expect(nightsBetween("15/01/2027", "2027-01-18")).toBe(0);
    expect(nightsBetween(null, undefined)).toBe(0);
  });
  it("cruza fin de mes y año bisiesto sin perder una noche", () => {
    expect(nightsBetween("2028-02-27", "2028-03-01")).toBe(3);
    expect(nightsBetween("2027-12-30", "2028-01-02")).toBe(3);
  });
});

describe("montos y calificaciones", () => {
  it("acepta sólo montos positivos", () => {
    expect(amount("3128.67")).toBe(3128.67);
    expect(amount(120)).toBe(120);
    expect(amount("0")).toBeNull();
    expect(amount("-5")).toBeNull();
    expect(amount("gratis")).toBeNull();
    expect(amount(null)).toBeNull();
  });
  it("sólo toma estrellas enteras de 1 a 5", () => {
    expect(stars(5)).toBe(5);
    expect(stars(0)).toBeNull();
    expect(stars(6)).toBeNull();
    expect(stars(4.5)).toBeNull();
    expect(stars("5")).toBeNull();
  });
  it("mantiene la nota de huéspedes en escala 0–10 con un decimal", () => {
    expect(reviewScore(9.23)).toBe(9.2);
    expect(reviewScore(10)).toBe(10);
    expect(reviewScore(0)).toBeNull();
    expect(reviewScore(11)).toBeNull();
  });
});

describe("fotos del proveedor", () => {
  it("acepta https, descarta el resto y no repite", () => {
    expect(photoUrls([{ url: "https://a.bstatic.com/1.jpg" }, { url: "http://a.bstatic.com/2.jpg" }, { url: "https://user:pw@a.com/3.jpg" }, { url: "https://a.bstatic.com/1.jpg" }, "no-url"]))
      .toEqual(["https://a.bstatic.com/1.jpg"]);
  });
  it("respeta el límite pedido", () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ url: `https://a.bstatic.com/${i}.jpg` }));
    expect(photoUrls(many, 4)).toHaveLength(4);
  });
});

describe("resultado de búsqueda de hospedaje", () => {
  it("normaliza un hotel real con precio total y por noche", () => {
    const stay = normalizeResult(result);
    expect(stay).not.toBeNull();
    expect(stay!.id).toBe("srr_0000BCpjyrfExQUpIixXTF");
    expect(stay!.name).toContain("Secrets Playa Blanca");
    expect(stay!.stars).toBe(5);
    expect(stay!.reviewScore).toBe(9.2);
    expect(stay!.reviewCount).toBe(841);
    expect(stay!.totalAmount).toBe(3128.67);
    expect(stay!.currency).toBe("USD");
    expect(stay!.nights).toBe(3);
    // El precio por noche es el total entre las noches, no un dato aparte del proveedor.
    expect(stay!.nightlyAmount).toBe(1042.89);
    expect(stay!.guests).toBe(2);
    expect(stay!.city).toBe("Costa Mujeres");
    expect(stay!.photo).toContain("https://q-xx.bstatic.com/");
    expect(stay!.amenities).toEqual(["Wi-Fi", "Gym"]);
  });

  it("prefiere cheapest_rate_total_currency cuando viene", () => {
    expect(normalizeResult({ ...result, cheapest_rate_total_currency: "MXN" })!.currency).toBe("MXN");
  });

  it("descarta un resultado sin id, nombre, precio, moneda o fechas usables", () => {
    expect(normalizeResult({ ...result, id: undefined })).toBeNull();
    expect(normalizeResult({ ...result, accommodation: { ...result.accommodation, name: "" } })).toBeNull();
    expect(normalizeResult({ ...result, cheapest_rate_total_amount: "0" })).toBeNull();
    expect(normalizeResult({ ...result, cheapest_rate_currency: "dolares" })).toBeNull();
    expect(normalizeResult({ ...result, check_out_date: "2027-01-15" })).toBeNull();
    expect(normalizeResult(null)).toBeNull();
    expect(normalizeResult("texto")).toBeNull();
  });

  it("toma las estrellas de ratings[] si falta el campo rating", () => {
    const sinRating = { ...result, accommodation: { ...result.accommodation, rating: null, ratings: [{ source: "priceline", value: 4 }] } };
    expect(normalizeResult(sinRating)!.stars).toBe(4);
  });
});

describe("tarifas de habitación", () => {
  const rate = {
    id: "rat_0000ABC",
    name: null,
    board_type: "all_inclusive",
    total_amount: "3128.67",
    total_currency: "USD",
    quantity_available: 2,
    cancellation_timeline: [
      { refund_amount: "2059.98", currency: "USD", before: "2027-01-15T05:00:00Z" },
      { refund_amount: "3128.67", currency: "USD", before: "2027-01-12T05:00:00Z" },
    ],
    conditions: [{ title: "Guarantee Policy", description: "No show means no refund." }],
    // Datos que NUNCA deben salir al navegador:
    estimated_commission_amount: "150.00",
    base_amount: "2631.24",
  };

  it("publica sólo campos públicos: sin comisión ni costo base", () => {
    const normalized = normalizeRate(rate, 3)!;
    expect(normalized.totalAmount).toBe(3128.67);
    expect(normalized.nightlyAmount).toBe(1042.89);
    expect(normalized.boardType).toBe("Todo incluido");
    expect(normalized.availableQuantity).toBe(2);
    expect(Object.keys(normalized)).not.toContain("estimated_commission_amount");
    expect(JSON.stringify(normalized)).not.toContain("150.00");
    expect(JSON.stringify(normalized)).not.toContain("2631.24");
  });

  it("toma la fecha límite del tramo con el mayor reembolso", () => {
    const normalized = normalizeRate(rate, 3)!;
    expect(normalized.refundable).toBe(true);
    expect(normalized.cancellationUntil).toBe("2027-01-12T05:00:00Z");
  });

  it("no inventa reembolso cuando el proveedor no lo ofrece", () => {
    expect(normalizeRate({ ...rate, cancellation_timeline: [] }, 3)!.refundable).toBe(false);
    expect(normalizeRate({ ...rate, cancellation_timeline: [{ refund_amount: "0", before: "2027-01-12T05:00:00Z" }] }, 3)!.refundable).toBe(false);
    expect(normalizeRate({ ...rate, cancellation_timeline: undefined }, 3)!.cancellationUntil).toBeNull();
  });

  it("descarta una tarifa sin id, monto, moneda o noches", () => {
    expect(normalizeRate({ ...rate, id: "" }, 3)).toBeNull();
    expect(normalizeRate({ ...rate, total_amount: "0" }, 3)).toBeNull();
    expect(normalizeRate({ ...rate, total_currency: null, public_currency: null }, 3)).toBeNull();
    expect(normalizeRate(rate, 0)).toBeNull();
  });

  it("traduce los regímenes conocidos y deja legible lo desconocido", () => {
    expect(boardLabel("all_inclusive")).toBe("Todo incluido");
    expect(boardLabel("breakfast")).toBe("Con desayuno");
    expect(boardLabel("room_only")).toBe("Sólo habitación");
    expect(boardLabel("algo_nuevo")).toBe("algo nuevo");
    expect(boardLabel(null)).toBeNull();
  });

  it("ordena las tarifas de la habitación de menor a mayor precio", () => {
    const room = normalizeRoom({ name: "Junior Suite", beds: [{ type: "king", count: 1 }], photos: [], rates: [rate, { ...rate, id: "rat_barata", total_amount: "2000.00" }] }, 3)!;
    expect(room.rates.map((r) => r.id)).toEqual(["rat_barata", "rat_0000ABC"]);
    expect(room.beds).toBe("1 cama king size");
  });

  it("dice las camas en español y concuerda el plural", () => {
    expect(bedLabel([{ type: "king", count: 1 }])).toBe("1 cama king size");
    expect(bedLabel([{ type: "double", count: 2 }])).toBe("2 camas matrimoniales");
    expect(bedLabel([{ type: "single", count: 1 }, { type: "sofa_bed", count: 1 }])).toBe("1 cama individual · 1 sofá cama");
    // Un tipo desconocido se muestra tal cual, sin inventar traducción.
    expect(bedLabel([{ type: "water_bed", count: 1 }])).toBe("1 water bed");
    expect(bedLabel([])).toBeNull();
    expect(bedLabel(undefined)).toBeNull();
  });

  it("descarta una habitación sin nombre o sin ninguna tarifa válida", () => {
    expect(normalizeRoom({ name: "", rates: [rate] }, 3)).toBeNull();
    expect(normalizeRoom({ name: "Suite", rates: [] }, 3)).toBeNull();
  });
});

describe("detalle del hotel", () => {
  const detail = {
    id: "srr_0000BCpjyrfExQUpIixXTF",
    check_in_date: "2027-01-15",
    check_out_date: "2027-01-18",
    accommodation: {
      ...result.accommodation,
      description: "With a stay at Secrets Playa Blanca…",
      rooms: [
        { name: "Suite caro", rates: [{ id: "r1", total_amount: "6000", total_currency: "USD" }] },
        { name: "Suite barata", rates: [{ id: "r2", total_amount: "3000", total_currency: "USD" }] },
      ],
    },
  };

  it("ordena las habitaciones por la tarifa más baja y calcula el precio desde", () => {
    const normalized = normalizeDetail(detail, { checkIn: "2027-01-15", checkOut: "2027-01-18" })!;
    expect(normalized.rooms.map((r) => r.name)).toEqual(["Suite barata", "Suite caro"]);
    expect(normalized.nights).toBe(3);
    expect(normalized.cheapestNightly).toBe(1000);
    expect(normalized.currency).toBe("USD");
  });

  it("usa las fechas pedidas si el proveedor no las repite", () => {
    const sinFechas = { ...detail, check_in_date: undefined, check_out_date: undefined };
    expect(normalizeDetail(sinFechas, { checkIn: "2027-01-15", checkOut: "2027-01-18" })!.nights).toBe(3);
  });

  it("devuelve null sin id, nombre o fechas usables", () => {
    expect(normalizeDetail({ ...detail, id: undefined }, { checkIn: "2027-01-15", checkOut: "2027-01-18" })).toBeNull();
    expect(normalizeDetail(detail, { checkIn: "mal", checkOut: "peor" })).not.toBeNull(); // el proveedor sí trajo fechas
    expect(normalizeDetail({ ...detail, check_in_date: undefined, check_out_date: undefined }, { checkIn: "mal", checkOut: "peor" })).toBeNull();
  });

  it("acepta un hotel sin habitaciones disponibles sin romperse", () => {
    const vacio = { ...detail, accommodation: { ...detail.accommodation, rooms: [] } };
    const normalized = normalizeDetail(vacio, { checkIn: "2027-01-15", checkOut: "2027-01-18" })!;
    expect(normalized.rooms).toEqual([]);
    expect(normalized.cheapestNightly).toBeNull();
  });
});
