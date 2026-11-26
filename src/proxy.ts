import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { ANON_COOKIE, newAnonId } from "@/core/anon";

const EVENTS_HOSTS = new Set(["events.alliving.live", "events.localhost"]);

function isEventsHost(host: string | null) {
  return EVENTS_HOSTS.has((host ?? "").split(":")[0]?.toLowerCase() ?? "");
}

/**
 * Explorar, el detalle de una propiedad, servicios y proveedores son PÚBLICOS: se navegan sin cuenta,
 * como en cualquier marketplace de hospedaje. La sesión se pide al operar (reservar,
 * liberar semana, publicar), no al mirar. `/properties` a secas es "mis propiedades"
 * y sigue siendo privada: lo público es el catálogo (/explore) y la ficha (/properties/:id). La dirección exacta y los datos del titular
 * nunca salen en la vista pública.
 *
 * Rutas que exigen sesión. Todo lo demás (marketing, auth, invitaciones, offline, health, 404) es público.
 * Los layouts de (app) y (onboarding) vuelven a verificar la sesión: esto es defensa en profundidad, no la única puerta.
 */
const isProtected = createRouteMatcher([
  "/home(.*)",
  "/onboarding(.*)",
  "/stays(.*)",
  "/weeks(.*)",
  "/fractions(.*)",
  "/book/(.*)",
  "/bookings(.*)",
  "/pass(.*)",
  "/notifications(.*)",
  "/income(.*)",
  "/support(.*)",
  "/incidents(.*)",
  "/profile(.*)",
  // OJO: "/pro(.*)" capturaba también /properties y /profile. Anclado a segmento.
  "/pro",
  "/pro/(.*)",
  "/properties",
  "/ops(.*)",
  "/admin(.*)",
]);

const allLivingMiddleware = clerkMiddleware(async (auth, req) => {
  // auth.protect() sin opciones responde 404 a quien no trae sesión: un link compartido
  // moría en "Este lugar no existe". Mandamos a /sign-in y Clerk regresa a la ruta pedida.
  if (isProtected(req)) {
    const signIn = new URL("/sign-in", req.url).toString();
    await auth.protect({ unauthenticatedUrl: signIn, unauthorizedUrl: signIn });
  }
  // Nada más: devolver una respuesta propia aquí anula el handshake de Clerk.
});

/**
 * Siembra el id anónimo de atribución de afiliados sin tocar la respuesta de Clerk:
 * sólo agrega una cookie a la respuesta que ya se decidió. Si algo falla, se devuelve
 * la respuesta intacta; la atribución es prescindible, el handshake no.
 */
async function withAnonId(req: NextRequest, run: () => Response | Promise<Response>): Promise<Response> {
  const response = await run();
  try {
    if (req.cookies.get(ANON_COOKIE)?.value) return response;
    if (!(response instanceof NextResponse)) return response;
    response.cookies.set(ANON_COOKIE, newAnonId(), {
      httpOnly: true,
      sameSite: "lax",
      secure: req.nextUrl.protocol === "https:",
      path: "/",
      maxAge: 60 * 60 * 24 * 180,
    });
  } catch {
    /* Sin cookie de atribución la app funciona igual. */
  }
  return response;
}

export default function proxy(req: NextRequest, event: NextFetchEvent) {
  if (isEventsHost(req.headers.get("host"))) {
    const pathname = req.nextUrl.pathname;

    // El subdominio de afiliación es un producto aislado y no inicializa Clerk.
    // Sólo expone su página de eventos y los recursos técnicos indispensables.
    if (pathname.startsWith("/api/ticketmaster") || pathname.startsWith("/eventos")) {
      return NextResponse.next();
    }

    const eventsUrl = req.nextUrl.clone();
    eventsUrl.pathname = "/eventos";
    return NextResponse.redirect(eventsUrl);
  }

  return withAnonId(req, () => allLivingMiddleware(req, event) as Response | Promise<Response>);
}

export const config = {
  matcher: ["/((?!_next|.*\\..*).*)", "/(api|trpc)(.*)"],
};
