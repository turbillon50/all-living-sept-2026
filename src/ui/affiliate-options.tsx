import { ArrowRight } from "@/ui/icons";
import { ADVERTISER_LABELS, availableAdvertisers, awinLink, staySearchUrl, type AwinAdvertiser } from "@/integrations/affiliates/awin";

/**
 * Respaldo afiliado. Se muestra cuando el proveedor directo no tiene resultados o no
 * está habilitado. Si una variable AWIN_MID_* no existe, ese botón simplemente no
 * aparece: nunca se publica un enlace de afiliado a medias.
 */
export function AffiliateOptions({
  title,
  note,
  screen,
  anonymousUser,
  destination,
  checkIn,
  checkOut,
  guests,
  only,
}: {
  title: string;
  note?: string;
  screen: string;
  anonymousUser?: string | null;
  destination: string;
  checkIn?: string | null;
  checkOut?: string | null;
  guests?: number;
  only?: readonly AwinAdvertiser[];
}) {
  const options = availableAdvertisers(only)
    .map((advertiser) => {
      const target = staySearchUrl(advertiser, { destination, checkIn, checkOut, guests });
      const href = target ? awinLink({ advertiser, target, screen, anonymousUser }) : null;
      return href ? { advertiser, href } : null;
    })
    .filter((option): option is { advertiser: AwinAdvertiser; href: string } => option !== null);

  if (options.length === 0) return null;

  return (
    <section className="mt-6 rounded-[var(--radius-card)] bg-surface p-5 hairline md:p-6">
      <h3 className="font-serif text-[20px] leading-tight">{title}</h3>
      {note ? <p className="mt-1.5 max-w-prose text-sm text-text-2">{note}</p> : null}
      <ul className="mt-4 flex flex-wrap gap-2.5">
        {options.map(({ advertiser, href }) => (
          <li key={advertiser}>
            <a
              href={href}
              target="_blank"
              rel="sponsored nofollow noopener"
              className="press inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-pill)] bg-surface-2 px-4 text-[15px] font-medium text-text hairline hover:bg-surface"
            >
              Ver más opciones en {ADVERTISER_LABELS[advertiser]}
              <ArrowRight size={15} aria-hidden />
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-text-2">
        Enlaces de afiliado: si reservas ahí, All Living puede recibir una comisión. El precio que ves es el del sitio del anunciante.
      </p>
    </section>
  );
}
