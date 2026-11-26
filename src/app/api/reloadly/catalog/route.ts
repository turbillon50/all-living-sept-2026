import { NextResponse } from "next/server";
import { catalogInput } from "@/integrations/reloadly/catalog";
import { failureOf, getCatalog, reloadlyReady } from "@/integrations/reloadly/provider";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const input = catalogInput.safeParse(Object.fromEntries(query));
  if (!input.success) return NextResponse.json({ error: "Consulta inválida." }, { status: 400 });
  if (!reloadlyReady()) return NextResponse.json({ ready: false, reason: "no_credentials", error: "El catálogo de tarjetas aún no está conectado." }, { status: 503 });
  try {
    return NextResponse.json({ ready: true, ...(await getCatalog(input.data)) }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } });
  } catch (error) {
    const failure = failureOf(error);
    // La credencial rechazada no es un error pasajero: se responde 503 y se dice la causa,
    // sin devolver el cuerpo del proveedor al navegador.
    return failure.kind === "credentials"
      ? NextResponse.json(
          { ready: false, reason: "invalid_credentials", error: "El proveedor de tarjetas rechazó las credenciales de All Living. Hay que renovarlas." },
          { status: 503 },
        )
      : NextResponse.json({ ready: false, reason: "provider_error", error: "No pudimos consultar el catálogo. Intenta de nuevo." }, { status: 502 });
  }
}
