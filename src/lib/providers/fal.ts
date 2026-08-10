import {
  type GenerateRequest,
  type PollResult,
  type Provider,
  type SubmitResult,
  raiseHttp,
  ProviderError,
} from "./types";

/**
 * fal.ai queue API.
 *
 *   POST https://queue.fal.run/{endpoint}          -> { request_id, status_url, response_url }
 *   GET  {status_url}                              -> { status: IN_QUEUE|IN_PROGRESS|COMPLETED }
 *   GET  {response_url}                            -> { video: { url }, seed }
 *
 * fal accepts base64 data URIs anywhere it accepts a file URL, which is what
 * lets this app work without hosting uploads anywhere public.
 */

function endpointFor(req: GenerateRequest): string {
  const ref = req.model.providerIds.fal;
  if (!ref) throw new ProviderError(`${req.model.name} is not available on fal.ai.`);
  const suffix = ref.modeSuffix?.[req.mode];
  if (!suffix) {
    throw new ProviderError(
      `${req.model.name} on fal.ai does not support ${req.mode}. Pick another mode or provider.`,
    );
  }
  return `${ref.base}${suffix}`;
}

function buildInput(req: GenerateRequest): Record<string, unknown> {
  const p = req.params;
  const input: Record<string, unknown> = { prompt: req.prompt.trim() };

  if (p.resolution) input.resolution = p.resolution;
  if (p.duration) input.duration = String(p.duration);
  if (p.aspect_ratio) input.aspect_ratio = p.aspect_ratio;
  if (req.model.supportsAudio) input.generate_audio = p.generate_audio !== false;
  if (typeof p.seed === "number" && p.seed >= 0) input.seed = p.seed;
  if (p.camera_fixed === true) input.camera_fixed = true;
  if (req.negativePrompt?.trim()) input.negative_prompt = req.negativePrompt.trim();

  const images = req.refs.filter((r) => r.kind === "image");
  const videos = req.refs.filter((r) => r.kind === "video");
  const audio = req.refs.filter((r) => r.kind === "audio");

  if (req.mode === "image-to-video") {
    const first = images.find((i) => i.role === "first_frame") ?? images[0];
    const last = images.find((i) => i.role === "last_frame");
    if (!first) {
      throw new ProviderError("Image-to-video needs a starting frame image.");
    }
    input.image_url = first.dataUri;
    if (last) input.end_image_url = last.dataUri;
  } else if (req.mode === "reference-to-video") {
    if (images.length) input.image_urls = images.map((i) => i.dataUri);
    if (videos.length) input.video_urls = videos.map((v) => v.dataUri);
    if (audio.length) input.audio_urls = audio.map((a) => a.dataUri);
  }

  return input;
}

export const fal: Provider = {
  id: "fal",

  apiKey() {
    return process.env.FAL_KEY?.trim() || null;
  },

  async submit(req, key): Promise<SubmitResult> {
    const endpoint = endpointFor(req);
    const res = await fetch(`https://queue.fal.run/${endpoint}`, {
      method: "POST",
      headers: {
        Authorization: `Key ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(buildInput(req)),
    });

    if (!res.ok) await raiseHttp(res, "fal.ai");

    const json = (await res.json()) as {
      request_id?: string;
      status_url?: string;
      response_url?: string;
    };
    if (!json.request_id) {
      throw new ProviderError("fal.ai accepted the request but returned no request_id.");
    }
    return {
      taskId: json.request_id,
      statusUrl: json.status_url ?? `https://queue.fal.run/${endpoint}/requests/${json.request_id}/status`,
      resultUrl: json.response_url ?? `https://queue.fal.run/${endpoint}/requests/${json.request_id}`,
    };
  },

  async poll(handle, key): Promise<PollResult> {
    if (!handle.statusUrl) {
      throw new ProviderError("Missing fal.ai status URL for this job.");
    }
    const res = await fetch(handle.statusUrl, {
      headers: { Authorization: `Key ${key}` },
      cache: "no-store",
    });
    if (!res.ok) await raiseHttp(res, "fal.ai");

    const status = (await res.json()) as { status?: string; error?: unknown };

    if (status.status === "COMPLETED") {
      const rr = await fetch(handle.resultUrl!, {
        headers: { Authorization: `Key ${key}` },
        cache: "no-store",
      });
      if (!rr.ok) await raiseHttp(rr, "fal.ai");
      const out = (await rr.json()) as { video?: { url?: string }; seed?: number };
      if (!out.video?.url) {
        return { state: "failed", error: "fal.ai completed but returned no video URL.", raw: out };
      }
      return { state: "succeeded", videoUrl: out.video.url, seed: out.seed, raw: out };
    }

    if (status.status === "IN_PROGRESS") return { state: "running", raw: status };
    if (status.status === "IN_QUEUE") return { state: "queued", raw: status };

    return {
      state: "failed",
      error:
        typeof status.error === "string"
          ? status.error
          : `fal.ai reported status ${status.status ?? "unknown"}.`,
      raw: status,
    };
  },
};
