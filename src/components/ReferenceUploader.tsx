"use client";

import { useRef, useState } from "react";
import type { GenMode } from "@/lib/models";
import type { ClientModel, UIRef } from "./types";

const IMAGE_MIME = ["image/jpeg", "image/png", "image/webp"];
const VIDEO_MIME = ["video/mp4", "video/quicktime"];
const AUDIO_MIME = ["audio/mpeg", "audio/wav", "audio/x-wav"];

const MAX_IMAGE_BYTES = 30 * 1024 * 1024;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const MAX_AUDIO_BYTES = 15 * 1024 * 1024;

function kindOf(mime: string): UIRef["kind"] | null {
  if (IMAGE_MIME.includes(mime)) return "image";
  if (VIDEO_MIME.includes(mime)) return "video";
  if (AUDIO_MIME.includes(mime)) return "audio";
  return null;
}

function readAsDataUri(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.onerror = () => reject(new Error(`Could not read ${file.name}`));
    fr.readAsDataURL(file);
  });
}

function fmtSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function ReferenceUploader({
  mode,
  model,
  refs,
  onChange,
}: {
  mode: GenMode;
  model: ClientModel;
  refs: UIRef[];
  onChange: (refs: UIRef[]) => void;
}) {
  const [over, setOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  if (mode === "text-to-video") return null;

  const accept =
    mode === "image-to-video"
      ? IMAGE_MIME.join(",")
      : [
          ...IMAGE_MIME,
          ...(model.maxReferenceVideos > 0 ? VIDEO_MIME : []),
          ...(model.maxReferenceAudio > 0 ? AUDIO_MIME : []),
        ].join(",");

  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);

    const next = [...refs];
    const problems: string[] = [];

    for (const file of Array.from(files)) {
      const kind = kindOf(file.type);
      if (!kind) {
        problems.push(`${file.name}: unsupported type (${file.type || "unknown"}).`);
        continue;
      }
      if (mode === "image-to-video" && kind !== "image") {
        problems.push(`${file.name}: image-to-video accepts images only.`);
        continue;
      }
      if (kind === "video" && model.maxReferenceVideos === 0) {
        problems.push(`${file.name}: ${model.name} does not accept reference videos.`);
        continue;
      }
      if (kind === "audio" && model.maxReferenceAudio === 0) {
        problems.push(`${file.name}: ${model.name} does not accept reference audio.`);
        continue;
      }

      const cap =
        kind === "image" ? MAX_IMAGE_BYTES : kind === "video" ? MAX_VIDEO_BYTES : MAX_AUDIO_BYTES;
      if (file.size > cap) {
        problems.push(`${file.name}: ${fmtSize(file.size)} exceeds the ${fmtSize(cap)} limit.`);
        continue;
      }

      const countOfKind = next.filter((r) => r.kind === kind).length;
      const limit =
        mode === "image-to-video"
          ? model.supportsEndFrame
            ? 2
            : 1
          : kind === "image"
            ? model.maxReferenceImages
            : kind === "video"
              ? model.maxReferenceVideos
              : model.maxReferenceAudio;
      if (countOfKind >= limit) {
        problems.push(`Reached the limit of ${limit} ${kind} file(s) for this mode.`);
        continue;
      }

      try {
        const dataUri = await readAsDataUri(file);
        // In image-to-video the first upload is the start frame and a second
        // becomes the end frame, which is what people almost always want.
        const role: UIRef["role"] =
          mode === "image-to-video"
            ? next.some((r) => r.role === "first_frame")
              ? "last_frame"
              : "first_frame"
            : "reference_image";
        next.push({
          localId: crypto.randomUUID(),
          kind,
          dataUri,
          name: file.name,
          size: file.size,
          role,
        });
      } catch (e) {
        problems.push(e instanceof Error ? e.message : String(e));
      }
    }

    onChange(next);
    if (problems.length) setError(problems.join(" "));
    if (inputRef.current) inputRef.current.value = "";
  }

  function setRole(localId: string, role: UIRef["role"]) {
    onChange(
      refs.map((r) =>
        r.localId === localId
          ? { ...r, role }
          : // Only one frame can hold each role in image-to-video.
            mode === "image-to-video" && r.role === role
            ? { ...r, role: role === "first_frame" ? "last_frame" : "first_frame" }
            : r,
      ),
    );
  }

  const imageCount = refs.filter((r) => r.kind === "image").length;
  const limitLabel =
    mode === "image-to-video"
      ? `Start frame${model.supportsEndFrame ? " + optional end frame" : ""}`
      : `Up to ${model.maxReferenceImages} images` +
        (model.maxReferenceVideos ? `, ${model.maxReferenceVideos} videos` : "") +
        (model.maxReferenceAudio ? `, ${model.maxReferenceAudio} audio` : "");

  return (
    <div className="section">
      <div className="row-between" style={{ marginBottom: 8 }}>
        <h4 className="section-title" style={{ margin: 0 }}>
          References
        </h4>
        <span className="hint" style={{ marginTop: 0 }}>
          {limitLabel}
        </span>
      </div>

      {error && (
        <div className="alert error" role="alert">
          {error}
        </div>
      )}

      <div
        className={`dropzone${over ? " over" : ""}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void addFiles(e.dataTransfer.files);
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
        }}
      >
        Drop files here or click to browse
        <div className="hint" style={{ marginTop: 4 }}>
          {mode === "image-to-video"
            ? "JPEG, PNG or WebP up to 30 MB"
            : "Images (30 MB), video (50 MB), audio (15 MB)"}
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple
        hidden
        onChange={(e) => void addFiles(e.target.files)}
      />

      {refs.length > 0 && (
        <div className="ref-list">
          {refs.map((r, i) => (
            <div className="ref-item" key={r.localId}>
              {r.kind === "image" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="ref-thumb" src={r.dataUri} alt={r.name} />
              ) : (
                <div className="ref-thumb placeholder">{r.kind === "video" ? "▶" : "♪"}</div>
              )}
              <div className="ref-meta">
                <div className="ref-name" title={r.name}>
                  {r.name}
                </div>
                <div className="ref-sub">
                  {mode === "reference-to-video" && r.kind === "image" ? `@${i + 1} · ` : ""}
                  {r.kind} · {fmtSize(r.size)}
                </div>
              </div>
              {mode === "image-to-video" && r.kind === "image" && (
                <select
                  value={r.role}
                  onChange={(e) => setRole(r.localId, e.target.value as UIRef["role"])}
                  aria-label={`Role for ${r.name}`}
                >
                  <option value="first_frame">Start</option>
                  {model.supportsEndFrame && <option value="last_frame">End</option>}
                </select>
              )}
              <button
                className="icon-btn"
                onClick={() => onChange(refs.filter((x) => x.localId !== r.localId))}
                aria-label={`Remove ${r.name}`}
                title="Remove"
              >
                &times;
              </button>
            </div>
          ))}
        </div>
      )}

      {mode === "reference-to-video" && imageCount > 0 && (
        <div className="hint">
          Refer to these in your prompt as @1, @2 ... in the order shown.
        </div>
      )}
    </div>
  );
}
