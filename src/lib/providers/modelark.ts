import {
  type GenerateRequest,
  type PollResult,
  type Provider,
  type SubmitResult,
  raiseHttp,
  ProviderError,
} from "./types";

/**
 * BytePlus ModelArk (official ByteDance API).
 *
 *   POST {base}/contents/generations/tasks   -> { id }
 *   GET  {base}/contents/generations/tasks/{id} -> { status, content: { video_url } }
 *
 * Generation options travel two ways on this API depending on model version:
 * as top-level JSON fields, and as `--flag value` suffixes appended to the text
 * prompt. The older Seedance 1.x models only understand the text-flag form, so
 * we send both -- ModelArk ignores fields it does not recognise.
 */

const ROLE_MAP: Record<string, string> = {
  first_frame: "first_frame",
  last_frame: "last_frame",
  reference_image: "reference_image",
};

function baseUrl(): string {
  return (
    process.env.ARK_BASE_URL?.replace(/\/+$/, "") ??
    "https://ark.ap-southeast.bytepluses.com/api/v3"
  );
}

function buildTextFlags(req: GenerateRequest): string {
  const p = req.params;
  const flags: string[] = [];
  if (p.resolution) flags.push(`--resolution ${p.resolution}`);
  if (p.aspect_ratio && p.aspect_ratio !== "auto") flags.push(`--ratio ${p.aspect_ratio}`);
  if (p.duration && p.duration !== "auto") flags.push(`--duration ${p.duration}`);
  if (typeof p.seed === "number" && p.seed >= 0) flags.push(`--seed ${p.seed}`);
  if (p.camera_fixed === true) flags.push("--camerafixed true");
  flags.push(`--watermark ${p.watermark === true}`);
  return flags.join(" ");
}

export const modelark: Provider = {
  id: "modelark",

  apiKey() {
    return process.env.ARK_API_KEY?.trim() || null;
  },

  async submit(req, key): Promise<SubmitResult> {
    const ref = req.model.providerIds.modelark;
    if (!ref) {
      throw new ProviderError(`${req.model.name} is not available on ModelArk.`);
    }

    const content: Record<string, unknown>[] = [];

    let text = req.prompt.trim();
    if (req.negativePrompt?.trim()) {
      // ModelArk has no dedicated negative field; the documented convention is
      // an inline flag.
      text += ` --negative_prompt ${req.negativePrompt.trim()}`;
    }
    const flags = buildTextFlags(req);
    content.push({ type: "text", text: flags ? `${text} ${flags}` : text });

    for (const asset of req.refs) {
      if (asset.kind !== "image") {
        // ModelArk's public video-generation API takes image references only.
        continue;
      }
      content.push({
        type: "image_url",
        image_url: { url: asset.dataUri },
        role: ROLE_MAP[asset.role ?? "reference_image"] ?? "reference_image",
      });
    }

    const body: Record<string, unknown> = {
      model: ref.base,
      content,
      resolution: req.params.resolution,
      watermark: req.params.watermark === true,
    };
    if (req.params.aspect_ratio && req.params.aspect_ratio !== "auto") {
      body.ratio = req.params.aspect_ratio;
    }
    if (req.params.duration && req.params.duration !== "auto") {
      body.duration = Number(req.params.duration);
    }
    if (req.model.supportsAudio) {
      body.generate_audio = req.params.generate_audio !== false;
    }
    if (typeof req.params.seed === "number" && req.params.seed >= 0) {
      body.seed = req.params.seed;
    }
    if (req.params.camera_fixed === true) body.camerafixed = true;

    const res = await fetch(`${baseUrl()}/contents/generations/tasks`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) await raiseHttp(res, "ModelArk");

    const json = (await res.json()) as { id?: string };
    if (!json.id) {
      throw new ProviderError("ModelArk accepted the request but returned no task id.");
    }
    return { taskId: json.id };
  },

  async poll(handle, key): Promise<PollResult> {
    const res = await fetch(`${baseUrl()}/contents/generations/tasks/${handle.taskId}`, {
      headers: { Authorization: `Bearer ${key}` },
      cache: "no-store",
    });
    if (!res.ok) await raiseHttp(res, "ModelArk");

    const json = (await res.json()) as {
      status?: string;
      content?: { video_url?: string };
      error?: { message?: string };
      seed?: number;
    };

    const status = json.status ?? "queued";
    if (status === "succeeded") {
      return {
        state: "succeeded",
        videoUrl: json.content?.video_url,
        seed: json.seed,
        raw: json,
      };
    }
    if (status === "failed" || status === "expired" || status === "cancelled") {
      return {
        state: "failed",
        error: json.error?.message ?? `ModelArk task ${status}.`,
        raw: json,
      };
    }
    return { state: status === "running" ? "running" : "queued", raw: json };
  },
};
