"use client";

import {
  ACTIVE_BOOKING_STATUSES,
  buildWhatsAppUrl,
  formatInr,
  getTodayIndiaDate,
  type Booking,
  type BookingStatus,
  type PaymentMethod,
  type PaymentType,
} from "@padma/shared";
import {
  CalendarCheck2,
  Check,
  Clock3,
  IndianRupee,
  MessageCircle,
  Phone,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import { FormEvent, useMemo, useState } from "react";
import { useOwnerApp } from "@/components/owner-context";
import { ownerStore } from "@/lib/store";

const STATUS_OPTIONS: BookingStatus[] = [
  "pending",
  "confirmed",
  "checked_in",
  "in_service",
  "completed",
  "cancelled",
  "no_show",
];

export default function OwnerDashboardPage() {
  const { bookings, transactions, loading, refreshAll, mode } = useOwnerApp();
  const [filter, setFilter] = useState<"all" | "today" | "pending" | "active">("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [payTarget, setPayTarget] = useState<Booking | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethod>("upi");
  const [payType, setPayType] = useState<PaymentType>("settlement");
  const [payNote, setPayNote] = useState("");

  const today = getTodayIndiaDate();

  const stats = useMemo(() => {
    const todayCount = bookings.filter(
      (b) => b.date === today && ACTIVE_BOOKING_STATUSES.includes(b.status),
    ).length;
    const pendingCount = bookings.filter((b) => b.status === "pending").length;
    const activeCount = bookings.filter((b) => ACTIVE_BOOKING_STATUSES.includes(b.status)).length;
    const recordedRevenue = transactions.reduce(
      (sum, tx) => sum + (tx.paymentType === "refund" ? -tx.amount : tx.amount),
      0,
    );
    return { todayCount, pendingCount, activeCount, recordedRevenue };
  }, [bookings, transactions, today]);

  const filteredBookings = useMemo(() => {
    if (filter === "today") return bookings.filter((b) => b.date === today);
    if (filter === "pending") return bookings.filter((b) => b.status === "pending");
    if (filter === "active") return bookings.filter((b) => ACTIVE_BOOKING_STATUSES.includes(b.status));
    return bookings;
  }, [bookings, filter, today]);

  async function changeStatus(id: string, nextStatus: BookingStatus) {
    setError("");
    setBusyId(id);
    try {
      await ownerStore.updateBookingStatus(id, nextStatus);
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update status.");
    } finally {
      setBusyId(null);
    }
  }

  async function submitPayment(e: FormEvent) {
    e.preventDefault();
    if (!payTarget) return;
    setError("");
    try {
      await ownerStore.recordTransaction({
        bookingId: payTarget.id,
        amount: Number(payAmount),
        paymentMethod: payMethod,
        paymentType: payType,
        referenceNote: payNote,
      });
      setPayTarget(null);
      setPayAmount("");
      setPayNote("");
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to record payment.");
    }
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
        <div>
          <span className="eyebrow">
            <Sparkles size={13} /> {mode === "supabase" ? "Live Supabase" : "Local Sync Mode"}
          </span>
          <h1 style={{ margin: "4px 0 4px", fontSize: "1.65rem" }}>Good day, Padma.</h1>
          <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--muted)" }}>
            Today ({today}) · Single-artist schedule &amp; booking queue.
          </p>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => void refreshAll()}>
          <RefreshCw size={15} className={loading ? "spin" : ""} /> Refresh
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {/* KPI Grid */}
      <div className="kpi-grid">
        <article className="kpi-card">
          <span><CalendarCheck2 size={15} color="var(--wine)" /> Today&apos;s Visits</span>
          <strong>{stats.todayCount}</strong>
        </article>
        <article className="kpi-card">
          <span><Clock3 size={15} color="var(--warning)" /> Pending Confirm</span>
          <strong>{stats.pendingCount}</strong>
        </article>
        <article className="kpi-card">
          <span><Check size={15} color="var(--success)" /> Active Upcoming</span>
          <strong>{stats.activeCount}</strong>
        </article>
        <article className="kpi-card">
          <span><IndianRupee size={15} color="var(--gold)" /> Recorded Revenue</span>
          <strong>{formatInr(stats.recordedRevenue)}</strong>
        </article>
      </div>

      {/* Filter Chips */}
      <div className="chips-scroll" role="group" aria-label="Booking queue filter">
        {(
          [
            ["all", `All (${bookings.length})`],
            ["today", `Today (${bookings.filter((b) => b.date === today).length})`],
            ["pending", `Pending (${stats.pendingCount})`],
            ["active", `Active (${stats.activeCount})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`chip-btn ${filter === key ? "active" : ""}`}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Appointment Queue */}
      <section style={{ display: "grid", gap: 10 }}>
        {filteredBookings.length === 0 ? (
          <div className="panel" style={{ textAlign: "center", padding: 28 }}>
            <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.9rem" }}>
              No appointments in this view yet. Customer bookings from localhost:3000 appear here automatically.
            </p>
          </div>
        ) : (
          filteredBookings.map((booking) => {
            const waHref = buildWhatsAppUrl(
              booking.phone,
              `Hello ${booking.customerName}, this is Padma Spa regarding your booking ${booking.reference} on ${booking.date} at ${booking.time}.`,
            );
            return (
              <article key={booking.id} className="panel" style={{ display: "grid", gap: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <div>
                    <span style={{ fontSize: "0.72rem", fontWeight: 800, color: "var(--wine)" }}>
                      {booking.reference} · {booking.date} · {booking.time}
                    </span>
                    <h2 style={{ margin: "3px 0 2px", fontSize: "1.12rem" }}>{booking.customerName}</h2>
                    <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--muted)" }}>
                      {booking.serviceName} ({booking.duration} min) · {formatInr(booking.total)}
                    </p>
                  </div>
                  <span className={`status-pill status-${booking.status}`}>
                    {booking.status.replace("_", " ")}
                  </span>
                </div>

                {booking.notes && (
                  <div style={{ padding: "8px 10px", borderRadius: 10, background: "var(--blush)", fontSize: "0.78rem", color: "var(--ink)" }}>
                    <strong>Note:</strong> {booking.notes}
                  </div>
                )}

                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                  <a href={`tel:${booking.phone.replace(/\s+/g, "")}`} className="btn btn-outline btn-sm">
                    <Phone size={14} /> {booking.phone}
                  </a>
                  <a href={waHref} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">
                    <MessageCircle size={14} /> WhatsApp
                  </a>
                  <button
                    type="button"
                    className="btn btn-gold btn-sm"
                    onClick={() => {
                      setPayTarget(booking);
                      setPayAmount(String(booking.total));
                    }}
                  >
                    <IndianRupee size={14} /> Record Payment ({booking.paymentStatus})
                  </button>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, paddingTop: 8, borderTop: "1px solid var(--line)", alignItems: "center" }}>
                  {booking.status === "pending" && (
                    <button
                      type="button"
                      disabled={busyId === booking.id}
                      className="btn btn-success btn-sm"
                      onClick={() => void changeStatus(booking.id, "confirmed")}
                    >
                      <Check size={14} /> Confirm
                    </button>
                  )}
                  {booking.status === "confirmed" && (
                    <button
                      type="button"
                      disabled={busyId === booking.id}
                      className="btn btn-primary btn-sm"
                      onClick={() => void changeStatus(booking.id, "checked_in")}
                    >
                      Check In
                    </button>
                  )}
                  {booking.status === "checked_in" && (
                    <button
                      type="button"
                      disabled={busyId === booking.id}
                      className="btn btn-primary btn-sm"
                      onClick={() => void changeStatus(booking.id, "in_service")}
                    >
                      Start Service
                    </button>
                  )}
                  {booking.status === "in_service" && (
                    <button
                      type="button"
                      disabled={busyId === booking.id}
                      className="btn btn-success btn-sm"
                      onClick={() => void changeStatus(booking.id, "completed")}
                    >
                      Complete
                    </button>
                  )}
                  {ACTIVE_BOOKING_STATUSES.includes(booking.status) && (
                    <button
                      type="button"
                      disabled={busyId === booking.id}
                      className="btn btn-danger btn-sm"
                      onClick={() => void changeStatus(booking.id, "cancelled")}
                    >
                      <X size={14} /> Cancel
                    </button>
                  )}
                  <select
                    aria-label={`Status for ${booking.customerName}`}
                    value={booking.status}
                    disabled={busyId === booking.id}
                    onChange={(e) => void changeStatus(booking.id, e.target.value as BookingStatus)}
                    style={{
                      marginLeft: "auto",
                      minHeight: 44,
                      padding: "0 10px",
                      borderRadius: 10,
                      border: "1px solid var(--line)",
                      background: "#fff",
                      fontSize: "0.8rem",
                      fontWeight: 700,
                      textTransform: "capitalize",
                    }}
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st.replace("_", " ")}
                      </option>
                    ))}
                  </select>
                </div>
              </article>
            );
          })
        )}
      </section>

      {/* Record Payment Modal */}
      {payTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Record Studio Payment"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 100,
            background: "rgba(45, 11, 31, 0.55)",
            display: "grid",
            placeItems: "center",
            padding: 16,
          }}
        >
          <div className="panel" style={{ width: "min(420px, 100%)", display: "grid", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0 }}>Record Payment Received</h3>
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                style={{ minWidth: 40, minHeight: 40, borderRadius: 10, border: "1px solid var(--line)", background: "#fff", cursor: "pointer" }}
              >
                <X size={16} />
              </button>
            </div>
            <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--muted)" }}>
              {payTarget.reference} · {payTarget.customerName} ({payTarget.serviceName})
            </p>
            <form onSubmit={submitPayment} style={{ display: "grid", gap: 10 }}>
              <div className="field">
                <label htmlFor="tx-amount">Amount (INR)</label>
                <input
                  id="tx-amount"
                  type="number"
                  min={1}
                  step="1"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="tx-method">Payment Method</label>
                <select id="tx-method" value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}>
                  <option value="upi">UPI</option>
                  <option value="cash">Cash</option>
                  <option value="card">Card</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="razorpay">Razorpay</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="tx-type">Payment Type</label>
                <select id="tx-type" value={payType} onChange={(e) => setPayType(e.target.value as PaymentType)}>
                  <option value="settlement">Full / Balance Settlement</option>
                  <option value="deposit">Advance Deposit</option>
                  <option value="refund">Refund</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="tx-note">Reference / Receipt Note (Optional)</label>
                <input
                  id="tx-note"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="UPI ref or studio receipt note"
                />
              </div>
              <button type="submit" className="btn btn-primary btn-full">
                Save Recorded Transaction
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
