import Link from "next/link";
import { Star } from "@/ui/icons";
import { RemotePhoto } from "@/ui/remote-photo";
import { money } from "@/core/format";
import type { StayResult } from "@/integrations/stays/types";

function Stars({ count }: { count: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${count} ${count === 1 ? "estrella" : "estrellas"}`}>
      {Array.from({ length: count }, (_, i) => (
        <Star key={i} size={12} className="fill-current text-[#c99a2e]" aria-hidden />
      ))}
    </span>
  );
}

/** Nota 0–10 del proveedor, con la etiqueta que le corresponde. */
function scoreLabel(score: number): string {
  if (score >= 9) return "Excepcional";
  if (score >= 8) return "Muy bien";
  if (score >= 7) return "Bien";
  return "Aceptable";
}

export function StayCard({ stay, href }: { stay: StayResult; href: string }) {
  const place = [stay.city, stay.region].filter(Boolean).join(", ");
  return (
    <Link href={href} className="press group block">
      <RemotePhoto src={stay.photo} alt={stay.name} sizes="(max-width:768px) 100vw, 33vw">
        {stay.reviewScore !== null ? (
          <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-medium text-[#07394b] backdrop-blur">
            {stay.reviewScore.toFixed(1)} · {scoreLabel(stay.reviewScore)}
            {/* El conteo iba a 65% de opacidad y quedaba en 4.3:1; a plena tinta cumple AA. */}
            {stay.reviewCount ? <span className="font-normal"> ({stay.reviewCount})</span> : null}
          </span>
        ) : null}
      </RemotePhoto>
      <div className="mt-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          {stay.stars ? <Stars count={stay.stars} /> : null}
          <h3 className="mt-0.5 font-serif text-[19px] leading-tight">{stay.name}</h3>
          {place ? <p className="mt-1 truncate text-sm text-text-2">{place}</p> : null}
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[15px] font-medium">{money(stay.nightlyAmount, stay.currency)}</p>
          {/* El precio es información, no adorno: text-2 (#55534d) cumple AA; muted no. */}
          <p className="text-[11px] text-text-2">por noche</p>
          <p className="mt-1 text-[11px] text-text-2">
            {money(stay.totalAmount, stay.currency)} · {stay.nights} {stay.nights === 1 ? "noche" : "noches"}
          </p>
        </div>
      </div>
    </Link>
  );
}
