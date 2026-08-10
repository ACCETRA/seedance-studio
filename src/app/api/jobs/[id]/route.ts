import { NextResponse } from "next/server";
import { advanceJob } from "@/lib/runner";
import { deleteJob, getJob, toDTO } from "@/lib/store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Polling endpoint. Each GET also advances the job by one provider poll. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const row = await advanceJob(id);
  if (!row) return NextResponse.json({ error: "Job not found." }, { status: 404 });
  return NextResponse.json({ job: toDTO(row) });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!getJob(id)) return NextResponse.json({ error: "Job not found." }, { status: 404 });
  deleteJob(id);
  return NextResponse.json({ ok: true });
}
