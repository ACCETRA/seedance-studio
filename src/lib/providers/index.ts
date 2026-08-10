import type { ProviderId } from "@/lib/models";
import type { Provider } from "./types";
import { modelark } from "./modelark";
import { fal } from "./fal";
import { replicate } from "./replicate";

export const PROVIDERS: Record<ProviderId, Provider> = { modelark, fal, replicate };

export function getProvider(id: ProviderId): Provider {
  const p = PROVIDERS[id];
  if (!p) throw new Error(`Unknown provider: ${id}`);
  return p;
}

/** Which providers currently have a usable key in the environment. */
export function configuredProviders(): ProviderId[] {
  return (Object.keys(PROVIDERS) as ProviderId[]).filter((id) => PROVIDERS[id].apiKey() !== null);
}

export * from "./types";
