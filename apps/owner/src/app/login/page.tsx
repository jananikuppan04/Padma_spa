"use client";

import { LockKeyhole, ShieldCheck } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { useOwnerApp } from "@/components/owner-context";
import { ownerStore } from "@/lib/store";

export default function OwnerLoginPage() {
  const router = useRouter();
  const { mode, setProfile, refreshAll } = useOwnerApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const isLiveSupabase = mode === "supabase";

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const prof = await ownerStore.signInOwner(email, password);
      setProfile(prof);
      await refreshAll();
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setLoading(false);
    }
  }

  async function handleLocalPreview() {
    setError("");
    setLoading(true);
    try {
      const prof = await ownerStore.enterLocalOwnerPreview();
      setProfile(prof);
      await refreshAll();
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to enter local preview.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ minHeight: "88dvh", display: "grid", placeItems: "center", paddingBlock: 16 }}>
      <div className="panel" style={{ width: "min(440px, 100%)", padding: 24, display: "grid", gap: 16 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <Image
            src="/images/padma-logo.png"
            alt="Padma Spa"
            width={132}
            height={43}
            style={{ objectFit: "contain" }}
          />
          <span
            style={{
              padding: "5px 10px",
              borderRadius: 999,
              background: "var(--plum-exec)",
              color: "var(--gold-soft)",
              fontSize: "0.7rem",
              fontWeight: 800,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
            }}
          >
            Owner Console
          </span>
        </div>

        <div>
          <span className="eyebrow">
            <LockKeyhole size={13} /> Private Studio Access
          </span>
          <h1 style={{ margin: "6px 0 6px", fontSize: "1.65rem" }}>Padma Spa Owner</h1>
          <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--muted)", lineHeight: 1.5 }}>
            Sign in with your authorized Padma Spa owner account to manage appointments, calendar blocks, services and revenue.
          </p>
          <div style={{ marginTop: 8 }}>
            <span className={`status-pill ${isLiveSupabase ? "status-confirmed" : "status-pending"}`}>
              {isLiveSupabase ? "Supabase Auth Connected" : "Local Preview Mode"}
            </span>
          </div>
        </div>

        <form onSubmit={handleLogin} style={{ display: "grid", gap: 12 }}>
          <div className="field">
            <label htmlFor="owner-email">Owner Email</label>
            <input
              id="owner-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@padmaspa.in"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="owner-password">Password</label>
            <input
              id="owner-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              required
            />
          </div>
          {error && <div className="alert alert-error">{error}</div>}
          <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
            {loading ? "Verifying Access..." : "Sign In to Owner Console"}
          </button>
        </form>

        {!isLiveSupabase && (
          <div style={{ display: "grid", gap: 10, paddingTop: 10, borderTop: "1px solid var(--line)" }}>
            <div className="alert alert-info">
              <span>
                <strong>Local Preview Mode:</strong> Live Supabase is currently unreachable or unconfigured. Use local preview to test booking sync with the Customer App.
              </span>
            </div>
            <button
              type="button"
              className="btn btn-gold btn-full"
              disabled={loading}
              onClick={handleLocalPreview}
            >
              Enter Local Owner Preview
            </button>
          </div>
        )}

        <p style={{ margin: 0, display: "flex", alignItems: "center", gap: 7, fontSize: "0.74rem", color: "var(--muted)" }}>
          <ShieldCheck size={16} color="var(--wine)" style={{ flexShrink: 0 }} />
          <span>Protected by Supabase Auth &amp; Row-Level Security (`owner`/`manager` roles only).</span>
        </p>
      </div>
    </div>
  );
}
