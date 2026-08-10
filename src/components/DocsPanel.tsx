"use client";

import { PROVIDER_LABELS, type ProviderId } from "@/lib/models";
import type { ClientConfig } from "./types";

const PROVIDER_SETUP: Record<
  ProviderId,
  { envVar: string; where: string; notes: string; sample: string }
> = {
  modelark: {
    envVar: "ARK_API_KEY",
    where: "https://console.byteplus.com/ark",
    notes:
      "The official ByteDance API. Widest model coverage and usually first to receive new Seedance versions. If your account is on Volcengine (mainland China) rather than BytePlus, also set ARK_BASE_URL to https://ark.cn-beijing.volces.com/api/v3.",
    sample: `POST {ARK_BASE_URL}/contents/generations/tasks
Authorization: Bearer $ARK_API_KEY
Content-Type: application/json

{
  "model": "dreamina-seedance-2-0-260128",
  "content": [
    { "type": "text", "text": "a slow dolly in on a coffee cup --resolution 1080p --ratio 16:9" },
    { "type": "image_url",
      "image_url": { "url": "data:image/png;base64,..." },
      "role": "first_frame" }
  ],
  "resolution": "1080p",
  "duration": 5,
  "generate_audio": true
}

-> { "id": "cgt-..." }

GET {ARK_BASE_URL}/contents/generations/tasks/cgt-...
-> { "status": "succeeded", "content": { "video_url": "https://..." } }`,
  },
  fal: {
    envVar: "FAL_KEY",
    where: "https://fal.ai/dashboard/keys",
    notes:
      "The easiest to get running. Uses a queue API with separate submit and status URLs, and accepts base64 data URIs directly, which is how this app avoids needing to host your uploads anywhere public.",
    sample: `POST https://queue.fal.run/bytedance/seedance-2.0/reference-to-video
Authorization: Key $FAL_KEY
Content-Type: application/json

{
  "prompt": "keep the character in @1 consistent, walking through neon rain",
  "image_urls": ["data:image/png;base64,..."],
  "resolution": "720p",
  "duration": "auto",
  "aspect_ratio": "16:9",
  "generate_audio": true
}

-> { "request_id": "...", "status_url": "...", "response_url": "..." }

GET {status_url}   -> { "status": "IN_QUEUE" | "IN_PROGRESS" | "COMPLETED" }
GET {response_url} -> { "video": { "url": "https://..." }, "seed": 12345 }`,
  },
  replicate: {
    envVar: "REPLICATE_API_TOKEN",
    where: "https://replicate.com/account/api-tokens",
    notes:
      "Simple prediction API, but exposes fewer Seedance variants and has no reference-to-video endpoint. This app blocks reference mode on Replicate rather than silently dropping your references.",
    sample: `POST https://api.replicate.com/v1/models/bytedance/seedance-2.0/predictions
Authorization: Bearer $REPLICATE_API_TOKEN
Content-Type: application/json

{
  "input": {
    "prompt": "a slow dolly in on a coffee cup",
    "image": "data:image/png;base64,...",
    "resolution": "1080p",
    "duration": 5
  }
}

-> { "id": "...", "urls": { "get": "https://..." } }

GET {urls.get}
-> { "status": "succeeded", "output": "https://.../out.mp4" }`,
  },
};

export function DocsPanel({ config }: { config: ClientConfig }) {
  return (
    <div className="doc-wrap">
      <h2 className="doc-h1">API reference</h2>
      <p className="doc-lede">
        Everything this app knows about each model and provider. The generator UI is built from
        these same definitions, so what you see here is what actually gets sent.
      </p>

      <h3 style={{ fontSize: 13, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--text-faint)", margin: "26px 0 12px" }}>
        Providers
      </h3>

      {(Object.keys(PROVIDER_SETUP) as ProviderId[]).map((id) => {
        const p = PROVIDER_SETUP[id];
        const ready = config.configured.includes(id);
        return (
          <div className="doc-card" key={id}>
            <h3>
              {PROVIDER_LABELS[id]}
              <span className={`badge ${ready ? "ga" : "preview"}`}>
                {ready ? "key found" : "no key"}
              </span>
            </h3>
            <p>{p.notes}</p>
            <dl className="kv">
              <dt>Environment variable</dt>
              <dd>{p.envVar}</dd>
              <dt>Get a key</dt>
              <dd>
                <a href={p.where} target="_blank" rel="noreferrer" style={{ color: "var(--accent)" }}>
                  {p.where}
                </a>
              </dd>
            </dl>
            <details>
              <summary style={{ cursor: "pointer", color: "var(--text-dim)", fontSize: 12.5 }}>
                Wire format
              </summary>
              <pre className="code">{p.sample}</pre>
            </details>
          </div>
        );
      })}

      <h3 style={{ fontSize: 13, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--text-faint)", margin: "26px 0 12px" }}>
        Models
      </h3>

      {config.models.map((m) => (
        <div className="doc-card" key={m.id}>
          <h3>
            {m.name}
            <span className={`badge ${m.status}`}>{m.status === "ga" ? "available" : "preview"}</span>
          </h3>
          <p>{m.docs.summary}</p>

          <dl className="kv">
            <dt>Modes</dt>
            <dd>{m.modes.join(", ")}</dd>
            <dt>Providers</dt>
            <dd>{m.providers.join(", ")}</dd>
            <dt>Reference capacity</dt>
            <dd>
              {m.maxReferenceImages} images
              {m.maxReferenceVideos ? `, ${m.maxReferenceVideos} videos` : ""}
              {m.maxReferenceAudio ? `, ${m.maxReferenceAudio} audio` : ""}
            </dd>
            <dt>Native audio</dt>
            <dd>{m.supportsAudio ? "yes" : "no"}</dd>
            <dt>End frame control</dt>
            <dd>{m.supportsEndFrame ? "yes" : "no"}</dd>
            <dt>Resolutions</dt>
            <dd>{m.params.find((p) => p.key === "resolution")?.options?.join(", ")}</dd>
            <dt>Pricing</dt>
            <dd style={{ fontFamily: "inherit", fontSize: "12.5px" }}>{m.docs.pricing}</dd>
          </dl>

          <p style={{ marginBottom: 4, color: "var(--text-faint)", fontSize: 12 }}>Limits</p>
          <ul>
            {m.docs.limits.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>

          {m.docs.links.length > 0 && (
            <div className="links">
              {m.docs.links.map((l) => (
                <a key={l.url} href={l.url} target="_blank" rel="noreferrer">
                  {l.label} ↗
                </a>
              ))}
            </div>
          )}
        </div>
      ))}

      <div className="doc-card">
        <h3>How this app handles your files</h3>
        <p>
          Reference images, videos and audio never need a public URL. They are read in the browser,
          encoded as base64 data URIs, and passed straight through to the provider — all three
          accept that format. A copy of every reference is written to{" "}
          <code>output/&lt;job-id&gt;/refs/</code> and finished videos to{" "}
          <code>output/&lt;job-id&gt;/video.mp4</code>, with metadata in{" "}
          <code>data/seedance.db</code>.
        </p>
        <p>
          That last part matters: provider CDN links typically expire within about 24 hours. Because
          the app downloads each result as soon as it completes, your history keeps working
          indefinitely.
        </p>
        <p>
          In the desktop app, API keys are encrypted with the operating system&apos;s credential
          protection and stored under your local app-data folder. The interface only receives a
          masked preview and connection status. Browser-only development can still use{" "}
          <code>.env.local</code>.
        </p>
      </div>
    </div>
  );
}
