import fs from "node:fs";
import { getAssetFile } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Serves a stored reference file so history entries can show their inputs. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const asset = getAssetFile(id);
  if (!asset || !fs.existsSync(asset.file)) {
    return new Response("Not found", { status: 404 });
  }
  const data = fs.readFileSync(asset.file);
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": asset.mime,
      "Content-Length": String(data.length),
      "Cache-Control": "private, max-age=3600",
    },
  });
}
