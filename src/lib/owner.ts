import "server-only";
import { redirect } from "next/navigation";
import { getStaffContext } from "./access";

/** For owner-only dashboard pages: returns the owner's shop or redirects. */
export async function requireOwnerPage() {
  const ctx = await getStaffContext();
  if (!ctx.phone) redirect("/login?next=/dashboard");
  if (!ctx.shop || !ctx.isOwner) redirect("/dashboard");
  return ctx.shop;
}
