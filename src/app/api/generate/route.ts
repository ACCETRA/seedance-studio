import { NextResponse } from "next/server";
import { getModel, type GenMode, type ProviderId } from "@/lib/models";
import { getProvider } from "@/lib/providers";
import { ProviderError, type RefAsset } from "@/lib/providers/types";
import { attachTask, createJob, getJob, toDTO, updateJob } from "@/lib/store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface Body {
  modelId?: string;
  provider?: ProviderId;
  mode?: GenMode;
  prompt?: string;
  negativePrompt?: string;
  params?: Record<string, string | number | boolean>;
  refs?: RefAsset[];
}

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return bad("Request body was not valid JSON.");
  }

  const { modelId, provider, mode, prompt, negativePrompt } = body;
  const params = body.params ?? {};
  const refs = body.refs ?? [];

  if (!modelId) return bad("Pick a model.");
  if (!provider) return bad("Pick a provider.");
  if (!mode) return bad("Pick a generation mode.");
  if (!prompt?.trim()) return bad("Write a prompt describing the shot.");

  const model = getModel(modelId);
  if (!model) return bad(`Unknown model "${modelId}".`);
  if (!model.modes.includes(mode)) {
    return bad(`${model.name} does not support ${mode}.`);
  }
  if (!model.providerIds[provider]) {
    return bad(`${model.name} is not available on ${provider}.`);
  }

  // Validate reference counts against the model's declared capability rather
  // than letting the provider reject it after we have already spent a slot.
  const images = refs.filter((r) => r.kind === "image");
  const videos = refs.filter((r) => r.kind === "video");
  const audio = refs.filter((r) => r.kind === "audio");

  if (mode === "image-to-video" && images.length === 0) {
    return bad("Image-to-video needs at least one image. Upload a starting frame.");
  }
  if (mode === "reference-to-video" && refs.length === 0) {
    return bad("Reference-to-video needs at least one reference file.");
  }
  if (mode === "text-to-video" && refs.length > 0) {
    return bad("Text-to-video takes no reference files. Switch mode or remove them.");
  }
  if (images.length > model.maxReferenceImages) {
    return bad(`${model.name} accepts at most ${model.maxReferenceImages} reference images.`);
  }
  if (videos.length > model.maxReferenceVideos) {
    return bad(
      model.maxReferenceVideos === 0
        ? `${model.name} does not accept reference videos.`
        : `${model.name} accepts at most ${model.maxReferenceVideos} reference videos.`,
    );
  }
  if (audio.length > model.maxReferenceAudio) {
    return bad(
      model.maxReferenceAudio === 0
        ? `${model.name} does not accept reference audio.`
        : `${model.name} accepts at most ${model.maxReferenceAudio} reference audio files.`,
    );
  }
  for (const r of refs) {
    if (!/^data:[^;]+;base64,/.test(r.dataUri)) {
      return bad(`Reference "${r.name}" was not encoded correctly. Re-upload it.`);
    }
  }

  const adapter = getProvider(provider);
  const key = adapter.apiKey();
  if (!key) {
    const envVar =
      provider === "modelark" ? "ARK_API_KEY" : provider === "fal" ? "FAL_KEY" : "REPLICATE_API_TOKEN";
    return bad(
      `No API key for ${provider}. Add ${envVar} to .env.local and restart the dev server.`,
      428,
    );
  }

  let jobId: string;
  try {
    jobId = createJob({
      provider,
      modelId: model.id,
      modelName: model.name,
      mode,
      prompt: prompt.trim(),
      negativePrompt: negativePrompt?.trim() || undefined,
      params,
      refs,
    });
  } catch (e) {
    // Disk full, permission denied, DB constraint -- surface it as JSON so the
    // UI can show something actionable instead of an opaque 500.
    return NextResponse.json(
      { error: `Could not save the job: ${e instanceof Error ? e.message : String(e)}` },
      { status: 500 },
    );
  }

  try {
    const handle = await adapter.submit(
      { model, mode, prompt: prompt.trim(), negativePrompt, refs, params },
      key,
    );
    attachTask(jobId, handle);
  } catch (e) {
    const msg =
      e instanceof ProviderError
        ? [e.message, e.hint].filter(Boolean).join(" -- ")
        : e instanceof Error
          ? e.message
          : String(e);
    updateJob(jobId, { state: "failed", error: msg });
    const row = getJob(jobId);
    return NextResponse.json({ job: row ? toDTO(row) : null, error: msg }, { status: 502 });
  }

  const row = getJob(jobId);
  return NextResponse.json({ job: row ? toDTO(row) : null });
}
