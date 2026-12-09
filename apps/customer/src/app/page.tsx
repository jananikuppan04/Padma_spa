"use client";

import {
  ACTIVE_BOOKING_STATUSES,
  buildWhatsAppUrl,
  formatInr,
  formatWorkingHoursSummary,
} from "@padma/shared";
import {
  ArrowRight,
  CalendarDays,
  ChevronRight,
  Clock3,
  Crown,
  Gem,
  Heart,
  MapPin,
  MessageCircle,
  Palette,
  Phone,
  Scissors,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCustomerApp } from "@/components/customer-context";
import { ServiceCardSkeleton } from "@/components/skeleton-cards";

const quickCategories = [
  { label: "Makeup", category: "Makeup", Icon: Palette },
  { label: "Hair Styling", category: "Hair", Icon: Scissors },
  { label: "Aari Work", category: "Aari Work", Icon: Gem },
  { label: "Parlour", category: "Parlour", Icon: Sparkles },
] as const;

export default function CustomerHomePage() {
  const {
    services,
    workingHours,
    studioSettings,
    myBookings,
    savedServiceIds,
    toggleSavedService,
    loading,
    profile,
  } = useCustomerApp();

  const activeBooking = myBookings.find((b) => ACTIVE_BOOKING_STATUSES.includes(b.status));
  const featuredServices = services.slice(0, 4);
  const waHref = buildWhatsAppUrl(
    studioSettings.whatsappNumber,
    "Hello Padma Spa, I would like to book an appointment or ask about bridal packages.",
  );
  const telHref = `tel:${studioSettings.phone.replace(/\s+/g, "")}`;
  const hoursSummary = formatWorkingHoursSummary(workingHours);

  return (
    <div>
      {/* Compact Hero Banner */}
      <section className="compact-hero" aria-label="Padma Spa Welcome">
        <div className="compact-hero-copy">
          <span className="eyebrow">
            <Sparkles size={13} /> {studioSettings.studioName} · Kanchipuram
          </span>
          <h1>
            {profile?.fullName
              ? `Welcome back, ${profile.fullName.split(" ")[0]}.`
              : "Look & feel beautiful."}
          </h1>
          <p>{studioSettings.tagline} Personally crafted by Padma.</p>
          <div className="compact-hero-actions">
            <Link href="/book" className="btn btn-primary btn-sm">
              <CalendarDays size={16} /> Book Appointment
            </Link>
            <Link href="/explore?tab=gallery" className="btn btn-blush btn-sm">
              Bridal Gallery
            </Link>
          </div>
        </div>

        <div className="hero-portrait-frame">
          <Image
            src="/images/padma-bride.png"
            alt="Padma Spa signature bridal artistry"
            fill
            sizes="96px"
            priority
          />
          <span className="hero-portrait-badge">By Padma</span>
        </div>
      </section>

      {/* Studio Booking Notice */}
      <div
        className="section-block"
        style={{
          padding: "10px 14px",
          borderRadius: 14,
          background: "var(--burgundy-deep)",
          color: "#fffaf3",
          fontSize: "0.78rem",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <Crown size={15} color="#e6c173" />
          <span>{studioSettings.bookingNotice}</span>
        </span>
        <Link href="/book" style={{ color: "#e6c173", fontWeight: 800, whiteSpace: "nowrap" }}>
          Reserve →
        </Link>
      </div>

      {/* Active Appointment Banner (if user has an upcoming booking) */}
      {activeBooking && (
        <section className="section-block">
          <div
            className="surface-card"
            style={{
              background: "linear-gradient(135deg, #fffdf9, #fbefec)",
              borderColor: "rgba(200, 148, 57, 0.45)",
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <span className="eyebrow">Upcoming Appointment</span>
              <span className={`status-pill status-${activeBooking.status}`}>
                {activeBooking.status.replace("_", " ")}
              </span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <div>
                <h3 style={{ margin: "0 0 4px", fontSize: "1.06rem" }}>{activeBooking.serviceName}</h3>
                <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--muted)" }}>
                  {activeBooking.date} · {activeBooking.time} · With {activeBooking.staffName}
                </p>
                <p style={{ margin: "3px 0 0", fontSize: "0.75rem", fontWeight: 700, color: "var(--wine)" }}>
                  Ref: {activeBooking.reference}
                </p>
              </div>
              <Link href="/rewards" className="btn btn-outline btn-sm">
                Status <ChevronRight size={15} />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Four Core Categories */}
      <section className="section-block">
        <div className="section-header">
          <h2>Studio Specialties</h2>
          <Link href="/explore" className="section-link">
            All services <ArrowRight size={15} />
          </Link>
        </div>
        <div className="category-grid-4">
          {quickCategories.map(({ label, category, Icon }) => (
            <Link
              key={label}
              href={`/explore?category=${encodeURIComponent(category)}`}
              className="category-tile"
            >
              <span className="category-tile-icon">
                <Icon size={19} />
              </span>
              <span>{label}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Signature Services */}
      <section className="section-block">
        <div className="section-header">
          <h2>Signature Services</h2>
          <Link href="/explore" className="section-link">
            Explore all <ArrowRight size={15} />
          </Link>
        </div>

        {loading ? (
          <div className="services-stack">
            <ServiceCardSkeleton />
            <ServiceCardSkeleton />
          </div>
        ) : (
          <div className="services-stack">
            {featuredServices.map((service) => {
              const saved = savedServiceIds.includes(service.id);
              return (
                <article className="service-card" key={service.id}>
                  <div className="service-card-top">
                    <span className="service-badge">{service.category}</span>
                    <strong className="service-price-tag">{formatInr(service.price)}</strong>
                  </div>
                  <h3>{service.name}</h3>
                  <p>{service.description}</p>
                  <div className="service-card-footer">
                    <span className="duration-pill">
                      <Clock3 size={14} /> {service.duration} min
                    </span>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <button
                        type="button"
                        className={`save-heart-btn ${saved ? "saved" : ""}`}
                        aria-label={saved ? `Remove ${service.name} from saved` : `Save ${service.name}`}
                        onClick={() => toggleSavedService(service.id)}
                      >
                        <Heart size={17} fill={saved ? "currentColor" : "none"} />
                      </button>
                      <Link href={`/book?service=${service.id}`} className="btn btn-primary btn-sm">
                        Book
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Single Artist Promise */}
      <section className="section-block">
        <div className="surface-card" style={{ display: "grid", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div
              style={{
                width: 54,
                height: 54,
                position: "relative",
                borderRadius: "50%",
                overflow: "hidden",
                border: "2px solid var(--gold-soft)",
                flexShrink: 0,
              }}
            >
              <Image src="/images/padma-bride.png" alt="Padma, Owner & Lead Artist" fill sizes="54px" style={{ objectFit: "cover" }} />
            </div>
            <div>
              <span className="eyebrow">One Dedicated Artist</span>
              <h3 style={{ margin: "2px 0 2px", fontSize: "1.08rem" }}>Padma · Owner &amp; Lead Artist</h3>
              <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--muted)" }}>
                Personal consultation, calm pacing &amp; consistent artistry for every visit.
              </p>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <div style={{ padding: "10px 12px", borderRadius: 12, background: "var(--blush)", fontSize: "0.78rem", fontWeight: 700, color: "var(--burgundy)", display: "flex", alignItems: "center", gap: 7 }}>
              <ShieldCheck size={16} color="var(--gold)" /> Hygiene first
            </div>
            <div style={{ padding: "10px 12px", borderRadius: 12, background: "var(--blush)", fontSize: "0.78rem", fontWeight: 700, color: "var(--burgundy)", display: "flex", alignItems: "center", gap: 7 }}>
              <Gem size={16} color="var(--gold)" /> Bridal &amp; Aari care
            </div>
          </div>
        </div>
      </section>

      {/* Visit & Direct Contact */}
      <section className="section-block">
        <div
          className="surface-card"
          style={{
            background: "linear-gradient(155deg, var(--burgundy-deep), var(--burgundy))",
            color: "#fffaf3",
            borderColor: "transparent",
            display: "grid",
            gap: 12,
          }}
        >
          <div>
            <span style={{ fontSize: "0.72rem", fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: "#e6c173" }}>
              Visit Padma Spa
            </span>
            <h2 style={{ color: "#fffaf3", fontSize: "1.32rem", margin: "4px 0 6px" }}>
              Kanchipuram Studio
            </h2>
            <p style={{ margin: 0, fontSize: "0.82rem", color: "#f3dce4", display: "flex", gap: 8, lineHeight: 1.45 }}>
              <MapPin size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{studioSettings.address}</span>
            </p>
          </div>

          <div style={{ display: "grid", gap: 3, fontSize: "0.74rem", color: "#e8cdd7", background: "rgba(255,255,255,0.07)", padding: "10px 12px", borderRadius: 12 }}>
            <strong style={{ color: "#e6c173", marginBottom: 2 }}>Opening Hours</strong>
            {hoursSummary.slice(0, 3).map((line) => (
              <span key={line}>{line}</span>
            ))}
            <Link href="/profile#studio-hours" style={{ color: "#e6c173", fontWeight: 700, marginTop: 4 }}>
              View full weekly hours →
            </Link>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <a href={waHref} target="_blank" rel="noreferrer" className="btn btn-gold btn-sm">
              <MessageCircle size={16} /> WhatsApp
            </a>
            <a href={telHref} className="btn btn-sm" style={{ background: "#fffaf3", color: "var(--burgundy-deep)" }}>
              <Phone size={16} /> Call Studio
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
