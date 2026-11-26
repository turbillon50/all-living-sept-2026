import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Page, Section } from "@/ui/page";
import { ChevronLeft, Star } from "@/ui/icons";
import { money, formatRange } from "@/core/format";
import { AffiliateOptions } from "@/ui/affiliate-options";
import { anonId } from "@/core/anon-server";
import { stayRates, StaysUnavailable, staysReady } from "@/integrations/stays/duffel-stays";
import { saveStayIntent } from "@/domains/stays/stay-intent";
import type { StayDetail } from "@/integrations/stays/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Hotel · All Living",
  description: "Habitaciones, tarifas y condiciones del hotel que elegiste.",
};

type Params = { params: Promise<{ id: string }>; searchParams: Promise<{ checkIn?: string; checkOut?: string; guests?: string; destination?: string; intento?: string }> };

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export default async function HotelPage({ params, searchParams }: Params) {
  const { id } = await params;
  const q = await searchParams;
  if (!/^srr_[A-Za-z0-9]+$/.test(id)) notFound();
  if (!q.checkIn || !q.checkOut || !ISO.test(q.checkIn) || !ISO.test(q.checkOut) || q.checkOut <= q.checkIn) notFound();

  const guests = Math.max(1, Math.min(9, Number(q.guests ?? 2) || 2));
  const destination = (q.destination ?? "").trim();
  const backTo = `/explore?${new URLSearchParams({ destination, checkIn: q.checkIn, checkOut: q.checkOut, guests: String(guests) })}`;
  const here = `/hoteles/${id}?${new URLSearchParams({ checkIn: q.checkIn, checkOut: q.checkOut, guests: String(guests), destination })}`;

  let detail: StayDetail | null = null;
  let expired = false;
  if (staysReady()) {
    try {
      detail = await stayRates(id, { checkIn: q.checkIn, checkOut: q.checkOut });
    } catch (error) {
      // El id de búsqueda de Duffel caduca en minutos: hay que repetir la búsqueda.
      expired = error instanceof StaysUnavailable;
    }
  }

  const visitor = await anonId();

  if (!detail) {
    return (
      <Page>
        <Link href={backTo} className="tapable mt-6 inline-flex min-h-11 items-center gap-1.5 text-sm text-text-2"><ChevronLeft size={16} aria-hidden />Volver a la búsqueda</Link>
        <Section title={expired ? "Esta búsqueda ya caducó" : "No pudimos abrir este hotel"}>
          <div className="rounded-[var(--radius-card)] bg-surface p-6 hairline">
            <p className="text-[17px]">{expired ? "Las tarifas de hotel caducan a los pocos minutos." : "El proveedor no devolvió habitaciones para este hotel."}</p>
            <p className="mt-1 max-w-prose text-sm text-text-2">{expired ? "Vuelve a buscar y las traemos otra vez con precios vigentes." : "Puede que se haya agotado la disponibilidad para esas fechas."}</p>
            <Link href={backTo} className="press mt-4 inline-flex min-h-11 items-center rounded-[var(--radius-pill)] bg-green-950 px-5 text-[15px] font-medium text-ivory">Buscar de nuevo</Link>
          </div>
          {destination ? <AffiliateOptions title="O busca estas fechas con nuestros socios" screen="hotel" anonymousUser={visitor} destination={destination} checkIn={q.checkIn} checkOut={q.checkOut} guests={guests} only={["expedia", "hoteles"]} /> : null}
        </Section>
      </Page>
    );
  }

  const place = [detail.address, detail.city].filter(Boolean).join(" · ");

  return (
    <Page wide>
      <Link href={backTo} className="tapable mt-5 inline-flex min-h-11 items-center gap-1.5 text-sm text-text-2"><ChevronLeft size={16} aria-hidden />Volver a la búsqueda</Link>

      <header className="mt-2">
        {detail.stars ? <span className="inline-flex items-center gap-0.5" aria-label={`${detail.stars} estrellas`}>{Array.from({ length: detail.stars }, (_, i) => <Star key={i} size={13} className="fill-current text-[#c99a2e]" aria-hidden />)}</span> : null}
        <h1 className="mt-1 font-serif text-[30px] leading-[1.08] md:text-[42px]">{detail.name}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-2">
          {place ? <span>{place}</span> : null}
          {detail.reviewScore !== null ? <span className="font-medium text-text">{detail.reviewScore.toFixed(1)}/10{detail.reviewCount ? ` · ${detail.reviewCount} reseñas` : ""}</span> : null}
        </p>
        <p className="mt-1 text-sm text-text-2">{formatRange(detail.checkIn, detail.checkOut)} · {detail.nights} {detail.nights === 1 ? "noche" : "noches"} · {guests} {guests === 1 ? "huésped" : "huéspedes"}</p>
      </header>

      {q.intento === "guardado" ? <p role="status" className="mt-5 rounded-[var(--radius-card)] bg-accent-soft px-5 py-4 text-[15px] text-green-900">Guardamos tu intención de reserva. Te avisamos en cuanto podamos confirmarla y cobrarla desde All Living.</p> : null}

      {detail.photos.length ? <ul className="mt-6 grid grid-cols-2 gap-2.5 md:grid-cols-4">
        {detail.photos.slice(0, 8).map((photo, i) => (
          <li key={photo} className={i === 0 ? "col-span-2 row-span-2" : undefined}>
            <div className="relative overflow-hidden rounded-[var(--radius-card)] bg-sand-200" style={{ aspectRatio: i === 0 ? "4/3" : "1/1" }}>
              <Image src={photo} alt={`${detail.name} — fotografía ${i + 1}`} fill unoptimized sizes={i === 0 ? "(max-width:768px) 100vw, 50vw" : "(max-width:768px) 50vw, 25vw"} className="object-cover" />
            </div>
          </li>
        ))}
      </ul> : null}

      {detail.amenities.length ? <Section title="Servicios del hotel">
        <ul className="flex flex-wrap gap-2">{detail.amenities.map(item => <li key={item} className="rounded-[var(--radius-pill)] bg-surface px-3.5 py-2 text-[13px] hairline">{item}</li>)}</ul>
      </Section> : null}

      <Section title={`${detail.rooms.length} ${detail.rooms.length === 1 ? "habitación disponible" : "habitaciones disponibles"}`}>
        <ul className="grid gap-4">
          {detail.rooms.map(room => (
            <li key={room.name} className="overflow-hidden rounded-[var(--radius-card)] bg-surface hairline">
              <div className="flex flex-col gap-4 p-4 sm:flex-row md:p-5">
                {room.photos[0] ? <div className="relative shrink-0 overflow-hidden rounded-[18px] bg-sand-200 sm:w-52" style={{ aspectRatio: "4/3" }}>
                  <Image src={room.photos[0]} alt={room.name} fill unoptimized sizes="(max-width:640px) 100vw, 208px" className="object-cover" />
                </div> : null}
                <div className="min-w-0 flex-1">
                  <h3 className="font-serif text-[20px] leading-tight">{room.name}</h3>
                  {room.beds ? <p className="mt-1 text-sm text-text-2">{room.beds}</p> : null}
                  <ul className="mt-3 grid gap-2.5">
                    {room.rates.map(rate => (
                      <li key={rate.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] bg-bg px-3.5 py-3 hairline">
                        <div className="min-w-0">
                          <p className="text-[14px] font-medium">{rate.boardType ?? "Sólo habitación"}</p>
                          <p className="mt-0.5 text-[12px] text-text-2">
                            {rate.refundable
                              ? rate.cancellationUntil
                                ? `Cancelación con reembolso hasta el ${new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(rate.cancellationUntil))}`
                                : "Cancelación con reembolso"
                              : "No reembolsable"}
                            {rate.availableQuantity !== null && rate.availableQuantity <= 3 ? ` · Quedan ${rate.availableQuantity}` : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <p className="text-[15px] font-medium">{money(rate.nightlyAmount, rate.currency)}</p>
                            <p className="text-[11px] text-muted">por noche · {money(rate.totalAmount, rate.currency)} total</p>
                          </div>
                          <form action={saveStayIntent}>
                            <input type="hidden" name="stayId" value={detail.id} />
                            <input type="hidden" name="name" value={detail.name} />
                            <input type="hidden" name="checkIn" value={detail.checkIn} />
                            <input type="hidden" name="checkOut" value={detail.checkOut} />
                            <input type="hidden" name="guests" value={guests} />
                            <input type="hidden" name="rateId" value={rate.id} />
                            <input type="hidden" name="totalAmount" value={rate.totalAmount} />
                            <input type="hidden" name="currency" value={rate.currency} />
                            <input type="hidden" name="returnTo" value={here} />
                            <button className="press inline-flex min-h-11 items-center rounded-[var(--radius-pill)] bg-green-950 px-4 text-sm font-medium text-ivory">Reservar</button>
                          </form>
                        </div>
                      </li>
                    ))}
                  </ul>
                  {(() => {
                    const conditions = room.rates.find(rate => rate.conditions.length)?.conditions ?? [];
                    return conditions.length ? <details className="mt-3 text-[13px]">
                      <summary className="tapable cursor-pointer list-none text-text-2 underline [&::-webkit-details-marker]:hidden">Condiciones del proveedor (en inglés)</summary>
                      <ul className="mt-2 grid gap-1.5 text-text-2">{conditions.map(condition => <li key={condition}>{condition}</li>)}</ul>
                    </details> : null;
                  })()}
                </div>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[13px] text-text-2">Al tocar “Reservar” guardamos tu intención y te pedimos iniciar sesión. Todavía no cobramos ni emitimos la reserva desde All Living: esa fase llega después.</p>
      </Section>

      {detail.description ? <Section title="Sobre el hotel">
        <details className="rounded-[var(--radius-card)] bg-surface p-5 hairline">
          <summary className="tapable cursor-pointer list-none text-[15px] font-medium [&::-webkit-details-marker]:hidden">Descripción del proveedor (en inglés)</summary>
          <p className="mt-3 text-sm leading-relaxed text-text-2">{detail.description}</p>
        </details>
      </Section> : null}

      {destination ? <AffiliateOptions title="Compara este destino con nuestros socios" screen="hotel" anonymousUser={visitor} destination={destination} checkIn={detail.checkIn} checkOut={detail.checkOut} guests={guests} only={["expedia", "hoteles"]} /> : null}
    </Page>
  );
}
