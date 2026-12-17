"use client";

import {
  buildWhatsAppUrl,
  formatServicePriceRange,
  getCategoryImage,
  getTodayIndiaDate,
  PREFERRED_SESSIONS,
  PROGRAM_TYPES,
  SINGLE_ARTIST_ID,
  type BlockedDate,
  type Booking,
  type VenueType,
  validateBookingInput,
} from "@padma/shared";
import {
  AlertCircle,
  BellRing,
  Building2,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  MapPin,
  MessageCircle,
  Sparkles,
  Store,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useCustomerApp } from "@/components/customer-context";
import { ServiceCardSkeleton } from "@/components/skeleton-cards";
import { customerStore } from "@/lib/store";

const STEP_LABELS = ["Service", "Program & Place", "Details", "Notify Padma"];

function BookingFlowContent() {
  const params = useSearchParams();
  const initialService = params.get("service");
  const { services, studioSettings, profile, refreshAll } = useCustomerApp();

  const [step, setStep] = useState(1);
  const [selectedServiceId, setSelectedServiceId] = useState<string>(initialService ?? "");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [programType, setProgramType] = useState<string>(PROGRAM_TYPES[0]);
  const [venueType, setVenueType] = useState<VenueType>("studio");
  const [venueAddress, setVenueAddress] = useState("");
  const [date, setDate] = useState("");
  const [preferredSession, setPreferredSession] = useState<string>(PREFERRED_SESSIONS[1]);
  const [customerNameDraft, setCustomerNameDraft] = useState<string | null>(null);
  const [phoneDraft, setPhoneDraft] = useState<string | null>(null);
  const [emailDraft, setEmailDraft] = useState<string | null>(null);
  const [notes, setNotes] = useState("");

  const customerName = customerNameDraft ?? profile?.fullName ?? "";
  const phone = phoneDraft ?? profile?.phone ?? "";
  const email = emailDraft ?? profile?.email ?? "";

  const [blockedDates, setBlockedDates] = useState<BlockedDate[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState<Booking | null>(null);

  const loadBlocked = useCallback(async () => {
    try {
      const blocked = await customerStore.listBlockedDates();
      setBlockedDates(blocked);
    } catch {
      // ignore transient errors
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadBlocked();
    }, 0);
    const unsub = customerStore.subscribeToUpdates(() => {
      void loadBlocked();
    });
    return () => {
      window.clearTimeout(t);
      unsub();
    };
  }, [loadBlocked]);

  const activeService = useMemo(
    () => services.find((s) => s.id === selectedServiceId) ?? services[0],
    [services, selectedServiceId],
  );

  const minDate = getTodayIndiaDate();
  const blockedDay = useMemo(
    () => (date ? blockedDates.find((b) => b.date === date) : undefined),
    [blockedDates, date],
  );

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(services.map((s) => s.category)))],
    [services],
  );

  const visibleServices = useMemo(
    () => services.filter((s) => categoryFilter === "All" || s.category === categoryFilter),
    [services, categoryFilter],
  );

  const priceRangeText = activeService ? formatServicePriceRange(activeService) : "";

  const directWhatsAppHref = useMemo(() => {
    const venueLabel =
      venueType === "on_location"
        ? `On-Location / Venue / Mall (${venueAddress.trim() || "To be shared"})`
        : "Straight at Padma Spa Studio";
    const msg = [
      `Hello Padma Spa! I would like to book / enquire:`,
      activeService ? `• Service: ${activeService.name} (${priceRangeText})` : "",
      `• Program: ${programType}`,
      `• Location Comfort: ${venueLabel}`,
      date ? `• Preferred Date: ${date} (${preferredSession})` : "",
      customerName ? `• Name: ${customerName}` : "",
      notes ? `• Notes: ${notes}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    return buildWhatsAppUrl(studioSettings.whatsappNumber, msg);
  }, [
    activeService,
    customerName,
    date,
    notes,
    preferredSession,
    priceRangeText,
    programType,
    studioSettings.whatsappNumber,
    venueAddress,
    venueType,
  ]);

  const canContinue =
    (step === 1 && Boolean(activeService && programType)) ||
    (step === 2 &&
      Boolean(date) &&
      !blockedDay &&
      (venueType === "studio" || venueAddress.trim().length >= 3)) ||
    (step === 3 &&
      validateBookingInput({
        customerName,
        phone,
        email,
        serviceId: activeService?.id ?? "",
        staffId: SINGLE_ARTIST_ID,
        date: date || minDate,
        preferredSession,
        programType,
        venueType,
        venueAddress,
      }).valid);

  async function handleSendRequest() {
    if (!activeService) return;
    setError("");
    const payload = {
      customerName,
      phone,
      email,
      serviceId: activeService.id,
      staffId: SINGLE_ARTIST_ID,
      date,
      preferredSession,
      programType,
      venueType,
      venueAddress: venueType === "on_location" ? venueAddress : "",
      notes,
    };
    const check = validateBookingInput(payload);
    if (!check.valid) {
      setError(check.error || "Please verify your booking details.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await customerStore.createBooking(payload);
      setConfirmed(created);
      await refreshAll();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to send booking request.");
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
      `Hello Padma Spa, I sent a booking request.\nRef: ${confirmed.reference}\nService: ${confirmed.serviceName} (${confirmed.priceRangeLabel})\nProgram: ${confirmed.programType}\nVenue: ${confirmed.venueType === "on_location" ? confirmed.venueAddress : "Padma Spa Studio"}\nDate: ${confirmed.date} (${confirmed.preferredSession})`,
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
          <span className="eyebrow">Request Sent to Padma</span>
          <h1 style={{ margin: "6px 0", fontSize: "1.55rem" }}>
            Thank you, {confirmed.customerName}.
          </h1>
          <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--muted)" }}>
            Your booking details have been sent to Padma Spa Owner Console. Padma will confirm your program timing and final quote shortly.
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
            fontSize: "0.85rem",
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
            <span style={{ color: "var(--muted)" }}>Est. Price Range</span>
            <strong style={{ color: "var(--burgundy)" }}>{confirmed.priceRangeLabel}</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
            <span style={{ color: "var(--muted)" }}>Program</span>
            <strong>{confirmed.programType}</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
            <span style={{ color: "var(--muted)" }}>Location</span>
            <strong>
              {confirmed.venueType === "on_location"
                ? `On-Location (${confirmed.venueAddress})`
                : "Padma Spa Studio"}
            </strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
            <span style={{ color: "var(--muted)" }}>Date &amp; Session</span>
            <strong>{confirmed.date} · {confirmed.preferredSession}</strong>
          </div>
        </div>

        <div style={{ display: "grid", gap: 8 }}>
          <a href={waConfirmHref} target="_blank" rel="noreferrer" className="btn btn-whatsapp btn-full">
            <MessageCircle size={18} /> Straight Contact on WhatsApp
          </a>
          <Link href="/rewards" className="btn btn-outline btn-full">
            Track Request Status
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div>
        <span className="eyebrow">
          <Sparkles size={13} /> Program &amp; Venue Booking
        </span>
        <h1 style={{ margin: "4px 0 4px", fontSize: "1.7rem" }}>Book With Padma</h1>
        <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--muted)" }}>
          Share your program, choose whether you prefer visiting our studio or booking at a mall/hall/venue, and notify Padma directly.
        </p>
      </div>

      {/* One-Click Straight WhatsApp Option Always Visible on Booking Page */}
      <div
        className="surface-card"
        style={{
          background: "linear-gradient(135deg, #eefaf3, #fffdf9)",
          borderColor: "rgba(31, 138, 91, 0.3)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          padding: "12px 14px",
        }}
      >
        <div style={{ minWidth: 0 }}>
          <strong style={{ display: "block", fontSize: "0.88rem", color: "#14532d" }}>
            Prefer quick chat?
          </strong>
          <span style={{ fontSize: "0.75rem", color: "#3f6251" }}>
            Contact Padma straight on WhatsApp in one click with your details.
          </span>
        </div>
        <a
          href={directWhatsAppHref}
          target="_blank"
          rel="noreferrer"
          className="btn btn-whatsapp btn-sm"
          style={{ flexShrink: 0 }}
        >
          <MessageCircle size={16} /> WhatsApp
        </a>
      </div>

      {/* 4-step indicator */}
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
          <div style={{ display: "grid", gap: 14 }}>
            <div>
              <span className="eyebrow">Step 1 of 4</span>
              <h2 style={{ margin: "4px 0 0", fontSize: "1.25rem" }}>Select Service &amp; Program</h2>
            </div>

            <div className="field">
              <label htmlFor="program-select">Program / Occasion</label>
              <select
                id="program-select"
                value={programType}
                onChange={(e) => setProgramType(e.target.value)}
              >
                {PROGRAM_TYPES.map((prog) => (
                  <option key={prog} value={prog}>
                    {prog}
                  </option>
                ))}
              </select>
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

            <div style={{ display: "grid", gap: 8, maxHeight: 330, overflowY: "auto", paddingRight: 2 }}>
              {visibleServices.map((s) => {
                const selected = s.id === activeService.id;
                const imgSrc = s.image || getCategoryImage(s.category);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedServiceId(s.id)}
                    style={{
                      width: "100%",
                      minHeight: 68,
                      padding: "10px 12px",
                      borderRadius: 16,
                      border: selected ? "2px solid var(--burgundy)" : "1px solid var(--line)",
                      background: selected ? "var(--blush)" : "#fff",
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      textAlign: "left",
                      cursor: "pointer",
                    }}
                  >
                    <div style={{ position: "relative", width: 50, height: 50, borderRadius: 12, overflow: "hidden", flexShrink: 0 }}>
                      <Image src={imgSrc} alt={s.name} fill sizes="50px" style={{ objectFit: "cover" }} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <strong style={{ display: "block", fontSize: "0.92rem", color: "var(--burgundy-deep)" }}>
                        {s.name}
                      </strong>
                      <small style={{ color: "var(--muted)", fontSize: "0.74rem" }}>
                        {s.category} · ~{s.duration} min
                      </small>
                    </div>
                    <strong style={{ color: "var(--burgundy)", fontSize: "0.82rem", whiteSpace: "nowrap" }}>
                      {formatServicePriceRange(s)}
                    </strong>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 2 && (
          <div style={{ display: "grid", gap: 14 }}>
            <div>
              <span className="eyebrow">Step 2 of 4</span>
              <h2 style={{ margin: "4px 0 4px", fontSize: "1.25rem" }}>Where Are You Comfortable?</h2>
              <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--muted)" }}>
                Choose whether you want to come straight to Padma Spa or have Padma join at your mall, marriage hall, or home venue.
              </p>
            </div>

            <div className="venue-grid" role="radiogroup" aria-label="Service location preference">
              <button
                type="button"
                className={`venue-card ${venueType === "studio" ? "active" : ""}`}
                onClick={() => setVenueType("studio")}
              >
                <span className="venue-icon">
                  <Store size={20} />
                </span>
                <div>
                  <strong style={{ display: "block", fontSize: "0.92rem", color: "var(--burgundy-deep)" }}>
                    Straight to Padma Spa
                  </strong>
                  <small style={{ color: "var(--muted)", fontSize: "0.75rem", lineHeight: 1.4 }}>
                    Visit our calm studio at Puthupalayam, Kanchipuram.
                  </small>
                </div>
              </button>

              <button
                type="button"
                className={`venue-card ${venueType === "on_location" ? "active" : ""}`}
                onClick={() => setVenueType("on_location")}
              >
                <span className="venue-icon">
                  <Building2 size={20} />
                </span>
                <div>
                  <strong style={{ display: "block", fontSize: "0.92rem", color: "var(--burgundy-deep)" }}>
                    At Mall / Hall / Venue
                  </strong>
                  <small style={{ color: "var(--muted)", fontSize: "0.75rem", lineHeight: 1.4 }}>
                    Comfortable on-location service at your hall, mall or home.
                  </small>
                </div>
              </button>
            </div>

            {venueType === "on_location" && (
              <div className="field">
                <label htmlFor="venue-address">Mall / Marriage Hall / Venue Location *</label>
                <input
                  id="venue-address"
                  value={venueAddress}
                  onChange={(e) => setVenueAddress(e.target.value)}
                  placeholder="Enter hall name, mall, or home area in Kanchipuram..."
                />
              </div>
            )}

            <div className="field">
              <label htmlFor="booking-date">Preferred Program Date *</label>
              <input
                id="booking-date"
                type="date"
                min={minDate}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            {blockedDay && (
              <div className="alert alert-error">
                <AlertCircle size={18} style={{ flexShrink: 0 }} />
                <span>Padma Spa is unavailable on {date}: {blockedDay.reason}. Please choose another date.</span>
              </div>
            )}

            <div className="field">
              <label htmlFor="preferred-session">Preferred Timing / Session</label>
              <select
                id="preferred-session"
                value={preferredSession}
                onChange={(e) => setPreferredSession(e.target.value)}
              >
                {PREFERRED_SESSIONS.map((sess) => (
                  <option key={sess} value={sess}>
                    {sess}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {step === 3 && (
          <div style={{ display: "grid", gap: 12 }}>
            <div>
              <span className="eyebrow">Step 3 of 4</span>
              <h2 style={{ margin: "4px 0 4px", fontSize: "1.25rem" }}>Your Contact Details</h2>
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
              <label htmlFor="cust-notes">Program / Saree / Style Notes (Optional)</label>
              <textarea
                id="cust-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Event timing, saree colour, bridal trial request, or special preferences..."
              />
            </div>
          </div>
        )}

        {step === 4 && (
          <div style={{ display: "grid", gap: 12 }}>
            <div>
              <span className="eyebrow">Step 4 of 4</span>
              <h2 style={{ margin: "4px 0 4px", fontSize: "1.25rem" }}>Review &amp; Notify Padma</h2>
            </div>

            <div style={{ background: "var(--blush)", borderRadius: 16, padding: 14, display: "grid", gap: 8, fontSize: "0.85rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <span style={{ color: "var(--muted)" }}>Service</span>
                <strong>{activeService.name}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <span style={{ color: "var(--muted)" }}>Program</span>
                <strong>{programType}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <span style={{ color: "var(--muted)", display: "inline-flex", alignItems: "center", gap: 5 }}>
                  <MapPin size={14} /> Venue Comfort
                </span>
                <strong>
                  {venueType === "on_location"
                    ? `Venue / Mall / Hall (${venueAddress})`
                    : "Straight at Padma Spa Studio"}
                </strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <span style={{ color: "var(--muted)", display: "inline-flex", alignItems: "center", gap: 5 }}>
                  <CalendarDays size={14} /> Date &amp; Session
                </span>
                <strong>{date} · {preferredSession}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, borderTop: "1px solid var(--line)", paddingTop: 8 }}>
                <span style={{ color: "var(--muted)" }}>Approx. Price Range</span>
                <strong style={{ color: "var(--burgundy)", fontSize: "0.98rem" }}>{priceRangeText}</strong>
              </div>
            </div>

            <div className="alert alert-info">
              <BellRing size={17} style={{ flexShrink: 0 }} />
              <span>
                Sending this notifies the Padma Spa Owner App immediately. Exact pricing &amp; timing are finalized directly with Padma.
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

          {step < 4 ? (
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
              onClick={handleSendRequest}
            >
              <BellRing size={17} /> {submitting ? "Notifying Padma..." : "Send Booking Request"}
            </button>
          )}
        </div>
      </div>

      {/* Live Selection Summary Strip (Price Range Only) */}
      <div className="surface-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "12px 14px" }}>
        <div>
          <strong style={{ display: "block", fontSize: "0.88rem", color: "var(--burgundy-deep)" }}>
            {activeService.name}
          </strong>
          <small style={{ color: "var(--muted)", fontSize: "0.74rem" }}>
            {programType} · {venueType === "on_location" ? "At Mall / Hall / Venue" : "At Padma Spa"}
          </small>
        </div>
        <strong style={{ fontFamily: "Georgia, serif", fontSize: "0.95rem", color: "var(--burgundy)", whiteSpace: "nowrap" }}>
          {priceRangeText}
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
