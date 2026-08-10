"use client";

import type { Job } from "./types";
import { Icon } from "./Icon";

function ago(ts: number): string {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return new Date(ts).toLocaleDateString();
}

function stateLabel(job: Job): string {
  if (job.state === "queued") return "Waiting for provider";
  if (job.state === "running") return "Rendering your shot";
  return job.state;
}

export function Results({
  jobs,
  onDelete,
  onReuse,
}: {
  jobs: Job[];
  onDelete: (id: string) => void;
  onReuse: (job: Job) => void;
}) {
  if (jobs.length === 0) {
    return (
      <div className="empty">
        <div className="empty-visual"><Icon name="video" size={28} /></div>
        <h3>Your renders will appear here</h3>
        <p>Describe a shot, choose your settings, and generate. Finished videos are saved locally.</p>
        <div className="empty-steps"><span><b>1</b> Write</span><i /><span><b>2</b> Generate</span><i /><span><b>3</b> Review</span></div>
      </div>
    );
  }

  return (
    <div className="results">
      {jobs.map((job) => (
        <div className="card" key={job.id}>
          {job.state === "succeeded" && job.videoUrl ? (
            <video src={job.videoUrl} controls preload="metadata" playsInline />
          ) : job.state === "succeeded" && job.remoteVideoUrl ? (
            <video src={job.remoteVideoUrl} controls preload="metadata" playsInline />
          ) : job.state === "failed" ? (
            <div className="card-pending" style={{ color: "var(--bad)", padding: 16 }}>
              <div className="failed-mark">!</div>
              <div style={{ textAlign: "center", lineHeight: 1.5 }}>{job.error ?? "Failed"}</div>
            </div>
          ) : (
            <div className="card-pending">
              <div className="spinner" />
              <div>{stateLabel(job)}</div>
            </div>
          )}

          <div className="card-body">
            <div className="card-prompt" title={job.prompt}>
              {job.prompt}
            </div>

            <div className="card-meta">
              <span className="tag">{job.modelName}</span>
              <span className="tag">{job.provider}</span>
              <span className="tag">{String(job.params.resolution ?? "")}</span>
              {job.params.duration !== "auto" && (
                <span className="tag">{String(job.params.duration)}s</span>
              )}
              {job.seed != null && <span className="tag">seed {job.seed}</span>}
              {job.refs.length > 0 && <span className="tag">{job.refs.length} ref</span>}
              <span className="tag">{ago(job.createdAt)}</span>
            </div>

            {job.state === "succeeded" && job.error && (
              <div className="hint" style={{ color: "var(--warn)" }}>
                Saved remotely only: {job.error}
              </div>
            )}

            <div className="card-actions">
              <button className="btn small" onClick={() => onReuse(job)} title="Load this prompt back into the form">
                <Icon name="create" size={14} /> Reuse
              </button>
              {job.state === "succeeded" && (job.videoUrl || job.remoteVideoUrl) && (
                <a
                  className="btn small"
                  href={job.videoUrl ?? job.remoteVideoUrl ?? "#"}
                  download={`seedance-${job.id.slice(0, 8)}.mp4`}
                  style={{ textDecoration: "none", display: "inline-block" }}
                >
                  Download
                </a>
              )}
              <button
                className="btn small danger"
                onClick={() => onDelete(job.id)}
                style={{ marginLeft: "auto" }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
