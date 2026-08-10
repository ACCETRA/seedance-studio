"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CONNECTION_PRESETS,
  type ConnectionInput,
  type ConnectionPreset,
  type MediaCapability,
  type SavedConnection,
} from "@/lib/connectionCatalog";
import type { ClientConfig } from "./types";
import { Icon } from "./Icon";

type Filter = "studio" | "more" | "custom";

const EMPTY_CUSTOM: ConnectionPreset = {
  id: "custom",
  label: "Custom provider",
  shortLabel: "Custom",
  description: "Store credentials and endpoint details for another image or video API.",
  capabilities: ["image", "video"],
  integration: "vault",
  keyUrl: "",
};

export function Connections({
  config,
  onConfigChanged,
  flash,
}: {
  config: ClientConfig;
  onConfigChanged: () => Promise<void>;
  flash: (message: string) => void;
}) {
  const [saved, setSaved] = useState<SavedConnection[]>([]);
  const [filter, setFilter] = useState<Filter>("studio");
  const [editing, setEditing] = useState<ConnectionPreset | null>(null);
  const [label, setLabel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [modelHint, setModelHint] = useState("");
  const [capabilities, setCapabilities] = useState<MediaCapability[]>(["video"]);
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const desktop = typeof window !== "undefined" && Boolean(window.seedanceDesktop);

  useEffect(() => {
    void window.seedanceDesktop?.connections.list().then(setSaved).catch(() => setSaved([]));
  }, []);

  const displayed = useMemo(() => {
    if (filter === "studio") return CONNECTION_PRESETS.filter((item) => item.integration === "ready");
    if (filter === "more") return CONNECTION_PRESETS.filter((item) => item.integration === "vault");
    return [];
  }, [filter]);

  const customConnections = saved.filter((item) => item.custom);

  function statusFor(preset: ConnectionPreset) {
    const stored = saved.find((item) => item.id === preset.id);
    const studioReady = config.configured.includes(preset.id as "modelark" | "fal" | "replicate");
    return stored?.configured || studioReady;
  }

  function openEditor(preset: ConnectionPreset, existing?: SavedConnection) {
    setEditing(preset);
    setLabel(existing?.label || preset.label);
    setApiKey("");
    setBaseUrl(existing?.baseUrl || preset.baseUrl || "");
    setModelHint(existing?.modelHint || "");
    setCapabilities(existing?.capabilities || preset.capabilities);
    setShowKey(false);
    setError(null);
  }

  function toggleCapability(kind: MediaCapability) {
    setCapabilities((current) =>
      current.includes(kind) ? current.filter((item) => item !== kind) : [...current, kind],
    );
  }

  async function saveConnection() {
    if (!editing || !window.seedanceDesktop) return;
    setBusy(true);
    setError(null);
    try {
      const input: ConnectionInput = {
        id: editing.id,
        label,
        apiKey,
        baseUrl,
        modelHint,
        capabilities,
      };
      const updated = await window.seedanceDesktop.connections.save(input);
      setSaved(updated);
      if (!editing.id.startsWith("custom")) {
        const res = await fetch("/api/config", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: editing.id, apiKey, baseUrl }),
        });
        if (!res.ok) throw new Error("The key was stored, but the local generation server could not reload it.");
      }
      await onConfigChanged();
      setEditing(null);
      flash(`${label} connected`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  }

  async function removeConnection(id: string, name: string) {
    if (!window.seedanceDesktop) return;
    setBusy(true);
    try {
      const updated = await window.seedanceDesktop.connections.remove(id);
      setSaved(updated);
      if (!id.startsWith("custom-")) {
        await fetch("/api/config", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id }),
        });
      }
      await onConfigChanged();
      setEditing(null);
      flash(`${name} disconnected`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="content-page connections-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Settings</span>
          <h1>Connections</h1>
          <p>Add generation providers without editing configuration files.</p>
        </div>
        <div className="secure-note"><span className="secure-dot" /> Encrypted on this device</div>
      </div>

      {!desktop && (
        <div className="notice-card">
          <Icon name="key" />
          <div><strong>Open the desktop app to edit credentials.</strong><span>The browser version continues to read keys from <code>.env.local</code>.</span></div>
        </div>
      )}

      <div className="connection-filter" role="tablist" aria-label="Connection types">
        <button aria-selected={filter === "studio"} onClick={() => setFilter("studio")}>Works in Studio</button>
        <button aria-selected={filter === "more"} onClick={() => setFilter("more")}>More providers</button>
        <button aria-selected={filter === "custom"} onClick={() => setFilter("custom")}>Custom</button>
      </div>

      {filter !== "custom" ? (
        <div className="connection-grid">
          {displayed.map((preset) => {
            const isConfigured = statusFor(preset);
            const stored = saved.find((item) => item.id === preset.id);
            return (
              <button className="connection-card" key={preset.id} onClick={() => openEditor(preset, stored)} disabled={!desktop}>
                <span className="provider-monogram">{preset.shortLabel.slice(0, 2).toUpperCase()}</span>
                <span className="connection-card-copy">
                  <span className="connection-title-row"><strong>{preset.label}</strong>{isConfigured && <span className="connected-badge"><Icon name="check" size={13} /> Connected</span>}</span>
                  <span>{preset.description}</span>
                  <span className="capability-row">
                    {preset.capabilities.map((kind) => <span key={kind}><Icon name={kind} size={13} /> {kind}</span>)}
                    {preset.integration === "vault" && <span className="vault-label">Key vault</span>}
                  </span>
                </span>
                <Icon name="arrow" size={17} />
              </button>
            );
          })}
        </div>
      ) : (
        <div className="custom-connections">
          <button className="add-connection-card" onClick={() => openEditor(EMPTY_CUSTOM)} disabled={!desktop}>
            <span className="add-circle"><Icon name="plus" /></span>
            <span><strong>Add custom provider</strong><small>Save a key, base URL, capabilities, and model identifier.</small></span>
          </button>
          {customConnections.map((connection) => (
            <button className="connection-card" key={connection.id} onClick={() => openEditor({ ...EMPTY_CUSTOM, id: connection.id, label: connection.label }, connection)}>
              <span className="provider-monogram">{connection.label.slice(0, 2).toUpperCase()}</span>
              <span className="connection-card-copy"><span className="connection-title-row"><strong>{connection.label}</strong><span className="connected-badge"><Icon name="check" size={13} /> Saved</span></span><span>{connection.baseUrl || "Custom API connection"}</span></span>
              <Icon name="arrow" size={17} />
            </button>
          ))}
        </div>
      )}

      {filter === "more" && (
        <div className="integration-note">
          <Icon name="sparkles" />
          <div><strong>Credential vault</strong><span>These keys are stored securely now, but their model adapters are not yet wired into the Create screen. Use Custom for another provider or endpoint.</span></div>
        </div>
      )}

      {editing && (
        <div className="sheet-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setEditing(null)}>
          <section className="connection-sheet" role="dialog" aria-modal="true" aria-labelledby="connection-title">
            <div className="sheet-header">
              <div><span className="eyebrow">Connection</span><h2 id="connection-title">{editing.id.startsWith("custom") ? "Custom provider" : editing.label}</h2></div>
              <button className="sheet-close" onClick={() => setEditing(null)} aria-label="Close">×</button>
            </div>
            <div className="sheet-body">
              {editing.integration === "vault" && !editing.id.startsWith("custom") && <div className="inline-note">This credential will be saved in the vault. Generation support for this provider is not enabled on the Create screen yet.</div>}
              <label className="field"><span className="field-label">Display name</span><input type="text" value={label} onChange={(event) => setLabel(event.target.value)} disabled={!editing.id.startsWith("custom")} /></label>
              <label className="field"><span className="field-label"><span>API key</span>{editing.keyUrl && <a href={editing.keyUrl} target="_blank" rel="noreferrer">Get a key ↗</a>}</span><div className="secret-input"><input type={showKey ? "text" : "password"} value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder="Paste your API key" autoComplete="off" /><button type="button" onClick={() => setShowKey((value) => !value)}>{showKey ? "Hide" : "Show"}</button></div><span className="hint">The key is encrypted using your Windows account before it is saved.</span></label>
              {(editing.id === "modelark" || editing.id.startsWith("custom")) && <label className="field"><span className="field-label">Base URL</span><input type="text" value={baseUrl} onChange={(event) => setBaseUrl(event.target.value)} placeholder="https://api.example.com/v1" /></label>}
              {editing.id.startsWith("custom") && <label className="field"><span className="field-label">Model ID or notes <span className="optional">Optional</span></span><input type="text" value={modelHint} onChange={(event) => setModelHint(event.target.value)} placeholder="model-name or endpoint notes" /></label>}
              {editing.id.startsWith("custom") && <fieldset className="capability-picker"><legend>Capabilities</legend>{(["image", "video"] as MediaCapability[]).map((kind) => <button type="button" key={kind} aria-pressed={capabilities.includes(kind)} onClick={() => toggleCapability(kind)}><Icon name={kind} /> {kind === "image" ? "Image generation" : "Video generation"}</button>)}</fieldset>}
              {error && <div className="alert error" role="alert">{error}</div>}
            </div>
            <div className="sheet-footer">
              {saved.some((item) => item.id === editing.id) && <button className="btn danger" onClick={() => void removeConnection(editing.id, label)} disabled={busy}>Disconnect</button>}
              <span className="sheet-spacer" />
              <button className="btn" onClick={() => setEditing(null)}>Cancel</button>
              <button className="btn primary compact" onClick={() => void saveConnection()} disabled={busy || !apiKey.trim() || !label.trim()}>{busy ? "Saving…" : "Save connection"}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
