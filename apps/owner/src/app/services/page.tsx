"use client";

import {
  formatInr,
  formatServicePriceRange,
  getCategoryImage,
  SERVICE_CATEGORIES,
  type GalleryItem,
  type Service,
} from "@padma/shared";
import { Check, Edit3, Images, Plus, Scissors, Sparkles, Trash2, X } from "lucide-react";
import Image from "next/image";
import { FormEvent, useState } from "react";
import { useOwnerApp } from "@/components/owner-context";
import { PhotoPicker } from "@/components/photo-picker";
import { ownerStore } from "@/lib/store";

const CATEGORIES = SERVICE_CATEGORIES.filter((c) => c !== "All");

export default function OwnerServicesPage() {
  const { services, galleryItems, studioSettings, refreshAll } = useOwnerApp();
  const [sectionTab, setSectionTab] = useState<"services" | "photos">("services");

  // Service Form State
  const [editing, setEditing] = useState<Service | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>("Makeup");
  const [duration, setDuration] = useState("60");
  const [price, setPrice] = useState("");
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");
  const [depositPercent, setDepositPercent] = useState("30");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("/images/categories/makeup.jpg");

  // Home Hero Photo State
  const [heroPhotoDraft, setHeroPhotoDraft] = useState<string | null>(null);
  const heroPhoto = heroPhotoDraft ?? studioSettings.heroImageUrl ?? "/images/padma-bride.png";

  // Gallery Form State
  const [editingGallery, setEditingGallery] = useState<GalleryItem | null>(null);
  const [showAddGallery, setShowAddGallery] = useState(false);
  const [gTitle, setGTitle] = useState("");
  const [gCategory, setGCategory] = useState("Makeup");
  const [gCaption, setGCaption] = useState("");
  const [gServiceId, setGServiceId] = useState("bridal-signature");
  const [gImage, setGImage] = useState("/images/padma-bride.png");

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function startEdit(s: Service) {
    setEditing(s);
    setShowAdd(false);
    setName(s.name);
    setCategory(s.category);
    setDuration(String(s.duration));
    setPrice(String(s.price));
    setPriceMin(String(s.priceMin));
    setPriceMax(String(s.priceMax));
    setDepositPercent(String(s.depositPercent));
    setDescription(s.description);
    setImageUrl(s.image || getCategoryImage(s.category));
    setError("");
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function startAdd() {
    setEditing(null);
    setShowAdd(true);
    setName("");
    setCategory("Makeup");
    setDuration("60");
    setPrice("");
    setPriceMin("");
    setPriceMax("");
    setDepositPercent("30");
    setDescription("");
    setImageUrl("/images/categories/makeup.jpg");
    setError("");
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setError("");
    setMessage("");
    setSaving(true);
    try {
      await ownerStore.updateService(editing.id, {
        name,
        category,
        duration: Number(duration),
        price: Number(price),
        priceMin: Number(priceMin),
        priceMax: Number(priceMax),
        depositPercent: Number(depositPercent),
        description,
        image: imageUrl,
      });
      setEditing(null);
      setMessage("Service and photo updated across Customer App.");
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update service.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateService(e: FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);
    try {
      await ownerStore.createService({
        name,
        category,
        duration: Number(duration),
        price: Number(price),
        priceMin: Number(priceMin || price),
        priceMax: Number(priceMax || price),
        depositPercent: Number(depositPercent),
        description,
        image: imageUrl,
      });
      setShowAdd(false);
      setMessage("New service and photo added to Customer App.");
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create service.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(s: Service) {
    await ownerStore.updateService(s.id, { active: !s.active });
    await refreshAll();
  }

  async function saveHeroPhoto() {
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const updated = await ownerStore.updateStudioSettings({ heroImageUrl: heroPhoto });
      setHeroPhotoDraft(updated.heroImageUrl);
      setMessage("Home page portrait photo updated and synced!");
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update home photo.");
    } finally {
      setSaving(false);
    }
  }

  function startAddGallery() {
    setEditingGallery(null);
    setShowAddGallery(true);
    setGTitle("");
    setGCategory("Makeup");
    setGCaption("");
    setGServiceId(services[0]?.id ?? "bridal-signature");
    setGImage("/images/padma-bride.png");
    setError("");
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function startEditGallery(item: GalleryItem) {
    setShowAddGallery(false);
    setEditingGallery(item);
    setGTitle(item.title);
    setGCategory(item.category);
    setGCaption(item.caption);
    setGServiceId(item.serviceId);
    setGImage(item.image);
    setError("");
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSaveGallery(e: FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);
    try {
      if (editingGallery) {
        await ownerStore.updateGalleryItem(editingGallery.id, {
          title: gTitle,
          category: gCategory,
          caption: gCaption,
          serviceId: gServiceId,
          image: gImage,
        });
        setEditingGallery(null);
        setMessage("Gallery picture updated!");
      } else {
        await ownerStore.createGalleryItem({
          title: gTitle,
          category: gCategory,
          caption: gCaption,
          serviceId: gServiceId,
          image: gImage,
        });
        setShowAddGallery(false);
        setMessage("New gallery picture published to Customer App!");
      }
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save gallery picture.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteGallery(id: string) {
    setError("");
    setMessage("");
    try {
      await ownerStore.deleteGalleryItem(id);
      setMessage("Gallery picture removed.");
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to remove gallery picture.");
    }
  }

  return (
    <div style={{ display: "grid", gap: 16, minWidth: 0, maxWidth: "100%" }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: 10, minWidth: 0 }}>
        <div style={{ minWidth: 0, flex: "1 1 210px" }}>
          <span className="eyebrow">
            <Scissors size={13} /> Catalogue &amp; Photos
          </span>
          <h1 style={{ margin: "4px 0 4px", fontSize: "1.55rem" }}>Services, Photos &amp; Gallery</h1>
          <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--muted)" }}>
            Update service prices, upload new service photos, and manage Home &amp; Gallery images.
          </p>
        </div>
        {sectionTab === "services" ? (
          <button type="button" className="btn btn-primary btn-sm" onClick={startAdd}>
            <Plus size={16} /> Add Service
          </button>
        ) : (
          <button type="button" className="btn btn-primary btn-sm" onClick={startAddGallery}>
            <Plus size={16} /> Add Gallery Pic
          </button>
        )}
      </div>

      {/* Section Tabs */}
      <div
        role="tablist"
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 6,
          padding: 4,
          borderRadius: 14,
          background: "#fff",
          border: "1px solid var(--line)",
        }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={sectionTab === "services"}
          onClick={() => setSectionTab("services")}
          style={{
            minHeight: 44,
            borderRadius: 10,
            border: 0,
            fontWeight: 700,
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            background: sectionTab === "services" ? "var(--plum-exec)" : "transparent",
            color: sectionTab === "services" ? "#fff" : "var(--ink)",
          }}
        >
          <Scissors size={15} /> Services ({services.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={sectionTab === "photos"}
          onClick={() => setSectionTab("photos")}
          style={{
            minHeight: 44,
            borderRadius: 10,
            border: 0,
            fontWeight: 700,
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            background: sectionTab === "photos" ? "var(--plum-exec)" : "transparent",
            color: sectionTab === "photos" ? "#fff" : "var(--ink)",
          }}
        >
          <Images size={15} /> Home &amp; Gallery ({galleryItems.length})
        </button>
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {sectionTab === "services" && (
        <>
          {(editing || showAdd) && (
            <section className="panel" style={{ display: "grid", gap: 12, borderColor: "var(--gold)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h2 style={{ margin: 0, fontSize: "1.2rem" }}>
                  {editing ? `Edit: ${editing.name}` : "New Studio Service"}
                </h2>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    setEditing(null);
                    setShowAdd(false);
                  }}
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={editing ? handleSaveEdit : handleCreateService} style={{ display: "grid", gap: 10 }}>
                <PhotoPicker label="Service Photo" value={imageUrl} onChange={setImageUrl} />

                <div className="field">
                  <label htmlFor="svc-name">Service Name</label>
                  <input id="svc-name" value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <div className="field">
                    <label htmlFor="svc-cat">Category</label>
                    <select id="svc-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="svc-dur">Est. Duration (min)</label>
                    <input
                      id="svc-dur"
                      type="number"
                      min={15}
                      max={600}
                      step={15}
                      value={duration}
                      onChange={(e) => setDuration(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <div className="field">
                    <label htmlFor="svc-min">Range Min (INR)</label>
                    <input
                      id="svc-min"
                      type="number"
                      min={0}
                      step="1"
                      value={priceMin}
                      onChange={(e) => setPriceMin(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="svc-max">Range Max (INR)</label>
                    <input
                      id="svc-max"
                      type="number"
                      min={0}
                      step="1"
                      value={priceMax}
                      onChange={(e) => setPriceMax(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <div className="field">
                    <label htmlFor="svc-price">Base Reference Quote (INR)</label>
                    <input
                      id="svc-price"
                      type="number"
                      min={0}
                      step="1"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="svc-dep">Deposit (%)</label>
                    <input
                      id="svc-dep"
                      type="number"
                      min={0}
                      max={100}
                      value={depositPercent}
                      onChange={(e) => setDepositPercent(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="svc-desc">Description</label>
                  <textarea id="svc-desc" value={description} onChange={(e) => setDescription(e.target.value)} />
                </div>
                <button type="submit" className="btn btn-primary btn-full" disabled={saving}>
                  <Check size={16} /> {saving ? "Saving..." : editing ? "Save Service & Photo" : "Create Service"}
                </button>
              </form>
            </section>
          )}

          <section style={{ display: "grid", gap: 10 }}>
            {services.map((service) => {
              const thumb = service.image || getCategoryImage(service.category);
              return (
                <article
                  key={service.id}
                  className="panel"
                  style={{
                    opacity: service.active ? 1 : 0.65,
                    display: "grid",
                    gap: 10,
                  }}
                >
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-start", minWidth: 0 }}>
                    <div style={{ position: "relative", width: 68, height: 68, borderRadius: 14, overflow: "hidden", flexShrink: 0, border: "1px solid var(--line)" }}>
                      <Image src={thumb} alt={service.name} fill sizes="68px" style={{ objectFit: "cover" }} />
                    </div>
                    <div style={{ flex: "1 1 170px", minWidth: 0 }}>
                      <span className="eyebrow">{service.category}</span>
                      <h3 style={{ margin: "2px 0 3px", fontSize: "1.02rem" }}>{service.name}</h3>
                      <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--muted)" }}>
                        {service.description}
                      </p>
                    </div>
                    <div style={{ textAlign: "left", flex: "1 0 100%", display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                      <strong style={{ fontFamily: "Georgia, serif", fontSize: "0.94rem", color: "var(--burgundy)" }}>
                        {formatServicePriceRange(service)}
                      </strong>
                      <small style={{ color: "var(--muted)", fontSize: "0.72rem" }}>
                        Base {formatInr(service.price)}
                      </small>
                    </div>
                  </div>

                  <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8, paddingTop: 8, borderTop: "1px solid var(--line)" }}>
                    <span style={{ fontSize: "0.76rem", color: "var(--muted)", fontWeight: 700 }}>
                      ~{service.duration} min · {service.active ? "Visible to customers" : "Paused"}
                    </span>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => void toggleActive(service)}>
                        {service.active ? "Pause" : "Activate"}
                      </button>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => startEdit(service)}>
                        <Edit3 size={14} /> Edit / Photo
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        </>
      )}

      {sectionTab === "photos" && (
        <div style={{ display: "grid", gap: 14 }}>
          {/* Home Hero Photo Updater */}
          <section className="panel" style={{ display: "grid", gap: 12 }}>
            <div>
              <span className="eyebrow">
                <Sparkles size={13} /> Home Page Feature Photo
              </span>
              <h2 style={{ margin: "4px 0 4px", fontSize: "1.18rem" }}>Home Hero &amp; Artist Portrait</h2>
              <p style={{ margin: 0, fontSize: "0.8rem", color: "var(--muted)" }}>
                Displayed in the Customer App Home banner and Padma artist profile badge.
              </p>
            </div>
            <PhotoPicker label="Home Portrait Photo" value={heroPhoto} onChange={setHeroPhotoDraft} />
            <button type="button" className="btn btn-primary btn-full" disabled={saving} onClick={saveHeroPhoto}>
              <Check size={16} /> {saving ? "Saving..." : "Update Home Photo"}
            </button>
          </section>

          {/* Add / Edit Gallery Picture Form */}
          {(showAddGallery || editingGallery) && (
            <section className="panel" style={{ display: "grid", gap: 12, borderColor: "var(--gold)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h2 style={{ margin: 0, fontSize: "1.18rem" }}>
                  {editingGallery ? "Edit Gallery Picture" : "Add New Gallery Picture"}
                </h2>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    setEditingGallery(null);
                    setShowAddGallery(false);
                  }}
                >
                  <X size={16} />
                </button>
              </div>
              <form onSubmit={handleSaveGallery} style={{ display: "grid", gap: 10 }}>
                <PhotoPicker label="Gallery Photo" value={gImage} onChange={setGImage} />
                <div className="field">
                  <label htmlFor="gal-title">Title</label>
                  <input
                    id="gal-title"
                    value={gTitle}
                    onChange={(e) => setGTitle(e.target.value)}
                    placeholder="e.g. Kanchipuram Silk Muhurtham Look"
                    required
                  />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <div className="field">
                    <label htmlFor="gal-cat">Category</label>
                    <select id="gal-cat" value={gCategory} onChange={(e) => setGCategory(e.target.value)}>
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="gal-svc">Linked Service</label>
                    <select id="gal-svc" value={gServiceId} onChange={(e) => setGServiceId(e.target.value)}>
                      {services.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="gal-cap">Caption</label>
                  <textarea
                    id="gal-cap"
                    value={gCaption}
                    onChange={(e) => setGCaption(e.target.value)}
                    placeholder="Describe the look, saree or ritual..."
                  />
                </div>
                <button type="submit" className="btn btn-primary btn-full" disabled={saving}>
                  <Check size={16} /> {saving ? "Saving..." : editingGallery ? "Save Gallery Changes" : "Publish to Gallery"}
                </button>
              </form>
            </section>
          )}

          {/* Gallery List */}
          <section style={{ display: "grid", gap: 10, minWidth: 0 }}>
            {galleryItems.map((item) => (
              <article key={item.id} className="panel" style={{ display: "grid", gap: 10, minWidth: 0 }}>
                <div style={{ display: "flex", gap: 12, alignItems: "flex-start", minWidth: 0 }}>
                  <div style={{ position: "relative", width: 72, height: 72, borderRadius: 14, overflow: "hidden", flexShrink: 0, border: "1px solid var(--line)" }}>
                    <Image src={item.image} alt={item.title} fill sizes="72px" style={{ objectFit: "cover" }} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <span className="eyebrow">{item.category}</span>
                    <h3 style={{ margin: "2px 0 3px", fontSize: "1rem" }}>{item.title}</h3>
                    <p style={{ margin: 0, fontSize: "0.76rem", color: "var(--muted)" }}>{item.caption}</p>
                  </div>
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, paddingTop: 6, borderTop: "1px solid var(--line)" }}>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => startEditGallery(item)}>
                    <Edit3 size={14} /> Edit
                  </button>
                  <button type="button" className="btn btn-danger btn-sm" aria-label={`Delete ${item.title}`} onClick={() => void handleDeleteGallery(item.id)}>
                    <Trash2 size={14} /> Remove
                  </button>
                </div>
              </article>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}
