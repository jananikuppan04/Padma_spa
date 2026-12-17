"use client";

import {
  buildWhatsAppUrl,
  formatServicePriceRange,
  formatWorkingHoursSummary,
} from "@padma/shared";
import {
  Clock3,
  Heart,
  LogOut,
  MapPin,
  MessageCircle,
  Phone,
  RotateCcw,
  Sparkles,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { FormEvent, useState } from "react";
import { useCustomerApp } from "@/components/customer-context";
import { customerStore } from "@/lib/store";

export default function ProfilePage() {
  const {
    profile,
    setProfile,
    services,
    savedServiceIds,
    studioSettings,
    workingHours,
    replayOnboarding,
    refreshAll,
    mode,
  } = useCustomerApp();

  const [authTab, setAuthTab] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [authError, setAuthError] = useState("");
  const [authSuccess, setAuthSuccess] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  const [editNameDraft, setEditNameDraft] = useState<string | null>(null);
  const [editPhoneDraft, setEditPhoneDraft] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState("");

  const editName = editNameDraft ?? profile?.fullName ?? "";
  const editPhone = editPhoneDraft ?? profile?.phone ?? "";

  const savedServices = services.filter((s) => savedServiceIds.includes(s.id));
  const waHref = buildWhatsAppUrl(
    studioSettings.whatsappNumber,
    "Hello Padma Spa, I have a question about my beauty consultation.",
  );
  const telHref = `tel:${studioSettings.phone.replace(/\s+/g, "")}`;
  const hoursList = formatWorkingHoursSummary(workingHours);

  async function handleSignIn(e: FormEvent) {
    e.preventDefault();
    setAuthError("");
    setAuthSuccess("");
    setAuthBusy(true);
    try {
      const next = await customerStore.signInCustomer(email, password);
      setProfile(next);
      setAuthSuccess("Signed in successfully!");
      await refreshAll();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSignUp(e: FormEvent) {
    e.preventDefault();
    setAuthError("");
    setAuthSuccess("");
    setAuthBusy(true);
    try {
      const res = await customerStore.signUpCustomer({
        fullName,
        phone,
        email,
        password,
      });
      if (res.needsEmailConfirmation) {
        setAuthSuccess(res.message);
        setAuthTab("signin");
      } else if (res.profile) {
        setProfile(res.profile);
        setAuthSuccess(res.message);
        await refreshAll();
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Unable to create account.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setSaveMessage("");
    setAuthError("");
    try {
      const updated = await customerStore.updateOwnProfile({
        fullName: editName,
        phone: editPhone,
      });
      setProfile(updated);
      setSaveMessage("Profile saved.");
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Unable to update profile.");
    }
  }

  async function handleSignOut() {
    await customerStore.signOut();
    setProfile(null);
    await refreshAll();
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <span className="eyebrow">
            <UserRound size={13} /> Customer Account
          </span>
          <span className={`status-pill ${mode === "supabase" ? "status-confirmed" : "status-pending"}`}>
            {mode === "supabase" ? "Supabase Connected" : "Local Preview"}
          </span>
        </div>
        <h1 style={{ margin: "4px 0 4px", fontSize: "1.7rem" }}>My Profile</h1>
        <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--muted)" }}>
          Manage your contact details, saved services and studio info.
        </p>
      </div>

      {authSuccess && <div className="alert alert-success">{authSuccess}</div>}

      {/* Authentication or Signed-in Profile */}
      {!profile ? (
        <section className="surface-card" style={{ display: "grid", gap: 14 }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 6,
              padding: 4,
              borderRadius: 14,
              background: "var(--blush)",
            }}
          >
            <button
              type="button"
              onClick={() => {
                setAuthTab("signin");
                setAuthError("");
              }}
              style={{
                minHeight: 44,
                borderRadius: 10,
                border: 0,
                fontWeight: 700,
                cursor: "pointer",
                background: authTab === "signin" ? "var(--burgundy)" : "transparent",
                color: authTab === "signin" ? "#fff" : "var(--burgundy-deep)",
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab("signup");
                setAuthError("");
              }}
              style={{
                minHeight: 44,
                borderRadius: 10,
                border: 0,
                fontWeight: 700,
                cursor: "pointer",
                background: authTab === "signup" ? "var(--burgundy)" : "transparent",
                color: authTab === "signup" ? "#fff" : "var(--burgundy-deep)",
              }}
            >
              Create Account
            </button>
          </div>

          {authTab === "signin" ? (
            <form onSubmit={handleSignIn} style={{ display: "grid", gap: 12 }}>
              <div className="field">
                <label htmlFor="signin-email">Email Address</label>
                <input
                  id="signin-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="signin-password">Password</label>
                <input
                  id="signin-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Your password"
                  required
                />
              </div>
              {authError && <div className="alert alert-error">{authError}</div>}
              <button type="submit" className="btn btn-primary btn-full" disabled={authBusy}>
                {authBusy ? "Signing in..." : "Sign In"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleSignUp} style={{ display: "grid", gap: 12 }}>
              <div className="field">
                <label htmlFor="signup-name">Full Name</label>
                <input
                  id="signup-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your name"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="signup-phone">Phone Number</label>
                <input
                  id="signup-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="signup-email">Email Address</label>
                <input
                  id="signup-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="signup-password">Create Password</label>
                <input
                  id="signup-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  required
                />
              </div>
              {authError && <div className="alert alert-error">{authError}</div>}
              <button type="submit" className="btn btn-primary btn-full" disabled={authBusy}>
                {authBusy ? "Creating account..." : "Create Customer Account"}
              </button>
            </form>
          )}
        </section>
      ) : (
        <section className="surface-card" style={{ display: "grid", gap: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
            <div>
              <span className="eyebrow">Signed In</span>
              <h2 style={{ margin: "2px 0 0", fontSize: "1.25rem" }}>{profile.fullName || "Padma Guest"}</h2>
              <small style={{ color: "var(--muted)" }}>{profile.email}</small>
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={handleSignOut}>
              <LogOut size={15} /> Sign Out
            </button>
          </div>

          <form onSubmit={handleSaveProfile} style={{ display: "grid", gap: 10 }}>
            <div className="field">
              <label htmlFor="edit-name">Full Name</label>
              <input id="edit-name" value={editName} onChange={(e) => setEditNameDraft(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="edit-phone">Phone Number</label>
              <input id="edit-phone" type="tel" value={editPhone} onChange={(e) => setEditPhoneDraft(e.target.value)} required />
            </div>
            {saveMessage && <div className="alert alert-success">{saveMessage}</div>}
            {authError && <div className="alert alert-error">{authError}</div>}
            <button type="submit" className="btn btn-primary btn-sm">
              Save Profile Changes
            </button>
          </form>
        </section>
      )}

      {/* Saved Looks & Services */}
      <section className="surface-card" style={{ display: "grid", gap: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ margin: 0, fontSize: "1.08rem", display: "flex", alignItems: "center", gap: 7 }}>
            <Heart size={17} color="var(--rose)" /> Saved Services ({savedServices.length})
          </h3>
          <Link href="/explore" style={{ fontSize: "0.8rem", fontWeight: 700, color: "var(--wine)" }}>
            Browse →
          </Link>
        </div>
        {savedServices.length === 0 ? (
          <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--muted)" }}>
            Tap the heart icon on any service in Explore to save it here for quick booking.
          </p>
        ) : (
          <div style={{ display: "grid", gap: 8 }}>
            {savedServices.map((s) => (
              <div
                key={s.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "10px 12px",
                  borderRadius: 12,
                  background: "var(--blush)",
                  gap: 8,
                }}
              >
                <div>
                  <strong style={{ display: "block", fontSize: "0.88rem" }}>{s.name}</strong>
                  <small style={{ color: "var(--muted)" }}>~{s.duration} min · {formatServicePriceRange(s)}</small>
                </div>
                <Link href={`/book?service=${s.id}`} className="btn btn-primary btn-sm">
                  Book
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Studio Info, Hours, WhatsApp & Call */}
      <section id="studio-hours" className="surface-card" style={{ display: "grid", gap: 12 }}>
        <div>
          <span className="eyebrow">
            <Sparkles size={13} /> Studio Information
          </span>
          <h3 style={{ margin: "4px 0 4px", fontSize: "1.15rem" }}>
            {studioSettings.studioName} · {studioSettings.subtitle}
          </h3>
          <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--muted)", display: "flex", gap: 7 }}>
            <MapPin size={16} style={{ flexShrink: 0, marginTop: 2 }} color="var(--wine)" />
            <span>{studioSettings.address}</span>
          </p>
        </div>

        <div style={{ display: "grid", gap: 4, padding: "10px 12px", borderRadius: 14, background: "var(--cream)", fontSize: "0.8rem" }}>
          <strong style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--burgundy)", marginBottom: 4 }}>
            <Clock3 size={15} /> Weekly Business Hours
          </strong>
          {hoursList.map((line) => (
            <span key={line} style={{ color: "var(--muted)" }}>{line}</span>
          ))}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <a href={waHref} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm">
            <MessageCircle size={16} /> WhatsApp
          </a>
          <a href={telHref} className="btn btn-outline btn-sm">
            <Phone size={16} /> Call Studio
          </a>
        </div>

        <button type="button" className="btn btn-blush btn-sm btn-full" onClick={replayOnboarding}>
          <RotateCcw size={15} /> View Studio Welcome Tour
        </button>
      </section>
    </div>
  );
}
