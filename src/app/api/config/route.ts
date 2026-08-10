import { NextResponse } from "next/server";
import { configuredProviders } from "@/lib/providers";
import { MODELS } from "@/lib/models";

export const dynamic = "force-dynamic";

/**
 * Tells the browser which providers actually have keys, so the UI can disable
 * unusable combinations instead of failing at submit time. Key values are never
 * sent -- only whether one is present.
 */
export async function GET() {
  const configured = configuredProviders();
  return NextResponse.json({
    configured,
    models: MODELS.map((m) => ({
      id: m.id,
      name: m.name,
      family: m.family,
      tier: m.tier,
      status: m.status,
      blurb: m.blurb,
      modes: m.modes,
      maxReferenceImages: m.maxReferenceImages,
      maxReferenceVideos: m.maxReferenceVideos,
      maxReferenceAudio: m.maxReferenceAudio,
      supportsEndFrame: m.supportsEndFrame,
      supportsAudio: m.supportsAudio,
      params: m.params,
      providers: Object.keys(m.providerIds),
      docs: m.docs,
    })),
  });
}

const DESKTOP_ENV: Record<string, { key: string; baseUrl?: string }> = {
  modelark: { key: "ARK_API_KEY", baseUrl: "ARK_BASE_URL" },
  fal: { key: "FAL_KEY" },
  replicate: { key: "REPLICATE_API_TOKEN" },
  openai: { key: "OPENAI_API_KEY" },
  google: { key: "GOOGLE_API_KEY" },
  runway: { key: "RUNWAYML_API_SECRET" },
  luma: { key: "LUMAAI_API_KEY" },
  stability: { key: "STABILITY_API_KEY" },
  bfl: { key: "BFL_API_KEY" },
  huggingface: { key: "HF_TOKEN" },
};

/** Applies a credential to the local server process after the desktop vault saves it. */
export async function PATCH(request: Request) {
  if (process.env.SEEDANCE_DESKTOP !== "1") {
    return NextResponse.json({ error: "Credential editing is available in the desktop app." }, { status: 403 });
  }
  const body = (await request.json()) as { id?: string; apiKey?: string; baseUrl?: string };
  const env = body.id ? DESKTOP_ENV[body.id] : undefined;
  if (!env || !body.apiKey?.trim()) {
    return NextResponse.json({ error: "Invalid provider credential." }, { status: 400 });
  }
  process.env[env.key] = body.apiKey.trim();
  if (env.baseUrl && body.baseUrl?.trim()) process.env[env.baseUrl] = body.baseUrl.trim();
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  if (process.env.SEEDANCE_DESKTOP !== "1") {
    return NextResponse.json({ error: "Credential editing is available in the desktop app." }, { status: 403 });
  }
  const body = (await request.json()) as { id?: string };
  const env = body.id ? DESKTOP_ENV[body.id] : undefined;
  if (!env) return NextResponse.json({ error: "Unknown provider." }, { status: 400 });
  delete process.env[env.key];
  if (env.baseUrl) delete process.env[env.baseUrl];
  return NextResponse.json({ ok: true });
}
