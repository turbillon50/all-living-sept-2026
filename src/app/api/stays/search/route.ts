import { NextResponse } from "next/server";
import { z } from "zod";
import { geocode } from "@/integrations/stays/destinations";
import { searchStays, StaysUnavailable, staysDisabledReason } from "@/integrations/stays/duffel-stays";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const schema = z
  .object({
    destination: z.string().trim().min(2).max(80),
    checkIn: z.string().regex(ISO_DATE),
    checkOut: z.string().regex(ISO_DATE),
    guests: z.coerce.number().int().min(1).max(9).default(2),
    rooms: z.coerce.number().int().min(1).max(5).default(1),
  })
  .refine((value) => Date.parse(`${value.checkOut}T00:00:00Z`) > Date.parse(`${value.checkIn}T00:00:00Z`), {
    message: "La salida debe ser después de la llegada.",
  });

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Revisa el destino, las fechas y los huéspedes." }, { status: 400 });
  }
  const disabled = staysDisabledReason();
  if (disabled) return NextResponse.json({ ready: false, reason: disabled.kind, error: "El hospedaje directo no está habilitado." }, { status: 503 });

  const place = await geocode(parsed.data.destination);
  if (!place) return NextResponse.json({ ready: true, destination: null, results: [], total: 0, error: "No encontramos ese destino." }, { status: 404 });

  try {
    const { results, total } = await searchStays({
      latitude: place.latitude,
      longitude: place.longitude,
      checkIn: parsed.data.checkIn,
      checkOut: parsed.data.checkOut,
      guests: parsed.data.guests,
      rooms: parsed.data.rooms,
    });
    return NextResponse.json(
      { ready: true, destination: { name: place.name, region: place.region }, results, total },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof StaysUnavailable && error.failure.kind === "not_approved") {
      // La cuenta no tiene Stays habilitado en este modo. Es un permiso, no una falla pasajera.
      return NextResponse.json({ ready: false, reason: "not_approved", error: "La cuenta de hospedaje no está habilitada en este entorno." }, { status: 503 });
    }
    return NextResponse.json({ ready: false, reason: "provider_error", error: "No pudimos consultar hospedaje. Intenta de nuevo." }, { status: 502 });
  }
}
