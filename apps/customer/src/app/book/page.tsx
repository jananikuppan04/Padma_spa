"use client";

import {
  buildWhatsAppUrl,
  formatInr,
  getAvailableSlotsForDate,
  getTodayIndiaDate,
  SINGLE_ARTIST_ID,
  staff,
  type BlockedDate,
  type Booking,
  type BusySlot,
  validateBookingInput,
} from "@padma/shared";
import {
  AlertCircle,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  LockKeyhole,
  MessageCircle,
  Sparkles,
  UserRound,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useCustomerApp } from "@/components/customer-context";
import { ServiceCardSkeleton } from "@/components/skeleton-cards";
import { customerStore } from "@/lib/store";

const STEP_LABELS = ["Service", "Artist", "Date & Time", "Details", "Confirm"];

function BookingFlowContent() {
  const params = useSearchParams();
  const initialService = params.get("service");
  const { services, workingHours, studioSettings, profile, refreshAll } = useCustomerApp();

  const [step, setStep] = useState(1);
  const [selectedServiceId, setSelectedServiceId] = useState<string>(initialService ?? "");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [customerNameDraft, setCustomerNameDraft] = useState<string | null>(null);
  const [phoneDraft, setPhoneDraft] = useState<string | null>(null);
  const [emailDraft, setEmailDraft] = useState<string | null>(null);
  const [notes, setNotes] = useState("");

  const customerName = customerNameDraft ?? profile?.fullName ?? "";
  const phone = phoneDraft ?? profile?.phone ?? "";
  const email = emailDraft ?? profile?.email ?? "";

  const [busySlots, setBusySlots] = useState<BusySlot[]>([]);
  const [blockedDates, setBlockedDates] = useState<BlockedDate[]>([]);
  const [loadingAvailability, setLoadingAvailability] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState<Booking | null>(null);

  const loadAvailability = useCallback(async () => {
    try {
      const [busy, blocked] = await Promise.all([
        customerStore.listBusySlots(),
        customerStore.listBlockedDates(),
      ]);
      setBusySlots(busy);
      setBlockedDates(blocked);
    } catch {
      // ignore transient errors
    } finally {
      setLoadingAvailability(false);
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadAvailability();
    }, 0);
    const unsub = customerStore.subscribeToUpdates(() => {
      void loadAvailability();
    });
    return () => {
      window.clearTimeout(t);
      unsub();
    };
  }, [loadAvailability]);

  const activeService = useMemo(
    () => services.find((s) => s.id === selectedServiceId) ?? services[0],
    [services, selectedServiceId],
  );

  const artist = staff[0];
  const minDate = getTodayIndiaDate();

  const availability = useMemo(() => {
    if (!date || !activeService) return { slots: [] as string[] };
    return getAvailableSlotsForDate({
      date,
      duration: activeService.duration,
      staffId: SINGLE_ARTIST_ID,
      busySlots,
      blockedDates,
      workingHours,
    });
  }, [date, activeService, busySlots, blockedDates, workingHours]);

  const effectiveTime = availability.slots.includes(time) ? time : "";

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(services.map((s) => s.category)))],
    [services],
  );

  const visibleServices = useMemo(
    () =>
      services.filter(
        (s) => categoryFilter === "All" || s.category === categoryFilter,
      ),
    [services, categoryFilter],
  );

  const deposit = activeService
    ? Math.round((activeService.price * activeService.depositPercent) / 100)
    : 0;

  const canContinue =
    (step === 1 && Boolean(activeService)) ||
    (step === 2 && Boolean(artist)) ||
    (step === 3 && Boolean(date && effectiveTime) && !availability.blockedReason && !availability.isClosed) ||
    (step === 4 &&
      validateBookingInput({
        customerName,
        phone,
        email,
        serviceId: activeService?.id ?? "",
        staffId: SINGLE_ARTIST_ID,
        date: date || minDate,
        time: effectiveTime || "09:00 AM",
      }).valid);

  async function handleConfirmBooking() {
    if (!activeService) return;
    setError("");
    const payload = {
      customerName,
      phone,
      email,
      serviceId: activeService.id,
      staffId: SINGLE_ARTIST_ID,
      date,
      time: effectiveTime,
      notes,
    };
    const check = validateBookingInput(payload);
    if (!check.valid) {
      setError(check.error || "Please verify your details.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await customerStore.createBooking(payload);
      setConfirmed(created);
      await Promise.all([loadAvailability(), refreshAll()]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to reserve this slot.");
      await loadAvailability();
    } finally {
      setSubmitting(false);
    }
  }

  if (!activeService) {
    return <ServiceCardSkeleton />;
  }

  if (confirmed) {
    const waConfirmHref = buildWhatsAppUrl(
      studioSettings.whatsappNumber,
      `Hello Padma Spa, I have requested an appointment.\nRef: ${confirmed.reference}\nService: ${confirmed.serviceName}\nDate: ${confirmed.date} at ${confirmed.time}\nName: ${confirmed.customerName}`,
    );

    return (
      <div className="surface-card" style={{ display: "grid", gap: 14, textAlign: "center", padding: 22 }}>
        <div
          style={{
            width: 62,
            height: 62,
            marginInline: "auto",
            borderRadius: "50%",
            background: "var(--success)",
            color: "#fff",
            display: "grid",
            placeItems: "center",
          }}
        >
          <Check size={30} />
        </div>
        <div>
          <span className="eyebrow">Booking Received · Slot Held</span>
          <h1 style={{ margin: "6px 0", fontSize: "1.55rem" }}>
            Thank you, {confirmed.customerName}.
          </h1>
          <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--muted)" }}>
            Your time slot with Padma is reserved and sent directly to Padma Spa Owner console.
          </p>
        </div>

        <div
          style={{
            background: "var(--blush)",
            borderRadius: 16,
            padding: 14,
            display: "grid",
            gap: 8,
            textAlign: "left",
            fontSize: "0.86rem",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
            <span style={{ color: "var(--muted)" }}>Reference</span>
            <strong style={{ color: "var(--burgundy)" }}>{confirmed.reference}</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
            <span style={{ color: "var(--muted)" }}>Status</span>
            <span className={`status-pill status-${confirmed.status}`}>
              {confirmed.status.replace("_", " ")}
            </span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
            <span style={{ color: "var(--muted)" }}>Service</span>
            <strong>{confirmed.serviceName}</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
            <span style={{ color: "var(--muted)" }}>Date &amp; Time</span>
            <strong>{confirmed.date} · {confirmed.time}</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
            <span style={{ color: "var(--muted)" }}>Service Fee</span>
            <strong>{formatInr(confirmed.total)}</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
            <span style={{ color: "var(--muted)" }}>Est. Studio Deposit</span>
            <strong>{formatInr(confirmed.deposit)} (pay at studio)</strong>
          </div>
        </div>

        <div className="alert alert-info" style={{ textAlign: "left" }}>
          <LockKeyhole size={18} style={{ flexShrink: 0 }} />
          <span>
            No online payment was charged. You can track live status updates in Rewards &amp; Appointments.
          </span>
        </div>

        <div style={{ display: "grid", gap: 8 }}>
          <a href={waConfirmHref} target="_blank" rel="noreferrer" className="btn btn-primary btn-full">
            <MessageCircle size={18} /> Share Reference on WhatsApp
          </a>
          <Link href="/rewards" className="btn btn-outline btn-full">
            View My Appointments &amp; Status
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div>
        <span className="eyebrow">
          <Sparkles size={13} /> 5-Step Reservation
        </span>
        <h1 style={{ margin: "4px 0 4px", fontSize: "1.7rem" }}>Book Appointment</h1>
        <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--muted)" }}>
          Real-time slots personally handled by Padma.
        </p>
      </div>

      {/* 5-step indicator */}
      <div className="stepper-bar" aria-label="Booking steps">
        {STEP_LABELS.map((label, idx) => {
          const num = idx + 1;
          const isDone = step > num;
          const isActive = step === num;
          return (
            <div
              key={label}
              className={`step-node ${isActive ? "active" : ""} ${isDone ? "done" : ""}`}
            >
              <span className="step-dot">{isDone ? <Check size={14} /> : num}</span>
              <span>{label}</span>
            </div>
          );
        })}
      </div>

      <div className="surface-card" style={{ display: "grid", gap: 16 }}>
        {step === 1 && (
          <div style={{ display: "grid", gap: 12 }}>
            <div>
              <span className="eyebrow">Step 1 of 5</span>
              <h2 style={{ margin: "4px 0 0", fontSize: "1.28rem" }}>Choose a Service</h2>
            </div>
            <div className="chips-scroll">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`chip-btn ${categoryFilter === cat ? "active" : ""}`}
                  onClick={() => setCategoryFilter(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div style={{ display: "grid", gap: 8, maxHeight: 360, overflowY: "auto", paddingRight: 2 }}>
              {visibleServices.map((s) => {
                const selected = s.id === activeService.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSelectedServiceId(s.id);
                      setTime("");
                    }}
                    style={{
                      width: "100%",
                      minHeight: 62,
                      padding: "12px 14px",
                      borderRadius: 16,
                      border: selected ? "2px solid var(--burgundy)" : "1px solid var(--line)",
                      background: selected ? "var(--blush)" : "#fff",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 10,
                      textAlign: "left",
                      cursor: "pointer",
                    }}
                  >
                    <div>
                      <strong style={{ display: "block", fontSize: "0.94rem", color: "var(--burgundy-deep)" }}>
                        {s.name}
                      </strong>
                      <small style={{ color: "var(--muted)", fontSize: "0.76rem" }}>
                        {s.category} · {s.duration} min
                      </small>
                    </div>
                    <strong style={{ color: "var(--burgundy)", whiteSpace: "nowrap" }}>
                      {formatInr(s.price)}
                    </strong>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 2 && (
          <div style={{ display: "grid", gap: 12 }}>
            <div>
              <span className="eyebrow">Step 2 of 5</span>
              <h2 style={{ margin: "4px 0 6px", fontSize: "1.28rem" }}>Your Dedicated Artist</h2>
              <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--muted)" }}>
                Padma Spa operates as a single-artist studio so you always receive Padma&apos;s personal attention.
              </p>
            </div>
            <div
              style={{
                padding: 14,
                borderRadius: 18,
                border: "2px solid var(--burgundy)",
                background: "var(--blush)",
                display: "flex",
                alignItems: "center",
                gap: 12,
              }}
            >
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: "50%",
                  overflow: "hidden",
                  position: "relative",
                  border: "2px solid var(--gold)",
                  flexShrink: 0,
                }}
              >
                <Image src="/images/padma-bride.png" alt="Padma" fill sizes="64px" style={{ objectFit: "cover" }} />
              </div>
              <div style={{ flex: 1 }}>
                <strong style={{ display: "block", fontSize: "1.05rem", color: "var(--burgundy-deep)" }}>
                  {artist.name}
                </strong>
                <span style={{ display: "block", fontSize: "0.8rem", color: "var(--muted)" }}>
                  {artist.role}
                </span>
                <span style={{ display: "inline-block", marginTop: 4, fontSize: "0.72rem", fontWeight: 700, color: "var(--success)" }}>
                  Selected for {activeService.name} ({activeService.duration} min)
                </span>
              </div>
              <Check size={20} color="var(--success)" />
            </div>
          </div>
        )}

        {step === 3 && (
          <div style={{ display: "grid", gap: 14 }}>
            <div>
              <span className="eyebrow">Step 3 of 5</span>
              <h2 style={{ margin: "4px 0 4px", fontSize: "1.28rem" }}>Select Date &amp; Time</h2>
              <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--muted)" }}>
                Duration: <strong>{activeService.duration} min</strong>. Overlapping times are hidden automatically.
              </p>
            </div>

            <div className="field">
              <label htmlFor="customer-booking-date">Appointment Date</label>
              <input
                id="customer-booking-date"
                type="date"
                min={minDate}
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setTime("");
                }}
              />
            </div>

            {date && loadingAvailability && (
              <div className="skeleton" style={{ height: 96, width: "100%" }} />
            )}

            {date && !loadingAvailability && availability.blockedReason && (
              <div className="alert alert-error">
                <AlertCircle size={18} style={{ flexShrink: 0 }} />
                <span>Studio unavailable on {date}: {availability.blockedReason}. Please choose another date.</span>
              </div>
            )}

            {date && !loadingAvailability && availability.isClosed && (
              <div className="alert alert-error">
                <AlertCircle size={18} style={{ flexShrink: 0 }} />
                <span>The studio is closed on this day of the week. Please choose another date.</span>
              </div>
            )}

            {date && !loadingAvailability && !availability.blockedReason && !availability.isClosed && (
              <div style={{ display: "grid", gap: 8 }}>
                <span style={{ fontSize: "0.8rem", fontWeight: 700, color: "var(--burgundy)" }}>
                  Available Slots ({availability.slots.length})
                </span>
                {availability.slots.length === 0 ? (
                  <div className="alert alert-info">
                    <Clock3 size={18} style={{ flexShrink: 0 }} />
                    <span>No open slots left on {date} for a {activeService.duration}-minute service. Please select another date.</span>
                  </div>
                ) : (
                  <div className="slot-grid">
                    {availability.slots.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        className={`slot-btn ${effectiveTime === slot ? "active" : ""}`}
                        onClick={() => setTime(slot)}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {step === 4 && (
          <div style={{ display: "grid", gap: 12 }}>
            <div>
              <span className="eyebrow">Step 4 of 5</span>
              <h2 style={{ margin: "4px 0 4px", fontSize: "1.28rem" }}>Your Contact Details</h2>
            </div>
            <div className="field">
              <label htmlFor="cust-name">Full Name *</label>
              <input
                id="cust-name"
                value={customerName}
                onChange={(e) => setCustomerNameDraft(e.target.value)}
                placeholder="Enter your full name"
                autoComplete="name"
              />
            </div>
            <div className="field">
              <label htmlFor="cust-phone">Mobile / WhatsApp Number *</label>
              <input
                id="cust-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhoneDraft(e.target.value)}
                placeholder="10-digit mobile number"
                autoComplete="tel"
              />
            </div>
            <div className="field">
              <label htmlFor="cust-email">Email (Optional)</label>
              <input
                id="cust-email"
                type="email"
                value={email}
                onChange={(e) => setEmailDraft(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
              />
            </div>
            <div className="field">
              <label htmlFor="cust-notes">Saree / Event / Style Notes (Optional)</label>
              <textarea
                id="cust-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Muhurtham timing, saree colour, hair preference or skin sensitivity..."
              />
            </div>
          </div>
        )}

        {step === 5 && (
          <div style={{ display: "grid", gap: 12 }}>
            <div>
              <span className="eyebrow">Step 5 of 5</span>
              <h2 style={{ margin: "4px 0 4px", fontSize: "1.28rem" }}>Review &amp; Confirm</h2>
            </div>

            <div style={{ background: "var(--blush)", borderRadius: 16, padding: 14, display: "grid", gap: 8, fontSize: "0.86rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <span style={{ color: "var(--muted)", display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <Sparkles size={15} /> Service
                </span>
                <strong>{activeService.name}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <span style={{ color: "var(--muted)", display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <UserRound size={15} /> Artist
                </span>
                <strong>{artist.name}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <span style={{ color: "var(--muted)", display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <CalendarDays size={15} /> Date &amp; Time
                </span>
                <strong>{date} · {effectiveTime}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <span style={{ color: "var(--muted)", display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <Clock3 size={15} /> Duration
                </span>
                <strong>{activeService.duration} min</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, borderTop: "1px solid var(--line)", paddingTop: 8 }}>
                <span style={{ color: "var(--muted)" }}>Service Total</span>
                <strong style={{ color: "var(--burgundy)", fontSize: "1rem" }}>{formatInr(activeService.price)}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <span style={{ color: "var(--muted)" }}>Estimated {activeService.depositPercent}% Deposit</span>
                <strong>{formatInr(deposit)}</strong>
              </div>
            </div>

            <div className="alert alert-info">
              <LockKeyhole size={17} style={{ flexShrink: 0 }} />
              <span>
                Your slot locks immediately upon confirmation. Payments are collected directly at the studio or via confirmed WhatsApp arrangement.
              </span>
            </div>
          </div>
        )}

        {error && (
          <div className="alert alert-error">
            <AlertCircle size={17} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        <div style={{ display: "flex", gap: 10, paddingTop: 8, borderTop: "1px solid var(--line)" }}>
          <button
            type="button"
            className="btn btn-outline"
            disabled={step === 1 || submitting}
            onClick={() => {
              setError("");
              setStep((s) => s - 1);
            }}
          >
            <ChevronLeft size={17} /> Back
          </button>

          {step < 5 ? (
            <button
              type="button"
              className="btn btn-primary btn-full"
              disabled={!canContinue}
              onClick={() => {
                setError("");
                setStep((s) => s + 1);
              }}
            >
              Continue <ChevronRight size={17} />
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-full"
              disabled={submitting}
              onClick={handleConfirmBooking}
            >
              {submitting ? "Reserving Slot..." : "Confirm Appointment"}
            </button>
          )}
        </div>
      </div>

      {/* Live Selection Summary Strip */}
      <div className="surface-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "12px 14px" }}>
        <div>
          <strong style={{ display: "block", fontSize: "0.88rem", color: "var(--burgundy-deep)" }}>
            {activeService.name}
          </strong>
          <small style={{ color: "var(--muted)", fontSize: "0.74rem" }}>
            {activeService.duration} min · {date ? `${date}${effectiveTime ? ` · ${effectiveTime}` : ""}` : "Select date & time"}
          </small>
        </div>
        <strong style={{ fontFamily: "Georgia, serif", fontSize: "1.12rem", color: "var(--burgundy)" }}>
          {formatInr(activeService.price)}
        </strong>
      </div>
    </div>
  );
}

export default function BookPage() {
  return (
    <Suspense fallback={<ServiceCardSkeleton />}>
      <BookingFlowContent />
    </Suspense>
  );
}
