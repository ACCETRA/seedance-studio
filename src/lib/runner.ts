import { getProvider } from "./providers";
import { ProviderError, type SubmitResult } from "./providers/types";
import { downloadVideo, getJob, updateJob, type JobRow } from "./store";

/**
 * Advances a single job by one step. The client polls /api/jobs/[id], which
 * calls this. Driving progress from the client's poll rather than a background
 * timer means nothing is left running after the request ends -- which matters
 * because Next dev-server module reloads would otherwise orphan timers.
 */
export async function advanceJob(jobId: string): Promise<JobRow | null> {
  const job = getJob(jobId);
  if (!job) return null;
  if (job.state === "succeeded" || job.state === "failed") return job;
  if (!job.task_id) return job;

  const provider = getProvider(job.provider);
  const key = provider.apiKey();
  if (!key) {
    updateJob(jobId, { state: "failed", error: `No API key configured for ${job.provider}.` });
    return getJob(jobId);
  }

  const handle: SubmitResult = {
    taskId: job.task_id,
    statusUrl: job.status_url ?? undefined,
    resultUrl: job.result_url ?? undefined,
  };

  try {
    const result = await provider.poll(handle, key);

    if (result.state === "succeeded" && result.videoUrl) {
      let localFile: string | null = null;
      let downloadError: string | null = null;
      try {
        localFile = await downloadVideo(jobId, result.videoUrl);
      } catch (e) {
        // The generation itself worked; only the local copy failed. Keep the
        // remote URL so the user can still watch and save it manually.
        downloadError = e instanceof Error ? e.message : String(e);
      }
      updateJob(jobId, {
        state: "succeeded",
        remote_video_url: result.videoUrl,
        local_file: localFile,
        seed: result.seed ?? null,
        error: downloadError,
        raw_json: JSON.stringify(result.raw ?? null),
      });
    } else if (result.state === "failed") {
      updateJob(jobId, {
        state: "failed",
        error: result.error ?? "Generation failed.",
        raw_json: JSON.stringify(result.raw ?? null),
      });
    } else {
      updateJob(jobId, { state: result.state });
    }
  } catch (e) {
    const msg =
      e instanceof ProviderError
        ? [e.message, e.hint].filter(Boolean).join(" -- ")
        : e instanceof Error
          ? e.message
          : String(e);
    updateJob(jobId, { state: "failed", error: msg });
  }

  return getJob(jobId);
}
