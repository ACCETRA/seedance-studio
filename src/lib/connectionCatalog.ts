export type MediaCapability = "image" | "video";

export interface ConnectionPreset {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  capabilities: MediaCapability[];
  integration: "ready" | "vault";
  keyUrl: string;
  baseUrl?: string;
}

export interface SavedConnection {
  id: string;
  label: string;
  capabilities: MediaCapability[];
  baseUrl: string;
  modelHint: string;
  configured: boolean;
  keyPreview: string;
  custom: boolean;
}

export interface ConnectionInput {
  id: string;
  label: string;
  apiKey: string;
  capabilities: MediaCapability[];
  baseUrl?: string;
  modelHint?: string;
}

export const CONNECTION_PRESETS: ConnectionPreset[] = [
  {
    id: "modelark",
    label: "BytePlus ModelArk",
    shortLabel: "ModelArk",
    description: "Official ByteDance access for Seedance video models.",
    capabilities: ["video"],
    integration: "ready",
    keyUrl: "https://console.byteplus.com/ark",
    baseUrl: "https://ark.ap-southeast.bytepluses.com/api/v3",
  },
  {
    id: "fal",
    label: "fal.ai",
    shortLabel: "fal.ai",
    description: "Fast hosted access to Seedance and a broad model catalog.",
    capabilities: ["image", "video"],
    integration: "ready",
    keyUrl: "https://fal.ai/dashboard/keys",
  },
  {
    id: "replicate",
    label: "Replicate",
    shortLabel: "Replicate",
    description: "Simple hosted predictions for supported Seedance models.",
    capabilities: ["image", "video"],
    integration: "ready",
    keyUrl: "https://replicate.com/account/api-tokens",
  },
  {
    id: "openai",
    label: "OpenAI",
    shortLabel: "OpenAI",
    description: "Store a key for image generation and future video workflows.",
    capabilities: ["image", "video"],
    integration: "vault",
    keyUrl: "https://platform.openai.com/api-keys",
  },
  {
    id: "google",
    label: "Google AI",
    shortLabel: "Google",
    description: "Store credentials for Google image and video models.",
    capabilities: ["image", "video"],
    integration: "vault",
    keyUrl: "https://aistudio.google.com/apikey",
  },
  {
    id: "runway",
    label: "Runway",
    shortLabel: "Runway",
    description: "Store credentials for Runway video generation.",
    capabilities: ["video"],
    integration: "vault",
    keyUrl: "https://dev.runwayml.com/",
  },
  {
    id: "luma",
    label: "Luma AI",
    shortLabel: "Luma",
    description: "Store credentials for Dream Machine generation.",
    capabilities: ["image", "video"],
    integration: "vault",
    keyUrl: "https://lumalabs.ai/dream-machine/api/keys",
  },
  {
    id: "stability",
    label: "Stability AI",
    shortLabel: "Stability",
    description: "Store credentials for Stability image models.",
    capabilities: ["image"],
    integration: "vault",
    keyUrl: "https://platform.stability.ai/account/keys",
  },
  {
    id: "bfl",
    label: "Black Forest Labs",
    shortLabel: "BFL",
    description: "Store credentials for FLUX image generation.",
    capabilities: ["image"],
    integration: "vault",
    keyUrl: "https://api.bfl.ai/",
  },
  {
    id: "huggingface",
    label: "Hugging Face",
    shortLabel: "Hugging Face",
    description: "Store a token for hosted image and video models.",
    capabilities: ["image", "video"],
    integration: "vault",
    keyUrl: "https://huggingface.co/settings/tokens",
  },
];
