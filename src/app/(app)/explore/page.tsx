import Link from "next/link";
import { activeProperties } from "@/domains/properties/queries";
import { searchTimeInventory } from "@/domains/inventory/queries";
import { Page, Section } from "@/ui/page";
import { Chip } from "@/ui/chip";
import { EmptyState } from "@/ui/empty-state";
import { PhotoTile } from "@/ui/primitives";
import { Photo } from "@/ui/photo";
import { money, formatRange } from "@/core/format";
import { TravelTabs } from "@/ui/travel-tabs";
import { AffiliateOptions } from "@/ui/affiliate-options";
import { StayCard } from "@/domains/stays/stay-card";
import { anonId } from "@/core/anon-server";
import { geocode, HOME_DESTINATIONS } from "@/integrations/stays/destinations";
import { searchStays, StaysUnavailable, staysReady } from "@/integrations/stays/duffel-stays";
import type { StayResult, StaysFailure } from "@/integrations/stays/types";

const DESTINATIONS = [
  { slug: "cancun", name: "Cancún", tags: "Mar · Islas · Gastronomía", photo: "/demo/palms.webp" },
  { slug: "playa-del-carmen", name: "Playa del Carmen", tags: "Playa · Ciudad · Riviera", photo: "/demo/villa-pool.webp" },
  { slug: "tulum", name: "Tulum", tags: "Mar · Selva · Wellness", photo: "/demo/tulum-sea.webp" },
];
export const dynamic = "force-dynamic";

/** Como en vuelos: se compara todo lo recibido pero se presentan 12 a la vez. */
const PER_PAGE = 12;

export default async function ExplorePage({ searchParams }: { searchParams: Promise<{ destination?: string; checkIn?: string; checkOut?: string; guests?: string; ver?: string }> }) {
  const q = await searchParams;
  const destination = (q.destination ?? "").trim();
  const guests = Math.max(1, Math.min(30, Number(q.guests ?? 2) || 2));
  const hasDates = Boolean(q.checkIn && q.checkOut && q.checkOut > q.checkIn);
  const today = new Date().toISOString().slice(0, 10);

  // Sin destino escrito buscamos en Cancún: es la puerta de entrada al Caribe mexicano.
  const searchFor = destination || "Cancún";
  const place = hasDates ? await geocode(searchFor) : null;

  let hotels: StayResult[] = [];
  /** Cuántos encontró el proveedor antes de que nos quedáramos con los más baratos. */
  let hotelsFound = 0;
  let hotelFailure: StaysFailure | null = null;
  if (hasDates && place && staysReady()) {
    try {
      const found = await searchStays({
        latitude: place.latitude,
        longitude: place.longitude,
        checkIn: q.checkIn!,
        checkOut: q.checkOut!,
        guests: Math.min(9, guests),
      });
      hotels = found.results;
      hotelsFound = found.total;
    } catch (error) {
      hotelFailure = error instanceof StaysUnavailable ? error.failure : { kind: "error", status: 502, provider: "desconocido" };
    }
  }

  const [properties, inventory] = await Promise.all([
    activeProperties(),
    hasDates ? searchTimeInventory({ destination: destination || undefined, checkIn: q.checkIn, checkOut: q.checkOut, guests }) : Promise.resolve([]),
  ]);

  const visitor = await anonId();
  const stayHref = (stay: StayResult) =>
    `/hoteles/${stay.id}?${new URLSearchParams({ checkIn: stay.checkIn, checkOut: stay.checkOut, guests: String(Math.min(9, guests)), destination: searchFor })}`;
  const placeLabel = place ? place.name : searchFor;

  return (
    <Page wide>
      <TravelTabs current="stays" />
      <section className="travel-hero">
        <div className="travel-hero-copy"><p className="travel-kicker">CARIBE MEXICANO</p><h1>Tu próxima historia empieza aquí.</h1><p>Quédate, muévete, come, navega y descubre. Cancún, Playa del Carmen y Tulum en una sola experiencia, y hoteles en cualquier ciudad del mundo.</p></div>
        <div className="travel-hero-glow" aria-hidden />
      </section>
      <form action="/explore" className="grid gap-2 rounded-[26px] bg-surface p-3 hairline md:grid-cols-[1.35fr_1fr_1fr_.7fr_auto] md:items-end">
        <label className="grid gap-1.5"><span className="px-1 text-[11px] font-medium text-text-2">Destino</span>
          {/* Texto libre: acepta cualquier ciudad del mundo, con los tres de casa a un toque. */}
          <input name="destination" type="text" list="al-destinos" defaultValue={destination} placeholder="Cancún, Tulum, Madrid…" autoComplete="off" className="min-h-12 rounded-[16px] bg-bg px-4 text-[15px] outline-none hairline" />
          <datalist id="al-destinos">{HOME_DESTINATIONS.map(d => <option key={d.slug} value={d.name} />)}</datalist>
        </label>
        <label className="grid gap-1.5"><span className="px-1 text-[11px] font-medium text-text-2">Llegada</span><input name="checkIn" type="date" min={today} defaultValue={q.checkIn} required className="min-h-12 rounded-[16px] bg-bg px-4 text-[15px] outline-none hairline"/></label>
        <label className="grid gap-1.5"><span className="px-1 text-[11px] font-medium text-text-2">Salida</span><input name="checkOut" type="date" min={q.checkIn || today} defaultValue={q.checkOut} required className="min-h-12 rounded-[16px] bg-bg px-4 text-[15px] outline-none hairline"/></label>
        <label className="grid gap-1.5"><span className="px-1 text-[11px] font-medium text-text-2">Huéspedes</span><input name="guests" type="number" min="1" max="30" defaultValue={guests} className="min-h-12 rounded-[16px] bg-bg px-4 text-[15px] outline-none hairline"/></label>
        <button className="press min-h-12 rounded-[999px] bg-green-950 px-6 text-[15px] font-medium text-ivory">Buscar hoteles</button>
      </form>

      {hasDates ? <>
        {hotels.length ? (() => {
          const shown = Math.min(hotels.length, Math.max(1, Number(q.ver) || 1) * PER_PAGE);
          const more = new URLSearchParams({ destination, checkIn: q.checkIn!, checkOut: q.checkOut!, guests: String(guests), ver: String(Math.ceil(shown / PER_PAGE) + 1) });
          return <Section title={`${hotelsFound} ${hotelsFound === 1 ? "hotel" : "hoteles"} en ${placeLabel}`}>
            <p className="-mt-1 mb-4 text-sm text-text-2">{formatRange(q.checkIn!, q.checkOut!)} · {Math.min(9, guests)} {Math.min(9, guests) === 1 ? "huésped" : "huéspedes"} · precio total de la estancia, impuestos incluidos según el proveedor.{hotelsFound > hotels.length ? ` Te mostramos los ${hotels.length} más baratos.` : ""}</p>
            <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {hotels.slice(0, shown).map(stay => <li key={stay.id}><StayCard stay={stay} href={stayHref(stay)} /></li>)}
            </ul>
            {shown < hotels.length ? <div className="mt-7 text-center">
              <Link href={`/explore?${more}`} className="press inline-flex min-h-12 items-center rounded-[var(--radius-pill)] bg-surface px-6 text-[15px] font-medium hairline">Ver {Math.min(PER_PAGE, hotels.length - shown)} hoteles más</Link>
              <p className="mt-2 text-[13px] text-text-2">Mostrando {shown} de {hotels.length}, del más barato al más caro.</p>
            </div> : <p className="mt-6 text-center text-[13px] text-text-2">Mostrando los {hotels.length}, del más barato al más caro.</p>}
          </Section>;
        })() : <Section title={`Sin hoteles directos en ${placeLabel}`}>
          <div className="rounded-[26px] bg-surface p-6 hairline">
            {!place ? <>
              <p className="text-[17px]">No encontramos el destino “{searchFor}”.</p>
              <p className="mt-1 text-sm text-text-2">Revisa cómo se escribe o prueba con la ciudad más cercana.</p>
            </> : hotelFailure?.kind === "not_approved" ? <>
              <p className="text-[17px]">Nuestra conexión directa de hoteles todavía no está habilitada en producción.</p>
              <p className="mt-1 max-w-prose text-sm text-text-2">La integración está lista y probada, pero la cuenta de Duffel aún no tiene permiso de hospedaje en modo real. En lugar de enseñarte precios inventados, te dejamos buscar en nuestros socios.</p>
            </> : hotelFailure ? <>
              <p className="text-[17px]">No pudimos consultar hoteles en este momento.</p>
              <p className="mt-1 text-sm text-text-2">El proveedor no respondió. Vuelve a intentar en un momento o busca con nuestros socios.</p>
            </> : <>
              <p className="text-[17px]">No hay disponibilidad directa para esas fechas en {placeLabel}.</p>
              <p className="mt-1 text-sm text-text-2">Prueba otras fechas, menos huéspedes, o revisa a nuestros socios.</p>
            </>}
          </div>
          <AffiliateOptions
            title="Busca estas mismas fechas con nuestros socios"
            note={`Hospedaje en ${placeLabel} del ${formatRange(q.checkIn!, q.checkOut!)}.`}
            screen="explore"
            anonymousUser={visitor}
            destination={placeLabel}
            checkIn={q.checkIn}
            checkOut={q.checkOut}
            guests={guests}
            only={["expedia", "hoteles"]}
          />
        </Section>}

        {inventory.length ? <Section title={`${inventory.length} ${inventory.length === 1 ? "opción" : "opciones"} de tiempo All Living`}>
          <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{inventory.map(inv=><li key={inv.id}><Link href={`/book/stay/${inv.id}?checkIn=${q.checkIn}&checkOut=${q.checkOut}&guests=${guests}`} className="press group block"><div className="relative">{inv.property.cover?<Photo src={inv.property.cover.url} alt={inv.property.cover.alt} ratio="4/3" sizes="(max-width:768px) 100vw,33vw"/>:<div className="aspect-[4/3] rounded-[var(--radius-card)] bg-surface-2"/>}{inv.guaranteeEligible?<span className="absolute left-3 top-3 rounded-full bg-white/88 px-3 py-1 text-[11px] font-medium text-[#07394b] backdrop-blur">Garantía All Living</span>:null}</div><div className="mt-3 flex items-start justify-between gap-3"><div><h2 className="font-serif text-[21px] leading-tight">{inv.property.name}</h2><p className="mt-1 text-sm text-text-2">{inv.property.destination} · {formatRange(q.checkIn!,q.checkOut!)}</p></div><div className="shrink-0 text-right"><p className="text-[15px] font-medium">{inv.nightlyRate?money(inv.nightlyRate,inv.currency):"Consultar"}</p>{inv.nightlyRate?<p className="text-[11px] text-muted">por noche</p>:null}</div></div></Link></li>)}</ul>
        </Section> : null}
      </> : <>
        <Section title="Tres maneras de vivir el Caribe"><ul className="destination-stories">{DESTINATIONS.map((d,i)=><li key={d.slug} className={i===0?"destination-story is-wide":"destination-story"}><Link href={`/explore/${d.slug}`}><Photo src={d.photo} alt={d.name} ratio={i===0?"16/9":"4/5"} sizes={i===0?"(max-width:768px) 100vw,50vw":"(max-width:768px) 50vw,25vw"}/><span className="destination-story-shade"/><span className="destination-story-copy"><strong>{d.name}</strong><small>{d.tags}</small></span></Link></li>)}</ul></Section>
        {(() => {
          const visibles = properties.filter(p=>["Cancún","Playa del Carmen","Tulum"].includes(p.destination));
          return visibles.length ? <Section title="Propiedades para vivir">
            <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">{visibles.map(p=><li key={p.id}><PhotoTile href={`/properties/${p.id}`} src={p.cover?.url??null} alt={p.cover?.alt??p.name} title={p.name} subtitle={`${p.destination}${p.bedrooms?` · ${p.bedrooms} rec.`:""}`} badge={p.isDemo?<Chip>Demo</Chip>:undefined}/></li>)}</ul>
          </Section> : <Section title="Hoteles en todo el mundo">
            <EmptyState title="Elige tus fechas y busca" body="Pon llegada, salida y huéspedes arriba: te mostramos hoteles reales con foto, calificación y precio por noche. Sin cuenta y sin registro." />
          </Section>;
        })()}
      </>}
    </Page>
  );
}
