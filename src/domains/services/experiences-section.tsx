import Image from "next/image";
import { Section } from "@/ui/page";
import { Star, ArrowRight } from "@/ui/icons";
import { money } from "@/core/format";
import { Segmented } from "@/ui/primitives";
import { AffiliateOptions } from "@/ui/affiliate-options";
import { anonId } from "@/core/anon-server";
import { HOME_DESTINATIONS } from "@/integrations/stays/destinations";
import { searchExperiences, viatorReady, ViatorUnavailable, type Experience } from "@/integrations/viator/experiences";

function ExperienceCard({ item }: { item: Experience }) {
  return (
    <a href={item.url} target="_blank" rel="sponsored nofollow noopener" className="press group block">
      <div className="relative overflow-hidden rounded-[var(--radius-card)] bg-sand-200" style={{ aspectRatio: "4/3" }}>
        {item.photo ? (
          <Image src={item.photo} alt={item.title} fill unoptimized sizes="(max-width:768px) 50vw, 25vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.035]" />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-muted">Sin fotografía</div>
        )}
        {item.freeCancellation ? <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-medium text-[#07394b] backdrop-blur">Cancelación gratis</span> : null}
      </div>
      <div className="mt-2.5">
        {item.rating !== null ? (
          <p className="flex items-center gap-1 text-[12px] text-text-2">
            <Star size={12} className="fill-current text-[#c99a2e]" aria-hidden />
            <span className="font-medium text-text">{item.rating.toFixed(1)}</span>
            {item.reviewCount ? <span>({item.reviewCount})</span> : null}
            {item.durationLabel ? <span>· {item.durationLabel}</span> : null}
          </p>
        ) : item.durationLabel ? <p className="text-[12px] text-text-2">{item.durationLabel}</p> : null}
        <h3 className="mt-0.5 line-clamp-2 text-[15px] font-medium leading-snug">{item.title}</h3>
        {item.fromPrice !== null && item.currency ? (
          <p className="mt-1 text-[13px] text-text-2"><span className="font-medium text-text">{money(item.fromPrice, item.currency)}</span> por persona</p>
        ) : null}
      </div>
    </a>
  );
}

/**
 * Tours y actividades reales de Viator para los tres destinos de casa. El enlace
 * manda al producto con nuestro pid de afiliado, así que va marcado como patrocinado.
 */
export async function ExperiencesSection({ destination }: { destination?: string }) {
  const place = HOME_DESTINATIONS.find((d) => d.slug === destination) ?? HOME_DESTINATIONS[0]!;
  const visitor = await anonId();
  const href = (slug: string) => `/services?experiencias=${slug}`;

  let items: Experience[] = [];
  let failed = false;
  if (viatorReady() && place.viatorDestinationId) {
    try {
      items = await searchExperiences({ destinationId: place.viatorDestinationId, count: 8 });
    } catch (error) {
      failed = error instanceof ViatorUnavailable;
    }
  }

  const title = `Tours y actividades en ${place.name}`;

  if (!viatorReady()) {
    return (
      <Section title="Tours y actividades">
        <div className="rounded-[var(--radius-card)] bg-surface p-6 hairline">
          <p className="text-[17px]">Nuestro catálogo de experiencias no está conectado en este entorno.</p>
          <p className="mt-1 max-w-prose text-sm text-text-2">Falta la llave del proveedor de tours. Mientras tanto puedes buscar con nuestros socios.</p>
        </div>
        <AffiliateOptions title="Busca experiencias con nuestros socios" screen="experiencias" anonymousUser={visitor} destination={place.name} only={["viator", "xcaret"]} />
      </Section>
    );
  }

  return (
    <Section title={title} action={<a href={`https://www.viator.com/es-MX/${encodeURIComponent(place.name)}/d${place.viatorDestinationId}-ttd?pid=P00303684`} target="_blank" rel="sponsored nofollow noopener" className="inline-flex items-center gap-1 text-sm text-green-900">Ver todo<ArrowRight size={14} aria-hidden /></a>}>
      <div className="mb-4">
        <Segmented current={place.slug} items={HOME_DESTINATIONS.map((d) => ({ key: d.slug, label: d.name, href: href(d.slug) }))} />
      </div>
      {items.length ? <>
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {items.map((item) => <li key={item.code}><ExperienceCard item={item} /></li>)}
        </ul>
        <p className="mt-3 text-xs text-muted">Experiencias operadas por terceros y reservadas en Viator. All Living puede recibir una comisión; el precio es el de Viator.</p>
      </> : <>
        <div className="rounded-[var(--radius-card)] bg-surface p-6 hairline">
          <p className="text-[17px]">{failed ? "No pudimos consultar las experiencias en este momento." : `Todavía no hay actividades publicadas para ${place.name}.`}</p>
          <p className="mt-1 max-w-prose text-sm text-text-2">{failed ? "El proveedor de tours no respondió. Vuelve a intentar en un momento." : "Prueba con otro destino de la lista."}</p>
        </div>
        <AffiliateOptions title="Busca experiencias con nuestros socios" screen="experiencias" anonymousUser={visitor} destination={place.name} only={["viator", "xcaret"]} />
      </>}
    </Section>
  );
}
