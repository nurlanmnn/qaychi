"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq, gt, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { currentPhone } from "@/lib/session";

export async function cancelMyAppointmentAction(fd: FormData) {
  const phone = await currentPhone();
  if (!phone) redirect("/login?next=/me");
  await db
    .update(schema.appointments)
    .set({ status: "cancelled" })
    .where(
      and(
        eq(schema.appointments.id, Number(fd.get("id"))),
        eq(schema.appointments.customerPhone, phone),
        inArray(schema.appointments.status, ["booked", "pending_payment"]),
        gt(schema.appointments.startsAt, new Date()),
      ),
    );
  revalidatePath("/me");
  redirect("/me");
}
