"use client";

import { formatInr, SERVICE_CATEGORIES, type Service } from "@padma/shared";
import { Check, Edit3, Plus, Scissors, X } from "lucide-react";
import { FormEvent, useState } from "react";
import { useOwnerApp } from "@/components/owner-context";
import { ownerStore } from "@/lib/store";

const CATEGORIES = SERVICE_CATEGORIES.filter((c) => c !== "All");

export default function OwnerServicesPage() {
  const { services, refreshAll } = useOwnerApp();
  const [editing, setEditing] = useState<Service | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>("Makeup");
  const [duration, setDuration] = useState("60");
  const [price, setPrice] = useState("");
  const [depositPercent, setDepositPercent] = useState("30");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function startEdit(s: Service) {
    setEditing(s);
    setShowAdd(false);
    setName(s.name);
    setCategory(s.category);
    setDuration(String(s.duration));
    setPrice(String(s.price));
    setDepositPercent(String(s.depositPercent));
    setDescription(s.description);
    setError("");
  }

  function startAdd() {
    setEditing(null);
    setShowAdd(true);
    setName("");
    setCategory("Makeup");
    setDuration("60");
    setPrice("");
    setDepositPercent("30");
    setDescription("");
    setError("");
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setError("");
    setSaving(true);
    try {
      await ownerStore.updateService(editing.id, {
        name,
        category,
        duration: Number(duration),
        price: Number(price),
        depositPercent: Number(depositPercent),
        description,
      });
      setEditing(null);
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
    setSaving(true);
    try {
      await ownerStore.createService({
        name,
        category,
        duration: Number(duration),
        price: Number(price),
        depositPercent: Number(depositPercent),
        description,
      });
      setShowAdd(false);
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

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
        <div>
          <span className="eyebrow">
            <Scissors size={13} /> Catalogue Control
          </span>
          <h1 style={{ margin: "4px 0 4px", fontSize: "1.65rem" }}>Services &amp; Pricing</h1>
          <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--muted)" }}>
            Updates sync immediately to the Padma Spa Customer App.
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={startAdd}>
          <Plus size={16} /> Add Service
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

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
                <label htmlFor="svc-dur">Duration (minutes)</label>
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
                <label htmlFor="svc-price">Price (INR)</label>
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
              <Check size={16} /> {saving ? "Saving..." : editing ? "Save Service Changes" : "Create Service"}
            </button>
          </form>
        </section>
      )}

      <section style={{ display: "grid", gap: 10 }}>
        {services.map((service) => (
          <article
            key={service.id}
            className="panel"
            style={{
              opacity: service.active ? 1 : 0.65,
              display: "grid",
              gap: 8,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
              <div>
                <span className="eyebrow">{service.category}</span>
                <h3 style={{ margin: "3px 0 2px", fontSize: "1.08rem" }}>{service.name}</h3>
                <p style={{ margin: 0, fontSize: "0.8rem", color: "var(--muted)" }}>
                  {service.description}
                </p>
              </div>
              <strong style={{ fontFamily: "Georgia, serif", fontSize: "1.15rem", color: "var(--burgundy)", whiteSpace: "nowrap" }}>
                {formatInr(service.price)}
              </strong>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, paddingTop: 8, borderTop: "1px solid var(--line)" }}>
              <span style={{ fontSize: "0.78rem", color: "var(--muted)", fontWeight: 700 }}>
                {service.duration} min · {service.depositPercent}% deposit · {service.active ? "Visible to customers" : "Paused"}
              </span>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => void toggleActive(service)}>
                  {service.active ? "Pause" : "Activate"}
                </button>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => startEdit(service)}>
                  <Edit3 size={14} /> Edit
                </button>
              </div>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
