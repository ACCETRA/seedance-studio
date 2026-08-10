import type { GenMode, ModelDocs, ParamSpec, ProviderId } from "@/lib/models";

/** Client-side mirror of what /api/config returns. */
export interface ClientModel {
  id: string;
  name: string;
  family: string;
  tier: string;
  status: "ga" | "preview";
  blurb: string;
  modes: GenMode[];
  maxReferenceImages: number;
  maxReferenceVideos: number;
  maxReferenceAudio: number;
  supportsEndFrame: boolean;
  supportsAudio: boolean;
  params: ParamSpec[];
  providers: ProviderId[];
  docs: ModelDocs;
}

export interface ClientConfig {
  configured: ProviderId[];
  models: ClientModel[];
}

export interface UIRef {
  localId: string;
  kind: "image" | "video" | "audio";
  dataUri: string;
  name: string;
  size: number;
  role: "first_frame" | "last_frame" | "reference_image";
}

export interface Job {
  id: string;
  createdAt: number;
  updatedAt: number;
  state: "queued" | "running" | "succeeded" | "failed";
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
