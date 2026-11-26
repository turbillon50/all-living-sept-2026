import { describe, expect, it } from "vitest";
import { normalizeExperience, VIATOR_PARTNER_ID } from "../normalize";

/** Recorte real de `POST /products/search` para el destino 631 (Cancún), es-MX. */
const product = {
  productCode: "391831P2",
  title: "Tour Privado a Tulum, Cenote y Natación con Tortugas",
  description: "Explora   cenotes\ny nada con tortugas.",
  productUrl: "https://www.viator.com/es-MX/tours/Playa-del-Carmen/x/d5501-391831P2?mcid=42383&pid=P00303684&medium=api&api_version=2.0",
  reviews: { combinedAverageRating: 4.96, totalReviews: 251 },
  duration: { variableDurationFromMinutes: 300, variableDurationToMinutes: 420 },
  pricing: { currency: "USD", summary: { fromPrice: 297 } },
  flags: ["FREE_CANCELLATION", "PRIVATE_TOUR"],
  images: [
    {
      variants: [
        { width: 75, height: 75, url: "https://media-cdn.tripadvisor.com/media/a/75x75/caption.jpg" },
        { width: 480, height: 320, url: "https://media-cdn.tripadvisor.com/media/a/480x320/caption.jpg" },
        { width: 720, height: 480, url: "https://media-cdn.tripadvisor.com/media/a/720x480/caption.jpg" },
        { width: 1024, height: 768, url: "https://media-cdn.tripadvisor.com/media/a/1024x768/caption.jpg" },
      ],
    },
  ],
};

describe("experiencias de Viator", () => {
  it("normaliza un producto real completo", () => {
    const item = normalizeExperience(product)!;
    expect(item.code).toBe("391831P2");
    expect(item.title).toContain("Tour Privado a Tulum");
    expect(item.rating).toBe(5);
    expect(item.reviewCount).toBe(251);
    expect(item.fromPrice).toBe(297);
    expect(item.currency).toBe("USD");
    expect(item.freeCancellation).toBe(true);
    expect(item.summary).toBe("Explora cenotes y nada con tortugas.");
  });

  it("muestra la duración variable en horas legibles", () => {
    expect(normalizeExperience(product)!.durationLabel).toBe("5 horas – 7 horas");
    expect(normalizeExperience({ ...product, duration: { fixedDurationInMinutes: 90 } })!.durationLabel).toBe("1 h 30 min");
    expect(normalizeExperience({ ...product, duration: { fixedDurationInMinutes: 2880 } })!.durationLabel).toBe("2 días");
    expect(normalizeExperience({ ...product, duration: {} })!.durationLabel).toBeNull();
  });

  it("elige la foto más grande que no pase de 720px", () => {
    expect(normalizeExperience(product)!.photo).toBe("https://media-cdn.tripadvisor.com/media/a/720x480/caption.jpg");
  });

  it("conserva el pid de afiliado en el enlace", () => {
    const item = normalizeExperience(product)!;
    expect(item.url).toContain(`pid=${VIATOR_PARTNER_ID}`);
  });

  it("vuelve a poner nuestro pid si el proveedor manda otro", () => {
    const ajeno = { ...product, productUrl: "https://www.viator.com/es-MX/tours/x/d631-1?pid=P99999999" };
    expect(normalizeExperience(ajeno)!.url).toContain(`pid=${VIATOR_PARTNER_ID}`);
    expect(normalizeExperience(ajeno)!.url).not.toContain("P99999999");
  });

  it("rechaza un enlace que no sea de viator.com", () => {
    expect(normalizeExperience({ ...product, productUrl: "https://viator.com.phishing.ru/x" })).toBeNull();
    expect(normalizeExperience({ ...product, productUrl: "http://www.viator.com/x" })).toBeNull();
    expect(normalizeExperience({ ...product, productUrl: undefined })).toBeNull();
  });

  it("descarta un producto sin código o sin título", () => {
    expect(normalizeExperience({ ...product, productCode: "" })).toBeNull();
    expect(normalizeExperience({ ...product, title: "   " })).toBeNull();
    expect(normalizeExperience(null)).toBeNull();
  });

  it("deja en null lo que el proveedor no manda, sin inventarlo", () => {
    const pelado = { productCode: "X1", title: "Tour", productUrl: product.productUrl };
    const item = normalizeExperience(pelado)!;
    expect(item.rating).toBeNull();
    expect(item.reviewCount).toBeNull();
    expect(item.fromPrice).toBeNull();
    expect(item.currency).toBeNull();
    expect(item.photo).toBeNull();
    expect(item.freeCancellation).toBe(false);
  });

  it("ignora calificaciones y precios fuera de rango", () => {
    expect(normalizeExperience({ ...product, reviews: { combinedAverageRating: 7 } })!.rating).toBeNull();
    expect(normalizeExperience({ ...product, pricing: { currency: "USD", summary: { fromPrice: 0 } } })!.fromPrice).toBeNull();
    expect(normalizeExperience({ ...product, pricing: { currency: "dolares", summary: { fromPrice: 10 } } })!.currency).toBeNull();
  });
});
