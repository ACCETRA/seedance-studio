"use client";

import { useEffect, useMemo, useState } from "react";
import { MODE_HELP, PROVIDER_LABELS, type GenMode, type ProviderId } from "@/lib/models";
import { NEGATIVE_PRESETS } from "@/lib/prompts";
import { ReferenceUploader } from "./ReferenceUploader";
import type { ClientConfig, ClientModel, Job, UIRef } from "./types";
import { Icon } from "./Icon";

const ALL_MODES: GenMode[] = ["text-to-video", "image-to-video", "reference-to-video"];

function defaultParams(model: ClientModel): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const p of model.params) out[p.key] = p.default;
  return out;
}

export function Generator({
  config,
  prompt,
  setPrompt,
  onSubmitted,
  onOpenConnections,
}: {
  config: ClientConfig;
  prompt: string;
  setPrompt: (v: string) => void;
  onSubmitted: (job: Job) => void;
  onOpenConnections: () => void;
}) {
  const [modelId, setModelId] = useState<string>(() => {
    // Default to the newest generally-available model so first run works.
    const ga = config.models.find((m) => m.status === "ga");
    return (ga ?? config.models[0])?.id ?? "";
  });
  const model = useMemo(
    () => config.models.find((m) => m.id === modelId) ?? config.models[0],
    [config.models, modelId],
  );

  const [provider, setProvider] = useState<ProviderId>(() => {
    const m = config.models.find((x) => x.id === modelId);
    const usable = m?.providers.find((p) => config.configured.includes(p));
    return usable ?? m?.providers[0] ?? "fal";
  });
  const [mode, setMode] = useState<GenMode>("text-to-video");
  const [negative, setNegative] = useState("");
  const [refs, setRefs] = useState<UIRef[]>([]);
  const [params, setParams] = useState(() => defaultParams(model));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Keep provider, mode and params valid whenever the model changes.
  useEffect(() => {
    if (!model) return;
    setParams(defaultParams(model));
    setProvider((cur) =>
      model.providers.includes(cur)
        ? cur
        : (model.providers.find((p) => config.configured.includes(p)) ?? model.providers[0]),
    );
    setMode((cur) => (model.modes.includes(cur) ? cur : model.modes[0]));
  }, [model, config.configured]);

  // Dropping references that a new mode cannot accept avoids submitting a
  // payload the provider will reject.
  useEffect(() => {
    if (mode === "text-to-video" && refs.length) setRefs([]);
  }, [mode, refs.length]);

  if (!model) return <div className="alert error">No models are defined.</div>;

  const providerReady = config.configured.includes(provider);
  const noKeysAtAll = config.configured.length === 0;

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          modelId: model.id,
          provider,
          mode,
          prompt,
          negativePrompt: negative || undefined,
          params,
          refs: refs.map((r) => ({
            kind: r.kind,
            dataUri: r.dataUri,
            name: r.name,
            role: r.role,
          })),
        }),
      });
      const json = (await res.json()) as { job?: Job; error?: string };
      if (json.job) onSubmitted(json.job);
      if (!res.ok) setError(json.error ?? `Request failed (${res.status}).`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  function setParam(key: string, value: string | number | boolean) {
    setParams((p) => ({ ...p, [key]: value }));
  }

  const canSubmit =
    !busy &&
    providerReady &&
    prompt.trim().length > 0 &&
    !(mode === "image-to-video" && refs.filter((r) => r.kind === "image").length === 0) &&
    !(mode === "reference-to-video" && refs.length === 0);

  return (
    <div>
      {noKeysAtAll && (
        <div className="connect-callout">
          <span className="callout-icon"><Icon name="key" /></span>
          <div><strong>Connect a provider to generate</strong><span>Your API key stays encrypted on this device.</span></div>
          <button className="btn small" onClick={onOpenConnections}>Open connections</button>
        </div>
      )}

      <div className="section">
        <h4 className="section-title">Model</h4>
        <select value={modelId} onChange={(e) => setModelId(e.target.value)} aria-label="Model">
          {config.models.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
              {m.status === "preview" ? "  (preview)" : ""}
            </option>
          ))}
        </select>
        <div className="hint">{model.blurb}</div>

        {model.status === "preview" && (
          <div className="alert warn" style={{ marginTop: 10 }}>
            Seedance 2.5 access depends on your provider account. If it returns &quot;model not
            found&quot;, use Seedance 2.0 for now.
          </div>
        )}
      </div>

      <div className="section">
        <h4 className="section-title">Provider</h4>
        <div className="segmented">
          {model.providers.map((p) => (
            <button
              key={p}
              aria-pressed={provider === p}
              onClick={() => setProvider(p)}
              title={
                config.configured.includes(p)
                  ? PROVIDER_LABELS[p]
                  : `${PROVIDER_LABELS[p]} — no API key configured`
              }
            >
              {PROVIDER_LABELS[p]}
              {config.configured.includes(p) ? "" : " · Not connected"}
            </button>
          ))}
        </div>
        {!providerReady && (
          <div className="hint" style={{ color: "var(--warn)" }}>
            {PROVIDER_LABELS[provider]} is not connected. Add its key in Connections or choose a
            ready provider.
          </div>
        )}
      </div>

      <div className="section">
        <h4 className="section-title">Mode</h4>
        <div className="segmented">
          {ALL_MODES.map((m) => (
            <button
              key={m}
              aria-pressed={mode === m}
              disabled={!model.modes.includes(m)}
              onClick={() => setMode(m)}
              title={model.modes.includes(m) ? MODE_HELP[m] : `${model.name} does not support this`}
            >
              {m === "text-to-video" ? "Text" : m === "image-to-video" ? "Image" : "Reference"}
            </button>
          ))}
        </div>
        <div className="hint">{MODE_HELP[mode]}</div>
      </div>

      <div className="section">
        <label className="field">
          <span className="field-label">
            <span>Prompt</span>
            <span style={{ color: "var(--text-faint)", fontSize: 11 }}>
              {prompt.trim().length} chars
            </span>
          </span>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="A quiet coastal road at blue hour, slow tracking shot, 35mm lens, soft wind in the grass…"
            rows={6}
          />
        </label>
        <div className="hint">
          Start with the subject and action, then add camera, light, and sound details.
        </div>
      </div>

      <div className="section">
        <label className="field">
          <span className="field-label">Negative prompt (optional)</span>
          <input
            type="text"
            value={negative}
            onChange={(e) => setNegative(e.target.value)}
            placeholder="What to avoid"
          />
        </label>
        <div className="terms">
          {NEGATIVE_PRESETS.map((n) => (
            <button
              key={n.label}
              className="term"
              onClick={() =>
                setNegative((cur) => (cur ? `${cur}, ${n.value}` : n.value))
              }
              title={n.value}
            >
              + {n.label}
            </button>
          ))}
          {negative && (
            <button className="term" onClick={() => setNegative("")}>
              Clear
            </button>
          )}
        </div>
      </div>

      <ReferenceUploader mode={mode} model={model} refs={refs} onChange={setRefs} />

      <div className="section">
        <h4 className="section-title">Parameters</h4>
        <div className="grid-2">
          {model.params
            .filter((p) => p.type === "enum")
            .map((p) => (
              <label className="field" key={p.key} style={{ marginBottom: 0 }}>
                <span className="field-label">{p.label}</span>
                <select
                  value={String(params[p.key] ?? p.default)}
                  onChange={(e) => setParam(p.key, e.target.value)}
                  title={p.help}
                >
                  {p.options?.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </label>
            ))}
        </div>

        {model.params
          .filter((p) => p.type === "number")
          .map((p) => (
            <label className="field" key={p.key} style={{ marginTop: 10 }}>
              <span className="field-label">
                <span>{p.label}</span>
                {p.key === "seed" && Number(params.seed) < 0 && (
                  <span style={{ color: "var(--text-faint)", fontSize: 11 }}>random</span>
                )}
              </span>
              <input
                type="number"
                value={Number(params[p.key] ?? p.default)}
                min={p.min}
                max={p.max}
                onChange={(e) => setParam(p.key, Number(e.target.value))}
                title={p.help}
              />
              {p.help && <div className="hint">{p.help}</div>}
            </label>
          ))}

        {model.params
          .filter((p) => p.type === "boolean")
          .map((p) => (
            <label className="check" key={p.key} title={p.help}>
              <input
                type="checkbox"
                checked={Boolean(params[p.key] ?? p.default)}
                onChange={(e) => setParam(p.key, e.target.checked)}
              />
              {p.label}
            </label>
          ))}
      </div>

      {error && (
        <div className="alert error" role="alert">
          {error}
        </div>
      )}

      <button className="btn primary" onClick={() => void submit()} disabled={!canSubmit}>
        {busy ? <><span className="button-spinner" /> Sending to provider…</> : <><Icon name="sparkles" size={17} /> Generate video</>}
      </button>

      {!canSubmit && !busy && providerReady && (
        <div className="hint" style={{ textAlign: "center", marginTop: 8 }}>
          {prompt.trim().length === 0
            ? "Write a prompt to continue."
            : mode === "image-to-video"
              ? "Upload a starting frame to continue."
              : mode === "reference-to-video"
                ? "Upload at least one reference to continue."
                : ""}
        </div>
      )}
    </div>
  );
}
