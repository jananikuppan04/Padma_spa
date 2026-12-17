"use client";

import {
  bridalPackages,
  formatPriceRange,
  formatServicePriceRange,
  getCategoryImage,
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

const CATEGORY_PILLARS = [
  { key: "Makeup", label: "Makeup", defaultRange: [3000, 10500] as const },
  { key: "Hair", label: "Hair Styling", defaultRange: [1500, 2500] as const },
  { key: "Aari Work", label: "Aari Work", defaultRange: [2500, 5000] as const },
  { key: "Parlour", label: "Parlour Care", defaultRange: [2500, 3800] as const },
  { key: "Skin", label: "Glow & Skin", defaultRange: [2000, 3000] as const },
] as const;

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

  const { services, galleryItems, savedServiceIds, toggleSavedService, loading } = useCustomerApp();

  const categoryShowcase = useMemo(
    () =>
      CATEGORY_PILLARS.map((pillar) => {
        const matching = services.filter((s) => s.category === pillar.key);
        const min = matching.length > 0 ? Math.min(...matching.map((m) => m.priceMin)) : pillar.defaultRange[0];
        const max = matching.length > 0 ? Math.max(...matching.map((m) => m.priceMax)) : pillar.defaultRange[1];
        const image = matching[0]?.image || getCategoryImage(pillar.key);
        return { ...pillar, range: [min, max] as const, image };
      }),
    [services],
  );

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
    if (galleryFilter === "All") return galleryItems;
    return galleryItems.filter((item) => item.category === galleryFilter);
  }, [galleryFilter, galleryItems]);

  return (
    <div style={{ display: "grid", gap: 16, minWidth: 0, maxWidth: "100%" }}>
      <div>
        <span className="eyebrow">
          <Sparkles size={13} /> Curated by Padma
        </span>
        <h1 style={{ margin: "4px 0 6px", fontSize: "1.75rem" }}>Explore Studio</h1>
        <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--muted)" }}>
          Browse service categories with approximate price ranges. Final pricing is confirmed based on your event &amp; requirements.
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
          {/* Category Photo Cards */}
          <div style={{ display: "flex", gap: 10, overflowX: "auto", paddingBottom: 4, scrollbarWidth: "none", minWidth: 0, maxWidth: "100%", width: "100%" }}>
            {categoryShowcase.map((cat) => {
              const isActive = category === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setCategory(isActive ? "All" : cat.key)}
                  style={{
                    flex: "0 0 148px",
                    padding: 0,
                    overflow: "hidden",
                    borderRadius: 16,
                    border: isActive ? "2px solid var(--burgundy)" : "1px solid var(--line)",
                    background: isActive ? "var(--blush)" : "#fff",
                    textAlign: "left",
                    cursor: "pointer",
                    boxShadow: "var(--shadow-sm)",
                  }}
                >
                  <div style={{ position: "relative", height: 84, width: "100%" }}>
                    <Image src={cat.image} alt={cat.label} fill sizes="160px" style={{ objectFit: "cover" }} />
                  </div>
                  <div style={{ padding: "8px 10px" }}>
                    <strong style={{ display: "block", fontSize: "0.82rem", color: "var(--burgundy-deep)" }}>
                      {cat.label}
                    </strong>
                    <small style={{ fontSize: "0.69rem", fontWeight: 700, color: "var(--wine)" }}>
                      {formatPriceRange(cat.range[0], cat.range[1])}
                    </small>
                  </div>
                </button>
              );
            })}
          </div>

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
                        Approx. range · Studio or On-Location
                      </small>
                      <div className="service-card-footer">
                        <span className="duration-pill">
                          <Clock3 size={14} /> ~{service.duration} min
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
              Every bridal package is tailored to your silk saree, jewellery, and whether you prefer visiting our studio or getting styled at your marriage hall / venue.
            </p>
          </div>

          {bridalPackages.map((pkg, idx) => (
            <article
              key={pkg.name}
              className="service-card"
              style={{ borderColor: idx === 1 ? "var(--gold)" : "var(--line)" }}
            >
              <div className="service-card-media" style={{ height: 140 }}>
                <Image src={pkg.image} alt={pkg.name} fill sizes="460px" />
                <div className="service-card-media-overlay">
                  <span className="service-badge">{idx === 1 ? "Most Popular" : "Bridal Package"}</span>
                  <span className="service-range-pill">{formatPriceRange(pkg.priceMin, pkg.priceMax)}</span>
                </div>
              </div>
              <div className="service-card-content">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                  <h3 style={{ margin: 0, fontSize: "1.2rem" }}>{pkg.name}</h3>
                  <small style={{ color: "var(--muted)", fontSize: "0.72rem" }}>Approx. range</small>
                </div>
                <p>{pkg.description}</p>
                <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 6 }}>
                  {pkg.features.map((f) => (
                    <li key={f} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.82rem", color: "var(--ink)" }}>
                      <Check size={15} color="var(--wine)" /> {f}
                    </li>
                  ))}
                </ul>
                <Link href={`/book?service=${pkg.serviceCode}`} className="btn btn-primary btn-sm btn-full" style={{ marginTop: 6 }}>
                  Enquire / Book Bridal Program
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      {tab === "gallery" && (
        <div style={{ display: "grid", gap: 12 }}>
          <div className="chips-scroll" role="group" aria-label="Gallery filter">
            {["All", "Makeup", "Hair", "Aari Work", "Parlour", "Skin"].map((cat) => (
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
                  <Image
                    src={item.image}
                    alt={item.title}
                    fill
                    sizes="260px"
                  />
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
                    Enquire for this style →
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
