import { readLocalPhoto } from "@/lib/storage";

/** Serves work photos from `.uploads/` when Supabase Storage isn't configured (local development). */
export async function GET(_req: Request, ctx: RouteContext<"/media/[...path]">) {
  const file = (await ctx.params).path.join("/");
  const bytes = await readLocalPhoto(file);
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
