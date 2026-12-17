"use client";

import {
  ACTIVE_BOOKING_STATUSES,
  buildWhatsAppUrl,
  formatPriceRange,
  formatServicePriceRange,
  formatWorkingHoursSummary,
  getCategoryImage,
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
  Phone,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCustomerApp } from "@/components/customer-context";
import { ServiceCardSkeleton } from "@/components/skeleton-cards";

const CATEGORY_PILLARS = [
  { label: "Makeup", category: "Makeup", defaultRange: [3000, 10500] as const },
  { label: "Hair Styling", category: "Hair", defaultRange: [1500, 2500] as const },
  { label: "Aari Work", category: "Aari Work", defaultRange: [2500, 5000] as const },
  { label: "Parlour & Skin", category: "Parlour", defaultRange: [2000, 3800] as const },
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

  const quickCategories = CATEGORY_PILLARS.map((pillar) => {
    const matching = services.filter((s) => s.category === pillar.category);
    const min = matching.length > 0 ? Math.min(...matching.map((m) => m.priceMin)) : pillar.defaultRange[0];
    const max = matching.length > 0 ? Math.max(...matching.map((m) => m.priceMax)) : pillar.defaultRange[1];
    const image = matching[0]?.image || getCategoryImage(pillar.category);
    return { ...pillar, range: [min, max] as const, image };
  });

  const activeBooking = myBookings.find((b) => ACTIVE_BOOKING_STATUSES.includes(b.status));
  const featuredServices = services.slice(0, 4);
  const waHref = buildWhatsAppUrl(
    studioSettings.whatsappNumber,
    "Hello Padma Spa, I would like to enquire about a service or bridal program.",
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
          <p>{studioSettings.tagline} Studio or on-location venue care by Padma.</p>
          <div className="compact-hero-actions">
            <Link href="/book" className="btn btn-primary btn-sm">
              <CalendarDays size={16} /> Book / Enquire
            </Link>
            <a href={waHref} target="_blank" rel="noreferrer" className="btn btn-whatsapp btn-sm">
              <MessageCircle size={16} /> WhatsApp
            </a>
          </div>
        </div>

        <div className="hero-portrait-frame">
          <Image
            src={studioSettings.heroImageUrl || "/images/padma-bride.png"}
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
          Enquire →
        </Link>
      </div>

      {/* Active Appointment Banner */}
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
              <span className="eyebrow">Your Booking Request</span>
              <span className={`status-pill status-${activeBooking.status}`}>
                {activeBooking.status.replace("_", " ")}
              </span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <div>
                <h3 style={{ margin: "0 0 4px", fontSize: "1.06rem" }}>{activeBooking.serviceName}</h3>
                <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--muted)" }}>
                  {activeBooking.date} · {activeBooking.preferredSession}
                </p>
                <p style={{ margin: "3px 0 0", fontSize: "0.75rem", fontWeight: 700, color: "var(--wine)" }}>
                  Ref: {activeBooking.reference} · {activeBooking.venueType === "on_location" ? "On-Location / Venue" : "At Padma Spa Studio"}
                </p>
              </div>
              <Link href="/rewards" className="btn btn-outline btn-sm">
                Status <ChevronRight size={15} />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Four Visual Category Cards */}
      <section className="section-block">
        <div className="section-header">
          <h2>Explore by Category</h2>
          <Link href="/explore" className="section-link">
            All services <ArrowRight size={15} />
          </Link>
        </div>
        <div className="category-photo-grid">
          {quickCategories.map((item) => (
            <Link
              key={item.label}
              href={`/explore?category=${encodeURIComponent(item.category)}`}
              className="category-photo-card"
            >
              <div className="category-photo-media">
                <Image src={item.image} alt={item.label} fill sizes="220px" />
              </div>
              <div className="category-photo-body">
                <strong>{item.label}</strong>
                <small>{formatPriceRange(item.range[0], item.range[1])}</small>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Signature Services (Price Ranges Only) */}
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
              const imgSrc = service.image || getCategoryImage(service.category);
              return (
                <article className="service-card" key={service.id}>
                  <div className="service-card-media">
                    <Image src={imgSrc} alt={service.name} fill sizes="420px" />
                    <div className="service-card-media-overlay">
                      <span className="service-badge">{service.category}</span>
                      <span className="service-range-pill">{formatServicePriceRange(service)}</span>
                    </div>
                  </div>
                  <div className="service-card-content">
                    <h3>{service.name}</h3>
                    <p>{service.description}</p>
                    <small style={{ color: "var(--wine)", fontSize: "0.72rem", fontWeight: 700 }}>
                      Est. price range · Final quote based on your program
                    </small>
                    <div className="service-card-footer">
                      <span className="duration-pill">
                        <Clock3 size={14} /> ~{service.duration} min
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
                          Book / Enquire
                        </Link>
                      </div>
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
              <Image src={studioSettings.heroImageUrl || "/images/padma-bride.png"} alt="Padma, Owner & Lead Artist" fill sizes="54px" style={{ objectFit: "cover" }} />
            </div>
            <div>
              <span className="eyebrow">One Dedicated Artist</span>
              <h3 style={{ margin: "2px 0 2px", fontSize: "1.08rem" }}>Padma · Owner &amp; Lead Artist</h3>
              <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--muted)" }}>
                Visit our Kanchipuram studio or invite Padma to your marriage hall, mall or home venue.
              </p>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <div style={{ padding: "10px 12px", borderRadius: 12, background: "var(--blush)", fontSize: "0.78rem", fontWeight: 700, color: "var(--burgundy)", display: "flex", alignItems: "center", gap: 7 }}>
              <ShieldCheck size={16} color="var(--gold)" /> Hygiene first
            </div>
            <div style={{ padding: "10px 12px", borderRadius: 12, background: "var(--blush)", fontSize: "0.78rem", fontWeight: 700, color: "var(--burgundy)", display: "flex", alignItems: "center", gap: 7 }}>
              <Gem size={16} color="var(--gold)" /> Studio or venue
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
