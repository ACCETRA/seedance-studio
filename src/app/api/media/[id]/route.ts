import fs from "node:fs";
import { getJob } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * Serves a locally saved video with Range support so the browser can scrub
 * without downloading the whole file first.
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const job = getJob(id);
  if (!job?.local_file || !fs.existsSync(job.local_file)) {
    return new Response("Not found", { status: 404 });
  }

  const stat = fs.statSync(job.local_file);
  const range = req.headers.get("range");

  if (range) {
    const m = /bytes=(\d*)-(\d*)/.exec(range);
    if (m) {
      const start = m[1] ? Number(m[1]) : 0;
      const end = m[2] ? Number(m[2]) : stat.size - 1;
      if (start >= stat.size || end >= stat.size || start > end) {
        return new Response("Range not satisfiable", {
          status: 416,
          headers: { "Content-Range": `bytes */${stat.size}` },
        });
      }
      const buf = Buffer.alloc(end - start + 1);
      const fd = fs.openSync(job.local_file, "r");
      try {
        fs.readSync(fd, buf, 0, buf.length, start);
      } finally {
        fs.closeSync(fd);
      }
      return new Response(new Uint8Array(buf), {
        status: 206,
        headers: {
          "Content-Type": "video/mp4",
          "Content-Length": String(buf.length),
          "Content-Range": `bytes ${start}-${end}/${stat.size}`,
          "Accept-Ranges": "bytes",
        },
      });
    }
  }

  const data = fs.readFileSync(job.local_file);
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": "video/mp4",
      "Content-Length": String(stat.size),
      "Accept-Ranges": "bytes",
      "Content-Disposition": `inline; filename="seedance-${id.slice(0, 8)}.mp4"`,
    },
  });
}
