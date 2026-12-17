"use client";

import {
  ACTIVE_BOOKING_STATUSES,
  getTodayIndiaDate,
  type BookingStatus,
} from "@padma/shared";
import { Ban, CalendarDays, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { FormEvent, useMemo, useState } from "react";
import { useOwnerApp } from "@/components/owner-context";
import { ownerStore } from "@/lib/store";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function OwnerCalendarPage() {
  const { bookings, blockedDates, refreshAll } = useOwnerApp();
  const today = getTodayIndiaDate();
  const [selectedDate, setSelectedDate] = useState(today);
  const [monthCursor, setMonthCursor] = useState(() => {
    const [y, m] = today.split("-").map(Number);
    return { year: y, month: m }; // 1..12
  });

  const [blockDateInput, setBlockDateInput] = useState(today);
  const [blockReason, setBlockReason] = useState("Studio closed");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const monthCells = useMemo(() => {
    const first = new Date(monthCursor.year, monthCursor.month - 1, 1);
    const daysInMonth = new Date(monthCursor.year, monthCursor.month, 0).getDate();
    const startOffset = (first.getDay() + 6) % 7; // Monday=0
    const cells: Array<{ date?: string; day?: number }> = [];
    for (let i = 0; i < startOffset; i++) cells.push({});
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${monthCursor.year}-${String(monthCursor.month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ date: dateStr, day: d });
    }
    return cells;
  }, [monthCursor]);

  const monthLabel = new Date(monthCursor.year, monthCursor.month - 1, 1).toLocaleDateString(
    "en-IN",
    { month: "long", year: "numeric" },
  );

  const selectedDayBookings = useMemo(
    () => bookings.filter((b) => b.date === selectedDate),
    [bookings, selectedDate],
  );

  const selectedDayBlock = useMemo(
    () => blockedDates.find((d) => d.date === selectedDate),
    [blockedDates, selectedDate],
  );

  function shiftMonth(delta: number) {
    setMonthCursor((prev) => {
      const d = new Date(prev.year, prev.month - 1 + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() + 1 };
    });
  }

  async function handleBlockDate(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await ownerStore.addBlockedDate({ date: blockDateInput, reason: blockReason });
      setSelectedDate(blockDateInput);
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to block date.");
    } finally {
      setBusy(false);
    }
  }

  async function handleUnblock(id: string) {
    setError("");
    await ownerStore.removeBlockedDate(id);
    await refreshAll();
  }

  async function updateStatus(id: string, status: BookingStatus) {
    await ownerStore.updateBookingStatus(id, status);
    await refreshAll();
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div>
        <span className="eyebrow">
          <CalendarDays size={13} /> Schedule &amp; Availability
        </span>
        <h1 style={{ margin: "4px 0 4px", fontSize: "1.65rem" }}>Appointment Calendar</h1>
        <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--muted)" }}>
          View daily appointments, block leave/outstation dates, or reopen days for booking.
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {/* Monthly Calendar */}
      <section className="panel" style={{ display: "grid", gap: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => shiftMonth(-1)} aria-label="Previous month">
            <ChevronLeft size={16} />
          </button>
          <strong style={{ fontFamily: "Georgia, serif", fontSize: "1.1rem" }}>{monthLabel}</strong>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => shiftMonth(1)} aria-label="Next month">
            <ChevronRight size={16} />
          </button>
        </div>

        <div className="cal-grid">
          {WEEKDAYS.map((wd) => (
            <div key={wd} style={{ textAlign: "center", fontSize: "0.7rem", fontWeight: 800, color: "var(--muted)", paddingBottom: 4 }}>
              {wd}
            </div>
          ))}
          {monthCells.map((cell, idx) => {
            if (!cell.date) return <div key={`empty-${idx}`} />;
            const dateStr = cell.date;
            const isSelected = dateStr === selectedDate;
            const isBlocked = blockedDates.some((b) => b.date === dateStr);
            const activeCount = bookings.filter(
              (b) => b.date === dateStr && ACTIVE_BOOKING_STATUSES.includes(b.status),
            ).length;

            return (
              <button
                key={dateStr}
                type="button"
                className={`cal-day-btn ${isSelected ? "selected" : ""} ${isBlocked && !isSelected ? "blocked" : ""}`}
                onClick={() => {
                  setSelectedDate(dateStr);
                  setBlockDateInput(dateStr);
                }}
              >
                <span>{cell.day}</span>
                {(activeCount > 0 || isBlocked) && (
                  <span className="cal-dots">
                    {isBlocked ? (
                      <Ban size={10} />
                    ) : (
                      Array.from({ length: Math.min(3, activeCount) }).map((_, i) => (
                        <span key={i} className="cal-dot" />
                      ))
                    )}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected Day Schedule */}
      <section className="panel" style={{ display: "grid", gap: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <div>
            <span className="eyebrow">Selected Day</span>
            <h2 style={{ margin: "2px 0 0", fontSize: "1.2rem" }}>{selectedDate}</h2>
          </div>
          {selectedDayBlock && (
            <button
              type="button"
              className="btn btn-success btn-sm"
              onClick={() => void handleUnblock(selectedDayBlock.id)}
            >
              Reopen Date
            </button>
          )}
        </div>

        {selectedDayBlock && (
          <div className="alert alert-error">
            <Ban size={17} style={{ flexShrink: 0 }} />
            <span>Date is blocked: <strong>{selectedDayBlock.reason}</strong>. Customers cannot book on this day.</span>
          </div>
        )}

        {selectedDayBookings.length === 0 ? (
          <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--muted)" }}>
            No appointments scheduled for {selectedDate}.
          </p>
        ) : (
          <div style={{ display: "grid", gap: 8 }}>
            {selectedDayBookings.map((b) => (
              <div
                key={b.id}
                style={{
                  padding: 12,
                  borderRadius: 14,
                  border: "1px solid var(--line)",
                  background: "var(--blush)",
                  display: "grid",
                  gap: 6,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <strong>{b.status === "pending" ? b.preferredSession : b.time} · {b.customerName}</strong>
                  <span className={`status-pill status-${b.status}`}>{b.status.replace("_", " ")}</span>
                </div>
                <span style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                  {b.serviceName} ({b.programType}) · {b.venueType === "on_location" ? `On-Location (${b.venueAddress || "Venue"})` : "Studio"} · {b.phone}
                </span>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {b.status === "pending" && (
                    <button type="button" className="btn btn-success btn-sm" onClick={() => void updateStatus(b.id, "confirmed")}>
                      Confirm
                    </button>
                  )}
                  {ACTIVE_BOOKING_STATUSES.includes(b.status) && (
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => void updateStatus(b.id, "cancelled")}>
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Block / Reopen Date Panel */}
      <section className="panel" style={{ display: "grid", gap: 12 }}>
        <div>
          <span className="eyebrow">Holiday &amp; Leave Control</span>
          <h2 style={{ margin: "4px 0 4px", fontSize: "1.2rem" }}>Block or Reopen Dates</h2>
        </div>

        <form onSubmit={handleBlockDate} style={{ display: "grid", gap: 10 }}>
          <div className="field">
            <label htmlFor="block-date-input">Date to Block</label>
            <input
              id="block-date-input"
              type="date"
              min={today}
              value={blockDateInput}
              onChange={(e) => setBlockDateInput(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="block-reason-input">Reason</label>
            <input
              id="block-reason-input"
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
              placeholder="Outstation bridal event, festival holiday..."
              required
            />
          </div>
          <button type="submit" className="btn btn-primary btn-full" disabled={busy}>
            <Ban size={16} /> {busy ? "Blocking..." : "Block Selected Date"}
          </button>
        </form>

        <div style={{ display: "grid", gap: 8, paddingTop: 8, borderTop: "1px solid var(--line)" }}>
          <strong style={{ fontSize: "0.84rem" }}>Currently Blocked Dates ({blockedDates.length})</strong>
          {blockedDates.length === 0 ? (
            <p style={{ margin: 0, fontSize: "0.8rem", color: "var(--muted)" }}>
              No dates are blocked.
            </p>
          ) : (
            blockedDates.map((item) => (
              <div
                key={item.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "10px 12px",
                  borderRadius: 12,
                  background: "var(--bg)",
                  gap: 10,
                }}
              >
                <div>
                  <strong style={{ display: "block", fontSize: "0.86rem" }}>{item.date}</strong>
                  <small style={{ color: "var(--muted)" }}>{item.reason}</small>
                </div>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  aria-label={`Reopen ${item.date}`}
                  onClick={() => void handleUnblock(item.id)}
                >
                  <Trash2 size={15} /> Reopen
                </button>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
