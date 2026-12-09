"use client";

import {
  bridalPackages,
  formatInr,
  GALLERY_PORTFOLIO,
  SERVICE_CATEGORIES,
} from "@padma/shared";
import { Check, Clock3, Heart, Search, Sparkles } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { useCustomerApp } from "@/components/customer-context";
import { ServiceCardSkeleton } from "@/components/skeleton-cards";

type ExploreTab = "services" | "bridal" | "gallery";

function ExploreContent() {
  const params = useSearchParams();
  const initialTab = (params.get("tab") as ExploreTab) || "services";
  const initialCategory = params.get("category") || "All";

  const [tab, setTab] = useState<ExploreTab>(
    ["services", "bridal", "gallery"].includes(initialTab) ? initialTab : "services",
  );
  const [category, setCategory] = useState<string>(initialCategory);
  const [query, setQuery] = useState("");
  const [galleryFilter, setGalleryFilter] = useState("All");

  const { services, savedServiceIds, toggleSavedService, loading } = useCustomerApp();

  const categories = useMemo(() => {
    const fromData = Array.from(new Set(services.map((s) => s.category)));
    const ordered = SERVICE_CATEGORIES.filter((c) => c === "All" || fromData.includes(c));
    const extras = fromData.filter((c) => !ordered.includes(c as typeof ordered[number]));
    return [...ordered, ...extras];
  }, [services]);

  const filteredServices = useMemo(() => {
    const q = query.trim().toLowerCase();
    return services.filter((service) => {
      const catMatch = category === "All" || service.category === category;
      const textMatch =
        !q ||
        `${service.name} ${service.category} ${service.description}`.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [services, category, query]);

  const filteredGallery = useMemo(() => {
    if (galleryFilter === "All") return GALLERY_PORTFOLIO;
    return GALLERY_PORTFOLIO.filter((item) => item.category === galleryFilter);
  }, [galleryFilter]);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div>
        <span className="eyebrow">
          <Sparkles size={13} /> Curated by Padma
        </span>
        <h1 style={{ margin: "4px 0 6px", fontSize: "1.75rem" }}>Explore Studio</h1>
        <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--muted)" }}>
          Makeup, Hair Styling, Aari Work, Parlour Services &amp; Bridal Showcase.
        </p>
      </div>

      {/* Top segmented switcher */}
      <div
        role="tablist"
        aria-label="Explore sections"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          gap: 6,
          padding: 4,
          borderRadius: 16,
          background: "var(--blush)",
          border: "1px solid var(--line)",
        }}
      >
        {(
          [
            ["services", "Services"],
            ["bridal", "Bridal"],
            ["gallery", "Gallery"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            style={{
              minHeight: 44,
              borderRadius: 12,
              border: 0,
              fontWeight: 700,
              fontSize: "0.84rem",
              cursor: "pointer",
              background: tab === key ? "var(--burgundy)" : "transparent",
              color: tab === key ? "#fff" : "var(--burgundy-deep)",
              transition: "all 0.15s ease",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "services" && (
        <>
          <label className="search-bar">
            <Search size={18} color="var(--muted)" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search makeup, hair, Aari, facial..."
              aria-label="Search studio services"
            />
          </label>

          <div className="chips-scroll" role="group" aria-label="Service categories">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`chip-btn ${category === cat ? "active" : ""}`}
                onClick={() => setCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="services-stack">
              <ServiceCardSkeleton />
              <ServiceCardSkeleton />
              <ServiceCardSkeleton />
            </div>
          ) : filteredServices.length === 0 ? (
            <div className="surface-card" style={{ textAlign: "center", padding: 28 }}>
              <p style={{ margin: "0 0 12px", color: "var(--muted)" }}>
                No matching services found.
              </p>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setCategory("All");
                  setQuery("");
                }}
              >
                Show all services
              </button>
            </div>
          ) : (
            <div className="services-stack">
              {filteredServices.map((service) => {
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
                          aria-label={saved ? `Unsave ${service.name}` : `Save ${service.name}`}
                          onClick={() => toggleSavedService(service.id)}
                        >
                          <Heart size={17} fill={saved ? "currentColor" : "none"} />
                        </button>
                        <Link href={`/book?service=${service.id}`} className="btn btn-primary btn-sm">
                          Book Now
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === "bridal" && (
        <div style={{ display: "grid", gap: 12 }}>
          <div className="surface-card" style={{ background: "linear-gradient(135deg, var(--burgundy-deep), var(--burgundy))", color: "#fffaf3" }}>
            <span style={{ fontSize: "0.7rem", fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: "#e6c173" }}>
              Padma Bridal Journey
            </span>
            <h2 style={{ color: "#fffaf3", margin: "4px 0 6px", fontSize: "1.35rem" }}>
              Consultation · Trial · Rituals · Muhurtham
            </h2>
            <p style={{ margin: 0, fontSize: "0.84rem", color: "#f1dae2", lineHeight: 1.5 }}>
              Every bridal package is personally guided by Padma so your look matches your silk saree, jewellery and ceremony timing.
            </p>
          </div>

          {bridalPackages.map((pkg, idx) => (
            <article
              key={pkg.name}
              className="surface-card"
              style={{
                borderColor: idx === 1 ? "var(--gold)" : "var(--line)",
                display: "grid",
                gap: 10,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <div>
                  {idx === 1 && (
                    <span className="service-badge" style={{ marginBottom: 6, background: "#fff4dc", color: "#8f5400" }}>
                      Most Popular
                    </span>
                  )}
                  <h3 style={{ margin: 0, fontSize: "1.2rem" }}>{pkg.name}</h3>
                </div>
                <div style={{ textAlign: "right" }}>
                  <small style={{ display: "block", fontSize: "0.68rem", color: "var(--muted)" }}>Starting from</small>
                  <strong style={{ fontFamily: "Georgia, serif", fontSize: "1.25rem", color: "var(--burgundy)" }}>
                    {formatInr(pkg.price)}
                  </strong>
                </div>
              </div>
              <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--muted)" }}>{pkg.description}</p>
              <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 6 }}>
                {pkg.features.map((f) => (
                  <li key={f} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.82rem", color: "var(--ink)" }}>
                    <Check size={15} color="var(--wine)" /> {f}
                  </li>
                ))}
              </ul>
              <Link href={`/book?service=${pkg.serviceCode}`} className="btn btn-primary btn-sm btn-full">
                Book Consultation / Trial
              </Link>
            </article>
          ))}
        </div>
      )}

      {tab === "gallery" && (
        <div style={{ display: "grid", gap: 12 }}>
          <div className="chips-scroll" role="group" aria-label="Gallery filter">
            {["All", "Makeup", "Hair", "Aari Work", "Parlour"].map((cat) => (
              <button
                key={cat}
                type="button"
                className={`chip-btn ${galleryFilter === cat ? "active" : ""}`}
                onClick={() => setGalleryFilter(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="gallery-grid">
            {filteredGallery.map((item) => (
              <article key={item.id} className="gallery-card">
                <div className="gallery-photo-wrap">
                  <div className="gallery-photo-frame">
                    <Image
                      src="/images/padma-bride.png"
                      alt={item.title}
                      fill
                      sizes="110px"
                    />
                  </div>
                </div>
                <div className="gallery-card-body">
                  <span className="service-badge" style={{ width: "fit-content" }}>{item.category}</span>
                  <h4>{item.title}</h4>
                  <p>{item.caption}</p>
                  <Link
                    href={`/book?service=${item.serviceId}`}
                    style={{
                      marginTop: 6,
                      fontSize: "0.78rem",
                      fontWeight: 800,
                      color: "var(--wine)",
                      minHeight: 36,
                      display: "inline-flex",
                      alignItems: "center",
                    }}
                  >
                    Book this style →
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ExplorePage() {
  return (
    <Suspense fallback={<ServiceCardSkeleton />}>
      <ExploreContent />
    </Suspense>
  );
}
