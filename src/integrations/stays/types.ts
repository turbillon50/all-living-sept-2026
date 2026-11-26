/** Campos públicos de hospedaje. Comisiones y costos del proveedor nunca cruzan esta frontera. */
export type StayPhoto = { url: string };

export type StayResult = {
  /** Id del resultado de búsqueda de Duffel (srr_…). Caduca; se revalida al abrir el detalle. */
  id: string;
  name: string;
  /** Estrellas declaradas por el hotel (1–5), si el proveedor las entrega. */
  stars: number | null;
  /** Calificación de huéspedes 0–10 y número de reseñas. */
  reviewScore: number | null;
  reviewCount: number | null;
  city: string | null;
  region: string | null;
  country: string | null;
  address: string | null;
  photo: string | null;
  photos: string[];
  amenities: string[];
  /** Precio total de la estancia completa para los huéspedes pedidos. */
  totalAmount: number;
  currency: string;
  /** Total dividido entre las noches de la estancia. */
  nightlyAmount: number;
  nights: number;
  checkIn: string;
  checkOut: string;
  rooms: number;
  guests: number;
  expiresAt: string | null;
};

export type StayRate = {
  id: string;
  name: string | null;
  /** Régimen de alimentos: todo incluido, desayuno, sólo habitación… */
  boardType: string | null;
  totalAmount: number;
  currency: string;
  nightlyAmount: number;
  /** `true` sólo cuando el proveedor declara una política de cancelación con reembolso. */
  refundable: boolean;
  cancellationUntil: string | null;
  conditions: string[];
  availableQuantity: number | null;
};

export type StayRoom = {
  name: string;
  beds: string | null;
  photos: string[];
  rates: StayRate[];
};

export type StayDetail = {
  id: string;
  name: string;
  stars: number | null;
  reviewScore: number | null;
  reviewCount: number | null;
  description: string | null;
  address: string | null;
  city: string | null;
  photos: string[];
  amenities: string[];
  checkIn: string;
  checkOut: string;
  nights: number;
  rooms: StayRoom[];
  currency: string | null;
  cheapestNightly: number | null;
};

/** Motivo por el que no hay resultados, para poder decir la verdad en pantalla. */
export type StaysFailure =
  | { kind: "disabled" }
  | { kind: "no_token" }
  | { kind: "not_approved"; status: number; provider: string }
  | { kind: "error"; status: number; provider: string };
