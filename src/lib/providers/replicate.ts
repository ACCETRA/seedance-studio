import {
  type GenerateRequest,
  type PollResult,
  type Provider,
  type SubmitResult,
  raiseHttp,
  ProviderError,
} from "./types";

/**
 * Replicate.
 *
 *   POST https://api.replicate.com/v1/models/{owner}/{name}/predictions
 *        -> { id, urls: { get } }
 *   GET  {urls.get} -> { status: starting|processing|succeeded|failed|canceled, output }
 *
 * Replicate exposes fewer Seedance variants than the other two and has no
 * dedicated reference-to-video endpoint, so multi-reference jobs are rejected
 * up front rather than silently degraded.
 */

const API = "https://api.replicate.com/v1";

function buildInput(req: GenerateRequest): Record<string, unknown> {
  const p = req.params;
  const input: Record<string, unknown> = { prompt: req.prompt.trim() };

  if (p.resolution) input.resolution = p.resolution;
  if (p.duration && p.duration !== "auto") input.duration = Number(p.duration);
  if (p.aspect_ratio && p.aspect_ratio !== "auto") input.aspect_ratio = p.aspect_ratio;
  if (typeof p.seed === "number" && p.seed >= 0) input.seed = p.seed;
  if (p.camera_fixed === true) input.camera_fixed = true;
  if (req.model.supportsAudio) input.generate_audio = p.generate_audio !== false;
  if (req.negativePrompt?.trim()) input.negative_prompt = req.negativePrompt.trim();

  const images = req.refs.filter((r) => r.kind === "image");
  if (req.mode === "image-to-video") {
    const first = images.find((i) => i.role === "first_frame") ?? images[0];
    const last = images.find((i) => i.role === "last_frame");
    if (!first) throw new ProviderError("Image-to-video needs a starting frame image.");
    input.image = first.dataUri;
    if (last) input.last_frame_image = last.dataUri;
  }

  return input;
}

export const replicate: Provider = {
  id: "replicate",

  apiKey() {
    return process.env.REPLICATE_API_TOKEN?.trim() || null;
  },

  async submit(req, key): Promise<SubmitResult> {
    const ref = req.model.providerIds.replicate;
    if (!ref) throw new ProviderError(`${req.model.name} is not available on Replicate.`);
    if (req.mode === "reference-to-video") {
      throw new ProviderError(
        "Replicate has no reference-to-video endpoint for Seedance. Switch to fal.ai or ModelArk for multi-reference generation.",
      );
    }

    const res = await fetch(`${API}/models/${ref.base}/predictions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Prefer: "respond-async",
      },
      body: JSON.stringify({ input: buildInput(req) }),
    });

    if (!res.ok) await raiseHttp(res, "Replicate");

    const json = (await res.json()) as { id?: string; urls?: { get?: string } };
    if (!json.id) {
      throw new ProviderError("Replicate accepted the request but returned no prediction id.");
    }
    return {
      taskId: json.id,
      statusUrl: json.urls?.get ?? `${API}/predictions/${json.id}`,
    };
  },

  async poll(handle, key): Promise<PollResult> {
    const res = await fetch(handle.statusUrl ?? `${API}/predictions/${handle.taskId}`, {
      headers: { Authorization: `Bearer ${key}` },
      cache: "no-store",
    });
    if (!res.ok) await raiseHttp(res, "Replicate");

    const json = (await res.json()) as {
      status?: string;
      output?: unknown;
      error?: string;
    };

    if (json.status === "succeeded") {
      // Replicate returns either a bare URL string or an array of them.
      const out = json.output;
      const url = Array.isArray(out) ? String(out[out.length - 1]) : typeof out === "string" ? out : undefined;
      if (!url) {
        return { state: "failed", error: "Replicate succeeded but returned no output URL.", raw: json };
      }
      return { state: "succeeded", videoUrl: url, raw: json };
    }
    if (json.status === "failed" || json.status === "canceled") {
      return { state: "failed", error: json.error ?? `Replicate prediction ${json.status}.`, raw: json };
    }
    return { state: json.status === "processing" ? "running" : "queued", raw: json };
  },
};
