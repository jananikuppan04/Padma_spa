"use client";

import { type StudioSettings, type WorkingHour } from "@padma/shared";
import { Bell, Check, Clock3, Settings } from "lucide-react";
import { FormEvent, useState } from "react";
import { useOwnerApp } from "@/components/owner-context";
import { ownerStore } from "@/lib/store";

export default function OwnerSettingsPage() {
  const { studioSettings, workingHours, refreshAll } = useOwnerApp();
  const [formDraft, setFormDraft] = useState<StudioSettings | null>(null);
  const [hoursDraft, setHoursDraft] = useState<WorkingHour[] | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingHours, setSavingHours] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const form = formDraft ?? studioSettings;
  const hours = hoursDraft ?? workingHours;

  const setForm = (next: StudioSettings) => setFormDraft(next);
  const setHours = (next: WorkingHour[]) => setHoursDraft(next);

  async function saveBusinessInfo(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    setError("");
    setSavingSettings(true);
    try {
      await ownerStore.updateStudioSettings(form);
      await refreshAll();
      setMessage("Studio settings updated and synced to Customer App.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save settings.");
    } finally {
      setSavingSettings(false);
    }
  }

  async function saveHourRow(row: WorkingHour) {
    setMessage("");
    setError("");
    setSavingHours(true);
    try {
      await ownerStore.updateWorkingHour(row.isoDay, {
        opensAt: row.opensAt,
        closesAt: row.closesAt,
        isClosed: row.isClosed,
      });
      await refreshAll();
      setMessage(`${row.dayLabel} hours saved.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update hours.");
    } finally {
      setSavingHours(false);
    }
  }

  async function enablePushAlerts() {
    if (typeof window !== "undefined" && "Notification" in window) {
      const perm = await Notification.requestPermission();
      if (perm === "granted") {
        setMessage("Browser booking notifications enabled.");
      } else {
        setError("Notification permission was not granted by the browser.");
      }
    }
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div>
        <span className="eyebrow">
          <Settings size={13} /> Studio Configuration
        </span>
        <h1 style={{ margin: "4px 0 4px", fontSize: "1.65rem" }}>Business Settings</h1>
        <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--muted)" }}>
          Keep contact info, WhatsApp number, announcement banner and opening hours up to date across both apps.
        </p>
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {/* Studio Profile */}
      <section className="panel" style={{ display: "grid", gap: 12 }}>
        <h2 style={{ margin: 0, fontSize: "1.18rem" }}>Studio Identity &amp; Contact</h2>
        <form onSubmit={saveBusinessInfo} style={{ display: "grid", gap: 10 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div className="field">
              <label htmlFor="set-name">Studio Name</label>
              <input
                id="set-name"
                value={form.studioName}
                onChange={(e) => setForm({ ...form, studioName: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="set-sub">Subtitle</label>
              <input
                id="set-sub"
                value={form.subtitle}
                onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="set-tagline">Tagline</label>
            <input
              id="set-tagline"
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="set-notice">Customer Home Notice Banner</label>
            <input
              id="set-notice"
              value={form.bookingNotice}
              onChange={(e) => setForm({ ...form, bookingNotice: e.target.value })}
              required
            />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div className="field">
              <label htmlFor="set-phone">Studio Phone</label>
              <input
                id="set-phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="set-wa">WhatsApp Digits (91...)</label>
              <input
                id="set-wa"
                value={form.whatsappNumber}
                onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="set-addr">Address</label>
            <textarea
              id="set-addr"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={savingSettings}>
            <Check size={16} /> {savingSettings ? "Saving..." : "Save Studio Settings"}
          </button>
        </form>
      </section>

      {/* Weekly Working Hours */}
      <section className="panel" style={{ display: "grid", gap: 12 }}>
        <div>
          <span className="eyebrow">
            <Clock3 size={13} /> Recurring Schedule
          </span>
          <h2 style={{ margin: "4px 0 4px", fontSize: "1.18rem" }}>Weekly Opening Hours</h2>
          <p style={{ margin: 0, fontSize: "0.8rem", color: "var(--muted)" }}>
            Available time slots in the Customer App are generated dynamically from these hours.
          </p>
        </div>

        <div style={{ display: "grid", gap: 10 }}>
          {hours.map((row) => (
            <div
              key={row.isoDay}
              style={{
                padding: 12,
                borderRadius: 14,
                background: "var(--bg)",
                display: "grid",
                gap: 8,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong>{row.dayLabel}</strong>
                <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.82rem", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={row.isClosed}
                    onChange={(e) => {
                      const next = hours.map((h) =>
                        h.isoDay === row.isoDay ? { ...h, isClosed: e.target.checked } : h,
                      );
                      setHours(next);
                    }}
                  />
                  Closed
                </label>
              </div>
              {!row.isClosed && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <div className="field">
                    <label htmlFor={`open-${row.isoDay}`}>Opens</label>
                    <input
                      id={`open-${row.isoDay}`}
                      type="time"
                      value={row.opensAt}
                      onChange={(e) =>
                        setHours(
                          hours.map((h) =>
                            h.isoDay === row.isoDay ? { ...h, opensAt: e.target.value } : h,
                          ),
                        )
                      }
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`close-${row.isoDay}`}>Closes</label>
                    <input
                      id={`close-${row.isoDay}`}
                      type="time"
                      value={row.closesAt}
                      onChange={(e) =>
                        setHours(
                          hours.map((h) =>
                            h.isoDay === row.isoDay ? { ...h, closesAt: e.target.value } : h,
                          ),
                        )
                      }
                    />
                  </div>
                </div>
              )}
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={savingHours}
                onClick={() => void saveHourRow(row)}
              >
                Save {row.dayLabel}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Real-time Notification Preferences */}
      <section className="panel" style={{ display: "grid", gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: "1.12rem" }}>Real-Time Booking Alerts</h2>
        <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--muted)" }}>
          In-app live updates run automatically. Enable browser notifications to get an OS alert when a customer books.
        </p>
        <button type="button" className="btn btn-gold btn-sm" onClick={enablePushAlerts}>
          <Bell size={16} /> Enable Browser Notifications
        </button>
      </section>
    </div>
  );
}
