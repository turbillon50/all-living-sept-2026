import { test, expect, type Page } from "@playwright/test";

/**
 * Humo sin sesión: un visitante debe poder explorar hospedaje, buscar vuelos y abrir
 * tarjetas sin que nada le pida registrarse. Si alguna de estas pantallas manda a
 * /sign-in, la promesa del producto está rota.
 *
 * Contra un preview protegido, exporta E2E_BYPASS con el secreto de Protection Bypass.
 */
const BYPASS = process.env.E2E_BYPASS;

async function visit(page: Page, path: string) {
  if (BYPASS) await page.setExtraHTTPHeaders({ "x-vercel-protection-bypass": BYPASS });
  const response = await page.goto(path, { waitUntil: "domcontentloaded" });
  expect(response?.status(), `${path} debe responder 2xx`).toBeLessThan(400);
  expect(page.url(), `${path} no debe exigir sesión`).not.toContain("/sign-in");
}

test.describe("Recorrido público sin cuenta", () => {
  test("explore abre, busca hoteles y nunca pide sesión", async ({ page }) => {
    await visit(page, "/explore");
    await expect(page.getByRole("heading", { name: /Tu próxima historia empieza aquí/i })).toBeVisible();

    // El buscador acepta cualquier ciudad escrita a mano.
    const destino = page.locator('input[name="destination"]');
    await expect(destino).toBeVisible();
    await destino.fill("Cancún");

    const today = new Date();
    const iso = (days: number) => new Date(today.getTime() + days * 86_400_000).toISOString().slice(0, 10);
    await page.locator('input[name="checkIn"]').fill(iso(50));
    await page.locator('input[name="checkOut"]').fill(iso(53));
    await page.getByRole("button", { name: /Buscar hoteles/i }).click();

    await page.waitForURL(/checkIn=/, { timeout: 45_000 });
    expect(page.url()).not.toContain("/sign-in");

    // O hay hoteles reales, o hay un estado vacío honesto: nunca una pantalla muerta.
    const hoteles = page.getByRole("heading", { name: /hoteles? en /i });
    const vacio = page.getByRole("heading", { name: /Sin hoteles directos/i });
    await expect(hoteles.or(vacio)).toBeVisible({ timeout: 45_000 });
  });

  test("vuelos sigue buscando ofertas reales", async ({ page }) => {
    await visit(page, "/flights");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(page.url()).not.toContain("/sign-in");
  });

  test("tarjetas abre y dice la verdad del catálogo", async ({ page }) => {
    await visit(page, "/tarjetas");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // Con catálogo: productos. Sin catálogo: el motivo, no un "cargando" eterno.
    const vivo = page.getByText(/en el catálogo para/i);
    const honesto = page.getByRole("heading", { name: /catálogo de tarjetas está desconectado|No pudimos cargar el catálogo/i });
    await expect(vivo.or(honesto)).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(/próximamente/i)).toHaveCount(0);
  });

  test("las cuatro pestañas de viaje llevan a pantallas públicas", async ({ page }) => {
    for (const path of ["/explore", "/flights", "/tarjetas", "/services"]) {
      await visit(page, path);
      await expect(page.locator("nav.travel-products")).toBeVisible();
    }
  });

  test("una ruta inventada da el 404 propio, no un error de Next", async ({ page }) => {
    if (BYPASS) await page.setExtraHTTPHeaders({ "x-vercel-protection-bypass": BYPASS });
    const response = await page.goto("/no-existe-esta-ruta-12345", { waitUntil: "domcontentloaded" });
    expect(response?.status()).toBe(404);
    await expect(page.getByText(/Este lugar no existe|no encontramos/i).first()).toBeVisible();
  });
});
