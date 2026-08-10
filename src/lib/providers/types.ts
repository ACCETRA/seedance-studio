import type { GenMode, ModelDef, ProviderId } from "@/lib/models";

/** A reference asset supplied by the user, already inlined as a data URI. */
export interface RefAsset {
  kind: "image" | "video" | "audio";
  /** data:<mime>;base64,<...> */
  dataUri: string;
  name: string;
  /** Only meaningful for images in image-to-video mode. */
  role?: "first_frame" | "last_frame" | "reference_image";
}

export interface GenerateRequest {
  model: ModelDef;
  mode: GenMode;
  prompt: string;
  negativePrompt?: string;
  refs: RefAsset[];
  params: Record<string, string | number | boolean>;
}

/** Returned by submit(); opaque handle the poller understands. */
export interface SubmitResult {
  taskId: string;
  /** Some providers hand back a status URL rather than a bare id. */
  statusUrl?: string;
  /** fal returns a separate URL for fetching the finished payload. */
  resultUrl?: string;
}

export type TaskState = "queued" | "running" | "succeeded" | "failed";

export interface PollResult {
  state: TaskState;
  videoUrl?: string;
  seed?: number;
  error?: string;
  /** Free-form provider detail surfaced in the UI for debugging. */
  raw?: unknown;
}

export interface Provider {
  id: ProviderId;
  /** Reads the key from the environment. Returns null when unconfigured. */
  apiKey(): string | null;
  submit(req: GenerateRequest, key: string): Promise<SubmitResult>;
  poll(handle: SubmitResult, key: string): Promise<PollResult>;
}

/** Thrown for errors we want to show the user verbatim. */
export class ProviderError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly hint?: string,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

/**
 * Turns a non-2xx response into a ProviderError carrying the provider's own
 * message, which is almost always more useful than anything we could invent.
 */
export async function raiseHttp(res: Response, provider: string): Promise<never> {
  let detail = "";
  try {
    const text = await res.text();
    try {
      const j = JSON.parse(text);
      detail =
        j?.error?.message ?? j?.message ?? j?.detail ?? j?.error ?? text.slice(0, 600);
      if (typeof detail !== "string") detail = JSON.stringify(detail).slice(0, 600);
    } catch {
      detail = text.slice(0, 600);
    }
  } catch {
    /* body already consumed or empty */
  }

  let hint: string | undefined;
  if (res.status === 401 || res.status === 403) {
    hint = `Your ${provider} API key was rejected. Check the key in .env.local and restart the dev server.`;
  } else if (res.status === 404) {
    hint = `${provider} does not recognise this model. Seedance 2.5 is still rolling out - try Seedance 2.0, or switch provider.`;
  } else if (res.status === 429) {
    hint = `Rate limited by ${provider}. Wait a moment and retry.`;
  } else if (res.status === 402) {
    hint = `${provider} reports insufficient credit on this account.`;
  }

  throw new ProviderError(
    `${provider} returned ${res.status}: ${detail || res.statusText}`,
    res.status,
    hint,
  );
}
