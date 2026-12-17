"use client";

import { buildWhatsAppUrl, type Booking } from "@padma/shared";
import {
  CalendarDays,
  CheckCircle2,
  Gift,
  MapPin,
  MessageCircle,
  Search,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { FormEvent, useState } from "react";
import { useCustomerApp } from "@/components/customer-context";
import { BookingListSkeleton } from "@/components/skeleton-cards";
import { customerStore } from "@/lib/store";

const STATUS_TIMELINE = ["pending", "confirmed", "checked_in", "in_service", "completed"] as const;

function BookingCard({ booking, whatsappNumber }: { booking: Booking; whatsappNumber: string }) {
  const isCancelled = booking.status === "cancelled" || booking.status === "no_show";
  const currentIdx = STATUS_TIMELINE.indexOf(booking.status as typeof STATUS_TIMELINE[number]);

  const waHref = buildWhatsAppUrl(
    whatsappNumber,
    `Hello Padma Spa, checking on my booking ${booking.reference} (${booking.serviceName} · ${booking.programType} on ${booking.date}).`,
  );

  return (
    <article className="surface-card" style={{ display: "grid", gap: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
        <div>
          <span style={{ fontSize: "0.72rem", fontWeight: 800, color: "var(--wine)" }}>
            {booking.reference} · {booking.programType}
          </span>
          <h3 style={{ margin: "2px 0 0", fontSize: "1.08rem" }}>{booking.serviceName}</h3>
        </div>
        <span className={`status-pill status-${booking.status}`}>
          {booking.status.replace("_", " ")}
        </span>
      </div>

      <div style={{ fontSize: "0.82rem", color: "var(--muted)", display: "grid", gap: 4 }}>
        <span>{booking.date} · {booking.preferredSession}</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <MapPin size={14} color="var(--wine)" />
          {booking.venueType === "on_location"
            ? `On-Location: ${booking.venueAddress || "Venue / Mall / Hall"}`
            : "Straight at Padma Spa Studio"}
        </span>
        <span>Est. Price Range: <strong style={{ color: "var(--burgundy)" }}>{booking.priceRangeLabel}</strong></span>
      </div>

      {!isCancelled && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 4, paddingTop: 4 }}>
          {STATUS_TIMELINE.map((st, idx) => {
            const done = currentIdx >= idx;
            return (
              <div key={st} style={{ display: "grid", gap: 4, textAlign: "center" }}>
                <div
                  style={{
                    height: 5,
                    borderRadius: 99,
                    background: done ? "var(--burgundy)" : "var(--line)",
                  }}
                />
                <span style={{ fontSize: "0.62rem", fontWeight: done ? 700 : 500, color: done ? "var(--burgundy)" : "var(--muted)", textTransform: "capitalize" }}>
                  {st.replace("_", " ")}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, paddingTop: 4 }}>
        <span style={{ fontSize: "0.75rem", color: "var(--muted)" }}>
          With {booking.staffName}
        </span>
        <a href={waHref} target="_blank" rel="noreferrer" className="btn btn-whatsapp btn-sm">
          <MessageCircle size={15} /> WhatsApp
        </a>
      </div>
    </article>
  );
}

export default function RewardsAndAppointmentsPage() {
  const { myBookings, profile, studioSettings, loading } = useCustomerApp();
  const [lookupRef, setLookupRef] = useState("");
  const [lookupPhone, setLookupPhone] = useState("");
  const [lookupResult, setLookupResult] = useState<Booking | null>(null);
  const [lookupError, setLookupError] = useState("");
  const [lookingUp, setLookingUp] = useState(false);

  const completedCount = myBookings.filter((b) => b.status === "completed").length;
  const recordedPoints = profile?.glowPoints ?? 0;

  async function handleLookup(e: FormEvent) {
    e.preventDefault();
    setLookupError("");
    setLookupResult(null);
    setLookingUp(true);
    try {
      const found = await customerStore.lookupBookingByReference(lookupRef, lookupPhone);
      if (!found) {
        setLookupError("No matching booking was found for that reference and phone number.");
      } else {
        setLookupResult(found);
      }
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : "Unable to check booking.");
    } finally {
      setLookingUp(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <div>
        <span className="eyebrow">
          <Gift size={13} /> Glow Rewards &amp; Requests
        </span>
        <h1 style={{ margin: "4px 0 4px", fontSize: "1.7rem" }}>Rewards &amp; Appointments</h1>
        <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--muted)" }}>
          Track your studio &amp; venue booking requests in real time.
        </p>
      </div>

      {/* Honest Glow Card */}
      <section
        className="surface-card"
        style={{
          background: "linear-gradient(145deg, var(--burgundy-deep), var(--burgundy))",
          color: "#fffaf3",
          borderColor: "transparent",
          display: "grid",
          gap: 10,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: "0.72rem", fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: "#e6c173" }}>
            Padma Glow Member
          </span>
          <Sparkles size={18} color="#e6c173" />
        </div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
          <strong style={{ fontFamily: "Georgia, serif", fontSize: "2.1rem", fontWeight: 600 }}>
            {recordedPoints}
          </strong>
          <span style={{ fontSize: "0.84rem", color: "#f3dce4" }}>recorded glow points</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.78rem", color: "#e8cdd7" }}>
          <span>Completed visits: <strong>{completedCount}</strong></span>
          <span>Total tracked requests: <strong>{myBookings.length}</strong></span>
        </div>
        {!profile && (
          <Link href="/profile" className="btn btn-gold btn-sm" style={{ marginTop: 4 }}>
            Sign in to sync your profile &amp; rewards
          </Link>
        )}
      </section>

      {/* My Appointments */}
      <section style={{ display: "grid", gap: 10 }}>
        <div className="section-header" style={{ marginBottom: 0 }}>
          <h2>My Appointments</h2>
          <Link href="/book" className="section-link">
            New request →
          </Link>
        </div>

        {loading ? (
          <BookingListSkeleton />
        ) : myBookings.length === 0 ? (
          <div className="surface-card" style={{ textAlign: "center", padding: 24, display: "grid", gap: 10 }}>
            <CalendarDays size={28} color="var(--wine)" style={{ marginInline: "auto" }} />
            <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--muted)" }}>
              No booking requests linked to this device or account yet.
            </p>
            <Link href="/book" className="btn btn-primary btn-sm" style={{ marginInline: "auto" }}>
              Send Booking Request
            </Link>
          </div>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            {myBookings.map((booking) => (
              <BookingCard
                key={booking.id}
                booking={booking}
                whatsappNumber={studioSettings.whatsappNumber}
              />
            ))}
          </div>
        )}
      </section>

      {/* Guest Reference Lookup */}
      <section className="surface-card" style={{ display: "grid", gap: 12 }}>
        <div>
          <span className="eyebrow">
            <Search size={13} /> Track Any Request
          </span>
          <h3 style={{ margin: "4px 0 4px", fontSize: "1.12rem" }}>Lookup by Reference</h3>
          <p style={{ margin: 0, fontSize: "0.8rem", color: "var(--muted)" }}>
            Booked without signing in? Enter your booking reference and phone number to check status.
          </p>
        </div>

        <form onSubmit={handleLookup} style={{ display: "grid", gap: 10 }}>
          <div className="field">
            <label htmlFor="lookup-ref">Booking Reference</label>
            <input
              id="lookup-ref"
              value={lookupRef}
              onChange={(e) => setLookupRef(e.target.value)}
              placeholder="PAD-XXXXXX"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="lookup-phone">Phone Number</label>
            <input
              id="lookup-phone"
              type="tel"
              value={lookupPhone}
              onChange={(e) => setLookupPhone(e.target.value)}
              placeholder="10-digit mobile number"
              required
            />
          </div>
          <button type="submit" className="btn btn-outline btn-full" disabled={lookingUp}>
            {lookingUp ? "Checking..." : "Check Booking Status"}
          </button>
        </form>

        {lookupError && <div className="alert alert-error">{lookupError}</div>}
        {lookupResult && (
          <div style={{ display: "grid", gap: 8 }}>
            <div className="alert alert-success">
              <CheckCircle2 size={17} style={{ flexShrink: 0 }} />
              <span>Request found! Current status updates live with Padma&apos;s console.</span>
            </div>
            <BookingCard booking={lookupResult} whatsappNumber={studioSettings.whatsappNumber} />
          </div>
        )}
      </section>
    </div>
  );
}
