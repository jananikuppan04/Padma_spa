"use client";

import { STUDIO_IMAGE_PRESETS } from "@padma/shared";
import { ImagePlus, Link2 } from "lucide-react";
import Image from "next/image";
import { ChangeEvent, useState } from "react";

async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read selected image."));
    reader.onload = () => {
      const img = document.createElement("img");
      img.onerror = () => reject(new Error("Unsupported image format."));
      img.onload = () => {
        const maxSide = 900;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function PhotoPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
}) {
  const [uploadError, setUploadError] = useState("");
  const [processing, setProcessing] = useState(false);

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadError("");
    setProcessing(true);
    try {
      const dataUrl = await compressImageFile(file);
      onChange(dataUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Failed to load photo.");
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 10, padding: 12, borderRadius: 14, background: "var(--bg)", border: "1px solid var(--line)", minWidth: 0, maxWidth: "100%", overflow: "hidden" }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, minWidth: 0 }}>
        <strong style={{ fontSize: "0.82rem", color: "var(--burgundy)" }}>{label}</strong>
        <label
          style={{
            minHeight: 40,
            padding: "0 12px",
            borderRadius: 10,
            background: "var(--burgundy)",
            color: "#fff",
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            fontSize: "0.78rem",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          <ImagePlus size={15} /> {processing ? "Optimizing..." : "Upload Photo"}
          <input
            type="file"
            accept="image/*"
            onChange={handleFile}
            style={{ display: "none" }}
          />
        </label>
      </div>

      {/* Live Preview */}
      {value && (
        <div style={{ position: "relative", height: 180, width: "100%", minWidth: 0, borderRadius: 12, overflow: "hidden", border: "1px solid var(--line)", background: "var(--blush)" }}>
          <Image src={value} alt="Selected preview" fill sizes="400px" style={{ objectFit: "contain" }} />
        </div>
      )}

      {/* Studio / Home / Explore Presets */}
      <div style={{ minWidth: 0, maxWidth: "100%", overflow: "hidden" }}>
        <small style={{ display: "block", fontSize: "0.72rem", color: "var(--muted)", marginBottom: 6 }}>
          Or pick from Studio / Home / Explore photos:
        </small>
        <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4, width: "100%", maxWidth: "100%", WebkitOverflowScrolling: "touch" }}>
          {STUDIO_IMAGE_PRESETS.map((preset) => {
            const active = value === preset.url;
            return (
              <button
                key={preset.url}
                type="button"
                onClick={() => onChange(preset.url)}
                style={{
                  flex: "0 0 88px",
                  padding: 4,
                  borderRadius: 10,
                  border: active ? "2px solid var(--burgundy)" : "1px solid var(--line)",
                  background: "#fff",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                <div style={{ position: "relative", height: 52, width: "100%", borderRadius: 7, overflow: "hidden" }}>
                  <Image src={preset.url} alt={preset.label} fill sizes="90px" style={{ objectFit: "cover" }} />
                </div>
                <span style={{ display: "block", marginTop: 4, fontSize: "0.64rem", fontWeight: 700, color: "var(--ink)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {preset.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Direct URL input */}
      <div className="field" style={{ minWidth: 0 }}>
        <label htmlFor={`photo-url-${label}`} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <Link2 size={13} /> Image URL or Uploaded Photo
        </label>
        <input
          id={`photo-url-${label}`}
          value={value.startsWith("data:") ? "Uploaded photo ready (custom image)" : value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="/images/categories/makeup.jpg or https://..."
          readOnly={value.startsWith("data:")}
          style={{ minWidth: 0, width: "100%" }}
        />
        {value.startsWith("data:") && (
          <button
            type="button"
            className="btn btn-outline btn-sm btn-full"
            onClick={() => onChange(STUDIO_IMAGE_PRESETS[0].url)}
          >
            Reset to Preset Photo
          </button>
        )}
      </div>

      {uploadError && <div className="alert alert-error">{uploadError}</div>}
    </div>
  );
}
