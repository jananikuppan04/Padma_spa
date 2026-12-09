"use client";

import { buildWhatsAppUrl } from "@padma/shared";
import {
  ArrowRight,
  CalendarDays,
  Compass,
  Gift,
  Home,
  MessageCircle,
  Phone,
  Sparkles,
  UserRound,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { CustomerProvider, useCustomerApp } from "./customer-context";

const onboardingSlides = [
  {
    eyebrow: "Welcome to Padma Spa",
    title: "Personal bridal artistry in Kanchipuram.",
    copy: "Every appointment is personally handled by Padma — from HD bridal makeup and hair styling to Aari blouse design and complete parlour care.",
  },
  {
    eyebrow: "Live Availability",
    title: "Book your exact slot without clashes.",
    copy: "See real-time open slots across long bridal sessions and daily parlour rituals, with instant booking updates.",
  },
  {
    eyebrow: "Stay Connected",
    title: "Track status & message Padma directly.",
    copy: "Follow your appointment progress from pending to confirmed, and connect over WhatsApp or phone anytime.",
  },
];

function OnboardingOverlay() {
  const { showOnboarding, dismissOnboarding, studioSettings } = useCustomerApp();
  const [slide, setSlide] = useState(0);

  if (!showOnboarding) return null;

  const current = onboardingSlides[slide];
  const isLast = slide === onboardingSlides.length - 1;

  return (
    <div className="splash-screen" role="dialog" aria-modal="true" aria-label="Welcome to Padma Spa">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "min(440px, 100%)", marginInline: "auto" }}>
        <div style={{ background: "rgba(255,250,243,0.94)", padding: "6px 12px", borderRadius: 12 }}>
          <Image src="/images/padma-logo.png" alt="Padma Spa" width={120} height={39} style={{ objectFit: "contain" }} />
        </div>
        <button
          type="button"
          onClick={dismissOnboarding}
          style={{
            minHeight: 44,
            padding: "0 14px",
            borderRadius: 999,
            border: "1px solid rgba(255,250,243,0.3)",
            background: "transparent",
            color: "#fffaf3",
            fontWeight: 700,
            fontSize: "0.82rem",
            cursor: "pointer",
          }}
        >
          Skip
        </button>
      </div>

      <div className="splash-card">
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 18 }}>
          <div style={{ width: 68, height: 68, position: "relative", borderRadius: 18, overflow: "hidden", border: "2px solid #e6c173", flexShrink: 0 }}>
            <Image src="/images/padma-bride.png" alt="Padma Spa Bridal Studio" fill sizes="68px" style={{ objectFit: "cover" }} />
          </div>
          <div>
            <span style={{ fontSize: "0.72rem", letterSpacing: "0.1em", textTransform: "uppercase", color: "#e6c173", fontWeight: 800 }}>
              {studioSettings.studioName} · {studioSettings.subtitle}
            </span>
            <p style={{ margin: "4px 0 0", fontSize: "0.82rem", color: "#f4dce2" }}>
              {studioSettings.tagline}
            </p>
          </div>
        </div>

        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.72rem", fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: "#e6c173" }}>
          <Sparkles size={14} /> {current.eyebrow}
        </span>
        <h2 style={{ color: "#fffaf3", fontSize: "1.65rem", lineHeight: 1.18, margin: "8px 0 10px" }}>
          {current.title}
        </h2>
        <p style={{ color: "#f2dfe6", fontSize: "0.9rem", lineHeight: 1.55, marginBottom: 20 }}>
          {current.copy}
        </p>

        <div style={{ display: "flex", gap: 10 }}>
          {slide > 0 && (
            <button
              type="button"
              onClick={() => setSlide((s) => s - 1)}
              className="btn"
              style={{ background: "rgba(255,255,255,0.12)", color: "#fffaf3", flex: "0 0 auto" }}
            >
              Back
            </button>
          )}
          <button
            type="button"
            onClick={() => (isLast ? dismissOnboarding() : setSlide((s) => s + 1))}
            className="btn btn-gold btn-full"
          >
            {isLast ? "Get Started" : "Continue"} <ArrowRight size={17} />
          </button>
        </div>

        <div className="splash-dots" aria-hidden="true">
          {onboardingSlides.map((s, idx) => (
            <span key={s.eyebrow} className={idx === slide ? "splash-dot active" : "splash-dot"} />
          ))}
        </div>
      </div>

      <p style={{ textAlign: "center", fontSize: "0.74rem", color: "rgba(255,250,243,0.7)", margin: 0 }}>
        {studioSettings.address}
      </p>
    </div>
  );
}

function ShellInner({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { studioSettings } = useCustomerApp();

  const isExplore =
    pathname.startsWith("/explore") ||
    pathname.startsWith("/services") ||
    pathname.startsWith("/bridal") ||
    pathname.startsWith("/gallery");
  const isBook = pathname.startsWith("/book");
  const isRewards = pathname.startsWith("/rewards") || pathname.startsWith("/appointments");
  const isProfile = pathname.startsWith("/profile") || pathname.startsWith("/auth");
  const isHome = pathname === "/";

  const waHref = buildWhatsAppUrl(
    studioSettings.whatsappNumber,
    "Hello Padma Spa, I would like to enquire about an appointment.",
  );
  const telHref = `tel:${studioSettings.phone.replace(/\s+/g, "")}`;

  return (
    <>
      <OnboardingOverlay />
      <header className="app-topbar">
        <div className="app-topbar-inner">
          <Link href="/" className="brand-link" aria-label="Padma Spa Home">
            <Image
              src="/images/padma-logo.png"
              alt="Padma Spa Bridal Studio"
              width={128}
              height={42}
              priority
              className="brand-logo-img"
            />
          </Link>

          <nav className="desktop-subnav" aria-label="Primary sections">
            <Link href="/" className={isHome ? "active" : ""}>Home</Link>
            <Link href="/explore" className={isExplore ? "active" : ""}>Explore</Link>
            <Link href="/book" className={isBook ? "active" : ""}>Book</Link>
            <Link href="/rewards" className={isRewards ? "active" : ""}>Rewards</Link>
            <Link href="/profile" className={isProfile ? "active" : ""}>Profile</Link>
          </nav>

          <div className="topbar-actions">
            <a href={waHref} target="_blank" rel="noreferrer" className="icon-pill-btn whatsapp" aria-label="WhatsApp Padma Spa">
              <MessageCircle size={17} />
              <span>WhatsApp</span>
            </a>
            <a href={telHref} className="icon-pill-btn" aria-label="Call Padma Spa">
              <Phone size={17} />
            </a>
          </div>
        </div>
      </header>

      <main className="app-main">{children}</main>

      <nav className="bottom-nav" aria-label="Bottom Navigation">
        <Link href="/" className={`bottom-nav-item ${isHome ? "active" : ""}`}>
          <span className="nav-pill"><Home size={20} /></span>
          <span>Home</span>
        </Link>
        <Link href="/explore" className={`bottom-nav-item ${isExplore ? "active" : ""}`}>
          <span className="nav-pill"><Compass size={20} /></span>
          <span>Explore</span>
        </Link>
        <Link href="/book" className={`bottom-nav-item book-cta ${isBook ? "active" : ""}`}>
          <span className="nav-pill"><CalendarDays size={20} /></span>
          <span>Book</span>
        </Link>
        <Link href="/rewards" className={`bottom-nav-item ${isRewards ? "active" : ""}`}>
          <span className="nav-pill"><Gift size={20} /></span>
          <span>Rewards</span>
        </Link>
        <Link href="/profile" className={`bottom-nav-item ${isProfile ? "active" : ""}`}>
          <span className="nav-pill"><UserRound size={20} /></span>
          <span>Profile</span>
        </Link>
      </nav>
    </>
  );
}

export function CustomerAppShell({ children }: { children: ReactNode }) {
  return (
    <CustomerProvider>
      <ShellInner>{children}</ShellInner>
    </CustomerProvider>
  );
}
