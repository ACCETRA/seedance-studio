/**
 * Model catalog.
 *
 * Every model declares which providers can serve it and what it accepts. The UI
 * is generated from this file: adding a model here makes it appear in the app
 * with the right controls, no component changes needed.
 *
 * Availability notes (as of 2026-08-06):
 *  - Seedance 2.5 launched 2026-07-31 in Dreamina; the developer API is rolling
 *    out from ~2026-08-07. Entries are marked `preview` and are shown but
 *    flagged until your key returns a non-404. Nothing breaks if it isn't live
 *    yet -- you get a clear "model not enabled for this key" error.
 *  - Seedance 2.0 is generally available and is the default.
 */

export type GenMode = "text-to-video" | "image-to-video" | "reference-to-video";

export type ProviderId = "modelark" | "fal" | "replicate";

export interface ParamSpec {
  /** Canonical parameter name used across the app. */
  key: string;
  label: string;
  type: "enum" | "number" | "boolean" | "text";
  options?: string[];
  min?: number;
  max?: number;
  default: string | number | boolean;
  help?: string;
}

export interface ModelDef {
  id: string;
  name: string;
  family: "seedance-2.5" | "seedance-2.0" | "seedance-1.0";
  tier: string;
  status: "ga" | "preview";
  blurb: string;
  modes: GenMode[];
  /** Max reference images accepted in reference-to-video mode. */
  maxReferenceImages: number;
  maxReferenceVideos: number;
  maxReferenceAudio: number;
  /** Whether a distinct end/last frame image is supported in image-to-video. */
  supportsEndFrame: boolean;
  supportsAudio: boolean;
  params: ParamSpec[];
  /** Provider-specific identifiers. A model is selectable only on listed providers. */
  providerIds: Partial<Record<ProviderId, ProviderModelRef>>;
  docs: ModelDocs;
}

export interface ProviderModelRef {
  /**
   * For ModelArk this is the `model` field. For fal/Replicate the base endpoint
   * path; `modeSuffix` maps a GenMode onto the provider's per-mode endpoint.
   */
  base: string;
  modeSuffix?: Partial<Record<GenMode, string>>;
}

export interface ModelDocs {
  summary: string;
  pricing: string;
  limits: string[];
  links: { label: string; url: string }[];
}

const RESOLUTIONS_25 = ["480p", "720p", "1080p", "4k"];
const RESOLUTIONS_20 = ["480p", "720p", "1080p", "4k"];
const RESOLUTIONS_10 = ["480p", "720p", "1080p"];
const RATIOS = ["auto", "21:9", "16:9", "4:3", "1:1", "3:4", "9:16"];

/** Duration choices rendered as a select; "auto" lets the model decide. */
function durations(max: number): string[] {
  const out = ["auto"];
  for (let i = 3; i <= max; i++) out.push(String(i));
  return out;
}

function commonParams(opts: {
  resolutions: string[];
  maxDuration: number;
  defaultResolution: string;
  audio: boolean;
}): ParamSpec[] {
  const p: ParamSpec[] = [
    {
      key: "resolution",
      label: "Resolution",
      type: "enum",
      options: opts.resolutions,
      default: opts.defaultResolution,
      help: "Higher resolutions cost more and take longer to render.",
    },
    {
      key: "duration",
      label: "Duration (s)",
      type: "enum",
      options: durations(opts.maxDuration),
      default: "auto",
      help: "'auto' lets the model choose a length that fits the prompt.",
    },
    {
      key: "aspect_ratio",
      label: "Aspect ratio",
      type: "enum",
      options: RATIOS,
      default: "16:9",
      help: "'auto' derives the ratio from your first reference image.",
    },
  ];
  if (opts.audio) {
    p.push({
      key: "generate_audio",
      label: "Generate audio",
      type: "boolean",
      default: true,
      help: "Native synchronized audio: dialogue, foley and ambience.",
    });
  }
  p.push(
    {
      key: "seed",
      label: "Seed",
      type: "number",
      min: -1,
      max: 2147483647,
      default: -1,
      help: "-1 picks a random seed. Reuse a seed to reproduce a result.",
    },
    {
      key: "camera_fixed",
      label: "Lock camera",
      type: "boolean",
      default: false,
      help: "Suppresses camera movement. Useful for product and talking-head shots.",
    },
    {
      key: "watermark",
      label: "Watermark",
      type: "boolean",
      default: false,
      help: "ModelArk only. Other providers ignore this.",
    },
  );
  return p;
}

export const MODELS: ModelDef[] = [
  {
    id: "seedance-2.5-pro",
    name: "Seedance 2.5 Pro",
    family: "seedance-2.5",
    tier: "pro",
    status: "preview",
    blurb:
      "30s single-pass clips, native 4K, up to 50 multimodal references, 3D camera blockouts.",
    modes: ["text-to-video", "image-to-video", "reference-to-video"],
    maxReferenceImages: 50,
    maxReferenceVideos: 10,
    maxReferenceAudio: 5,
    supportsEndFrame: true,
    supportsAudio: true,
    params: commonParams({
      resolutions: RESOLUTIONS_25,
      maxDuration: 30,
      defaultResolution: "1080p",
      audio: true,
    }),
    providerIds: {
      modelark: { base: "seedance-2-5-pro" },
      fal: {
        base: "bytedance/seedance-2.5",
        modeSuffix: {
          "text-to-video": "/text-to-video",
          "image-to-video": "/image-to-video",
          "reference-to-video": "/reference-to-video",
        },
      },
    },
    docs: {
      summary:
        "Seedance 2.5 generates a 30-second clip in one continuous pass rather than stitching shots, so motion and identity stay coherent across the whole take. It accepts up to 50 reference inputs across images, video and audio, and supports 3D white-model blockouts for planning camera paths before the final render.",
      pricing:
        "Billed per second of output, scaled by resolution. Expect roughly 2-4x the per-second cost of 2.0 at 4K. Check your provider dashboard for exact rates.",
      limits: [
        "Developer API rolling out from ~2026-08-07; a 404 or 'model not found' means it is not enabled on your key yet.",
        "Up to 30s per generation in a single pass.",
        "Up to 50 reference inputs combined.",
        "4K output may be gated to specific tiers at launch.",
      ],
      links: [
        { label: "BytePlus ModelArk console", url: "https://console.byteplus.com/ark" },
        { label: "fal.ai model catalog", url: "https://fal.ai/models" },
      ],
    },
  },
  {
    id: "seedance-2.5-fast",
    name: "Seedance 2.5 Fast",
    family: "seedance-2.5",
    tier: "fast",
    status: "preview",
    blurb: "Cheaper, quicker 2.5 variant. Good for iterating on prompts before a Pro render.",
    modes: ["text-to-video", "image-to-video", "reference-to-video"],
    maxReferenceImages: 20,
    maxReferenceVideos: 5,
    maxReferenceAudio: 3,
    supportsEndFrame: true,
    supportsAudio: true,
    params: commonParams({
      resolutions: ["480p", "720p", "1080p"],
      maxDuration: 15,
      defaultResolution: "720p",
      audio: true,
    }),
    providerIds: {
      modelark: { base: "seedance-2-5-fast" },
      fal: {
        base: "bytedance/seedance-2.5/fast",
        modeSuffix: {
          "text-to-video": "/text-to-video",
          "image-to-video": "/image-to-video",
          "reference-to-video": "/reference-to-video",
        },
      },
    },
    docs: {
      summary:
        "The speed-optimised 2.5 tier. Same reference handling as Pro with reduced max duration and resolution. Use it to lock a prompt, then re-run the winning seed on Pro.",
      pricing: "Roughly 40-60% of Pro per second of output.",
      limits: [
        "Developer API rolling out from ~2026-08-07.",
        "Max 15s per generation.",
        "No 4K output.",
      ],
      links: [{ label: "fal.ai model catalog", url: "https://fal.ai/models" }],
    },
  },
  {
    id: "seedance-2.0",
    name: "Seedance 2.0",
    family: "seedance-2.0",
    tier: "standard",
    status: "ga",
    blurb:
      "Generally available. Cinematic motion with synchronized audio, up to 12 reference inputs.",
    modes: ["text-to-video", "image-to-video", "reference-to-video"],
    maxReferenceImages: 9,
    maxReferenceVideos: 3,
    maxReferenceAudio: 3,
    supportsEndFrame: true,
    supportsAudio: true,
    params: commonParams({
      resolutions: RESOLUTIONS_20,
      maxDuration: 15,
      defaultResolution: "720p",
      audio: true,
    }),
    providerIds: {
      modelark: { base: "dreamina-seedance-2-0-260128" },
      fal: {
        base: "bytedance/seedance-2.0",
        modeSuffix: {
          "text-to-video": "/text-to-video",
          "image-to-video": "/image-to-video",
          "reference-to-video": "/reference-to-video",
        },
      },
      replicate: { base: "bytedance/seedance-2.0" },
    },
    docs: {
      summary:
        "The current production Seedance model and the safe default. Text-to-video, image-to-video with optional end frame, and reference-to-video mixing up to 9 images, 3 videos and 3 audio clips into one cinematic output with native audio.",
      pricing:
        "Billed per second of output. 720p is materially cheaper than 1080p; 4K is the most expensive tier. Verify current rates on your provider's pricing page.",
      limits: [
        "4-15s per generation ('auto' picks for you).",
        "Reference images: JPEG/PNG/WebP, max 30 MB each, up to 9.",
        "Reference videos: MP4/MOV, 480p-720p, 2-15s combined, under 50 MB.",
        "Reference audio: MP3/WAV, 15s combined, max 15 MB each.",
      ],
      links: [
        {
          label: "fal.ai - reference-to-video",
          url: "https://fal.ai/models/bytedance/seedance-2.0/reference-to-video",
        },
        {
          label: "fal.ai - image-to-video",
          url: "https://fal.ai/models/bytedance/seedance-2.0/image-to-video",
        },
        {
          label: "ModelArk video generation docs",
          url: "https://docs.byteplus.com/en/docs/ModelArk/Video_Generation_API",
        },
      ],
    },
  },
  {
    id: "seedance-2.0-fast",
    name: "Seedance 2.0 Fast",
    family: "seedance-2.0",
    tier: "fast",
    status: "ga",
    blurb: "Lower latency and cost than 2.0 standard. Best for prompt iteration.",
    modes: ["text-to-video", "image-to-video", "reference-to-video"],
    maxReferenceImages: 9,
    maxReferenceVideos: 3,
    maxReferenceAudio: 3,
    supportsEndFrame: true,
    supportsAudio: true,
    params: commonParams({
      resolutions: ["480p", "720p", "1080p"],
      maxDuration: 15,
      defaultResolution: "720p",
      audio: true,
    }),
    providerIds: {
      modelark: { base: "dreamina-seedance-2-0-fast-260128" },
      fal: {
        base: "bytedance/seedance-2.0/fast",
        modeSuffix: {
          "text-to-video": "/text-to-video",
          "image-to-video": "/image-to-video",
          "reference-to-video": "/reference-to-video",
        },
      },
    },
    docs: {
      summary:
        "Speed tier of Seedance 2.0. Same interface as standard with faster turnaround and lower cost, at some quality cost in complex motion.",
      pricing: "Roughly half the per-second cost of 2.0 standard.",
      limits: ["4-15s per generation.", "No 4K output."],
      links: [
        {
          label: "fal.ai - fast reference-to-video",
          url: "https://fal.ai/models/bytedance/seedance-2.0/fast/reference-to-video",
        },
      ],
    },
  },
  {
    id: "seedance-1.0-pro",
    name: "Seedance 1.0 Pro",
    family: "seedance-1.0",
    tier: "pro",
    status: "ga",
    blurb: "Previous generation. No native audio, but cheap, fast and very stable.",
    modes: ["text-to-video", "image-to-video"],
    maxReferenceImages: 1,
    maxReferenceVideos: 0,
    maxReferenceAudio: 0,
    supportsEndFrame: true,
    supportsAudio: false,
    params: commonParams({
      resolutions: RESOLUTIONS_10,
      maxDuration: 12,
      defaultResolution: "1080p",
      audio: false,
    }),
    providerIds: {
      modelark: { base: "seedance-1-0-pro-250528" },
      fal: {
        base: "fal-ai/bytedance/seedance/v1/pro",
        modeSuffix: {
          "text-to-video": "/text-to-video",
          "image-to-video": "/image-to-video",
        },
      },
      replicate: { base: "bytedance/seedance-1-pro" },
    },
    docs: {
      summary:
        "Seedance 1.0 Pro remains a strong, inexpensive workhorse for silent b-roll and motion tests. It has no reference-to-video mode and produces no audio track.",
      pricing: "Substantially cheaper than the 2.x line; typically billed per second at 1080p.",
      limits: ["5s or 10s typical; up to ~12s.", "Silent output.", "Single input image."],
      links: [
        {
          label: "fal.ai - Seedance 1.0 Pro",
          url: "https://fal.ai/models/fal-ai/bytedance/seedance/v1/pro/image-to-video/api",
        },
      ],
    },
  },
  {
    id: "seedance-1.0-lite",
    name: "Seedance 1.0 Lite",
    family: "seedance-1.0",
    tier: "lite",
    status: "ga",
    blurb: "Cheapest option. Supports a small reference-to-video mode.",
    modes: ["text-to-video", "image-to-video", "reference-to-video"],
    maxReferenceImages: 4,
    maxReferenceVideos: 0,
    maxReferenceAudio: 0,
    supportsEndFrame: true,
    supportsAudio: false,
    params: commonParams({
      resolutions: ["480p", "720p"],
      maxDuration: 12,
      defaultResolution: "720p",
      audio: false,
    }),
    providerIds: {
      modelark: { base: "seedance-1-0-lite-t2v-250428" },
      fal: {
        base: "fal-ai/bytedance/seedance/v1/lite",
        modeSuffix: {
          "text-to-video": "/text-to-video",
          "image-to-video": "/image-to-video",
          "reference-to-video": "/reference-to-video",
        },
      },
      replicate: { base: "bytedance/seedance-1-lite" },
    },
    docs: {
      summary:
        "The budget tier. Good for storyboards, animatics and bulk generation where absolute fidelity is not the goal.",
      pricing: "The lowest per-second cost in the family.",
      limits: ["Max 720p.", "Silent output.", "Up to 4 reference images."],
      links: [
        {
          label: "fal.ai - Seedance 1.0 Lite reference-to-video",
          url: "https://fal.ai/models/fal-ai/bytedance/seedance/v1/lite/reference-to-video/api",
        },
      ],
    },
  },
];

export function getModel(id: string): ModelDef | undefined {
  return MODELS.find((m) => m.id === id);
}

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  modelark: "BytePlus ModelArk",
  fal: "fal.ai",
  replicate: "Replicate",
};

export function providersForModel(model: ModelDef): ProviderId[] {
  return Object.keys(model.providerIds) as ProviderId[];
}

export const MODE_LABELS: Record<GenMode, string> = {
  "text-to-video": "Text to video",
  "image-to-video": "Image to video",
  "reference-to-video": "Reference to video",
};

export const MODE_HELP: Record<GenMode, string> = {
  "text-to-video": "Describe the shot. No images needed.",
  "image-to-video": "Animate a still. Optionally set an end frame to control where it lands.",
  "reference-to-video":
    "Give the model subjects, styles or scenes to weave together. Best for keeping a character consistent across shots.",
};
