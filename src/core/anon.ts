/**
 * Identificador anónimo del visitante, sólo para atribución de afiliados (clickref2).
 * No contiene correo, nombre ni id de Clerk: es un número aleatorio por navegador y
 * se puede borrar limpiando cookies.
 *
 * Este módulo lo comparten el middleware (que siembra la cookie) y el servidor
 * (que la lee), así que no puede importar `next/headers`: ver `anon-server.ts`.
 */
export const ANON_COOKIE = "al_anon";

export function newAnonId(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 24);
}

export function validAnonId(value: string | undefined | null): string {
  return value && /^[a-f0-9]{8,32}$/.test(value) ? value : "anon";
}
