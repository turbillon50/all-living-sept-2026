"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "./cn";

/**
 * Fotografía de un proveedor externo. Duffel y Viator entregan URLs que a veces ya
 * están muertas (404): si la imagen falla se oculta y queda el fondo con su leyenda,
 * en lugar del icono de imagen rota. Sin optimizar: son hosts de terceros.
 */
export function RemotePhoto({
  src,
  alt,
  sizes,
  ratio = "4/3",
  className,
  rounded = true,
  children,
}: {
  src: string | null;
  alt: string;
  sizes: string;
  ratio?: string;
  className?: string;
  rounded?: boolean;
  children?: React.ReactNode;
}) {
  const [broken, setBroken] = useState(false);
  const show = src && !broken;
  return (
    <div
      className={cn("relative overflow-hidden bg-sand-200", rounded && "rounded-[var(--radius-card)]", className)}
      style={{ aspectRatio: ratio }}
    >
      {show ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          unoptimized
          onError={() => setBroken(true)}
          className="object-cover transition-transform duration-700 group-hover:scale-[1.035]"
        />
      ) : (
        <span className="absolute inset-0 flex items-center justify-center px-3 text-center text-[12px] text-text-2">
          Sin fotografía disponible
        </span>
      )}
      {children}
    </div>
  );
}
