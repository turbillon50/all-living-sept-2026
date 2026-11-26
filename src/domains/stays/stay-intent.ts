"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { emit } from "@/core/events";
import { hasDb } from "@/core/env";
import { getSessionUser } from "@/domains/identity/current-user";

const schema = z.object({
  stayId: z.string().trim().min(3).max(60),
  name: z.string().trim().min(1).max(200),
  checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  guests: z.coerce.number().int().min(1).max(9),
  rateId: z.string().trim().max(80).optional(),
  totalAmount: z.coerce.number().positive().optional(),
  currency: z.string().regex(/^[A-Z]{3}$/).optional(),
});

/**
 * Guarda la intención de reserva de un hotel externo. NO reserva ni cobra: la reserva
 * y el pago son una fase siguiente. Sin sesión manda a /sign-in y regresa aquí.
 */
export async function saveStayIntent(formData: FormData) {
  const back = String(formData.get("returnTo") ?? "/explore");
  const mark = (value: string) => `${back}${back.includes("?") ? "&" : "?"}intento=${value}`;

  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(mark("invalido"));

  const user = await getSessionUser();
  if (!user) redirect(`/sign-in?redirect_url=${encodeURIComponent(back)}`);

  if (hasDb()) {
    await emit("stay.intent_created", "external_stays", null, {
      userId: user.id,
      provider: "duffel_stays",
      ...parsed.data,
    });
  }
  redirect(mark("guardado"));
}
