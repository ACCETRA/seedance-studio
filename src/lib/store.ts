import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { ensureDirs, getDb, OUTPUT_DIR } from "./db";
import type { GenMode, ProviderId } from "./models";
import type { RefAsset, TaskState } from "./providers/types";

export interface JobRow {
  id: string;
  created_at: number;
  updated_at: number;
  state: TaskState;
  provider: ProviderId;
  model_id: string;
  model_name: string;
  mode: GenMode;
  prompt: string;
  negative_prompt: string | null;
  params_json: string;
  refs_json: string;
  task_id: string | null;
  status_url: string | null;
  result_url: string | null;
  remote_video_url: string | null;
  local_file: string | null;
  seed: number | null;
  error: string | null;
  raw_json: string | null;
}

/** Shape sent to the browser. Never includes data URIs -- they are huge. */
export interface JobDTO {
  id: string;
  createdAt: number;
  updatedAt: number;
  state: TaskState;
  provider: ProviderId;
  modelId: string;
  modelName: string;
  mode: GenMode;
  prompt: string;
  negativePrompt: string | null;
  params: Record<string, unknown>;
  refs: { id: string; kind: string; role: string | null; name: string }[];
  videoUrl: string | null;
  remoteVideoUrl: string | null;
  seed: number | null;
  error: string | null;
}

export function createJob(input: {
  provider: ProviderId;
  modelId: string;
  modelName: string;
  mode: GenMode;
  prompt: string;
  negativePrompt?: string;
  params: Record<string, unknown>;
  refs: RefAsset[];
}): string {
  ensureDirs();
  const id = randomUUID();
  const now = Date.now();
  const db = getDb();

  // Write reference bytes to disk first so history stays reproducible after the
  // provider's own URLs expire. No DB work here: assets.job_id has a foreign key
  // onto jobs(id), so the job row has to exist before any asset row.
  const stored: {
    id: string;
    kind: string;
    role: string | null;
    name: string;
    mime: string;
    file: string;
  }[] = [];
  const jobDir = path.join(OUTPUT_DIR, id, "refs");
  if (input.refs.length) fs.mkdirSync(jobDir, { recursive: true });

  for (const ref of input.refs) {
    const m = /^data:([^;]+);base64,(.*)$/s.exec(ref.dataUri);
    if (!m) continue;
    const [, mime, b64] = m;
    const assetId = randomUUID();
    const ext = extFor(mime) || path.extname(ref.name) || ".bin";
    const file = path.join(jobDir, `${assetId}${ext}`);
    fs.writeFileSync(file, Buffer.from(b64, "base64"));
    stored.push({ id: assetId, kind: ref.kind, role: ref.role ?? null, name: ref.name, mime, file });
  }

  db.exec("BEGIN");
  try {
    db.prepare(
      `INSERT INTO jobs (id, created_at, updated_at, state, provider, model_id, model_name,
                         mode, prompt, negative_prompt, params_json, refs_json)
       VALUES (?, ?, ?, 'queued', ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      now,
      now,
      input.provider,
      input.modelId,
      input.modelName,
      input.mode,
      input.prompt,
      input.negativePrompt ?? null,
      JSON.stringify(input.params),
      JSON.stringify(
        stored.map((s) => ({ id: s.id, kind: s.kind, role: s.role, name: s.name })),
      ),
    );

    const insertAsset = db.prepare(
      `INSERT INTO assets (id, job_id, kind, role, name, mime, file)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const s of stored) {
      insertAsset.run(s.id, id, s.kind, s.role, s.name, s.mime, s.file);
    }
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }

  return id;
}

function extFor(mime: string): string | null {
  const map: Record<string, string> = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "video/mp4": ".mp4",
    "video/quicktime": ".mov",
    "audio/mpeg": ".mp3",
    "audio/wav": ".wav",
    "audio/x-wav": ".wav",
  };
  return map[mime] ?? null;
}

export function attachTask(
  jobId: string,
  h: { taskId: string; statusUrl?: string; resultUrl?: string },
): void {
  getDb().prepare(
    `UPDATE jobs SET task_id = ?, status_url = ?, result_url = ?, state = 'queued', updated_at = ?
     WHERE id = ?`,
  ).run(h.taskId, h.statusUrl ?? null, h.resultUrl ?? null, Date.now(), jobId);
}

export function updateJob(
  jobId: string,
  patch: Partial<{
    state: TaskState;
    remote_video_url: string | null;
    local_file: string | null;
    seed: number | null;
    error: string | null;
    raw_json: string | null;
  }>,
): void {
  const keys = Object.keys(patch);
  if (!keys.length) return;
  const sets = keys.map((k) => `${k} = ?`).join(", ");
  const values = keys.map((k) => (patch as Record<string, unknown>)[k] ?? null);
  getDb().prepare(`UPDATE jobs SET ${sets}, updated_at = ? WHERE id = ?`).run(
    ...(values as (string | number | null)[]),
    Date.now(),
    jobId,
  );
}

export function getJob(id: string): JobRow | null {
  return (getDb().prepare(`SELECT * FROM jobs WHERE id = ?`).get(id) as JobRow | undefined) ?? null;
}

export function listJobs(limit = 60): JobRow[] {
  return getDb()
    .prepare(`SELECT * FROM jobs ORDER BY created_at DESC LIMIT ?`)
    .all(limit) as unknown as JobRow[];
}

export function deleteJob(id: string): void {
  const job = getJob(id);
  getDb().prepare(`DELETE FROM jobs WHERE id = ?`).run(id);
  if (job) {
    const dir = path.join(OUTPUT_DIR, id);
    if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  }
}

export function getAssetFile(assetId: string): { file: string; mime: string } | null {
  const row = getDb().prepare(`SELECT file, mime FROM assets WHERE id = ?`).get(assetId) as
    | { file: string; mime: string }
    | undefined;
  return row ?? null;
}

export function toDTO(row: JobRow): JobDTO {
  return {
    id: row.id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    state: row.state,
    provider: row.provider,
    modelId: row.model_id,
    modelName: row.model_name,
    mode: row.mode,
    prompt: row.prompt,
    negativePrompt: row.negative_prompt,
    params: safeParse(row.params_json, {}),
    refs: safeParse(row.refs_json, []),
    videoUrl: row.local_file ? `/api/media/${row.id}` : null,
    remoteVideoUrl: row.remote_video_url,
    seed: row.seed,
    error: row.error,
  };
}

function safeParse<T>(s: string | null, fallback: T): T {
  if (!s) return fallback;
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
}

/**
 * Streams the finished video to output/<jobId>/video.mp4 so results survive the
 * provider's short-lived CDN URLs (typically ~24h).
 */
export async function downloadVideo(jobId: string, url: string): Promise<string> {
  const dir = path.join(OUTPUT_DIR, jobId);
  fs.mkdirSync(dir, { recursive: true });
  const dest = path.join(dir, "video.mp4");

  const res = await fetch(url);
  if (!res.ok || !res.body) {
    throw new Error(`Could not download video (HTTP ${res.status}).`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(dest, buf);
  return dest;
}
