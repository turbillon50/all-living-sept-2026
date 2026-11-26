import "server-only";
import { cookies } from "next/headers";
import { ANON_COOKIE, validAnonId } from "./anon";

/** Lee el id anónimo de atribución. Devuelve "anon" si no hay cookie todavía. */
export async function anonId(): Promise<string> {
  try {
    return validAnonId((await cookies()).get(ANON_COOKIE)?.value);
  } catch {
    return "anon";
  }
}
