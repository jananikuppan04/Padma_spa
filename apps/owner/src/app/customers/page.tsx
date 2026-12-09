"use client";

import { buildWhatsAppUrl, formatInr, type CustomerSummary } from "@padma/shared";
import { MessageCircle, Phone, Search, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useOwnerApp } from "@/components/owner-context";
import { ownerStore } from "@/lib/store";

export default function OwnerCustomersPage() {
  const { bookings, transactions } = useOwnerApp();
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [query, setQuery] = useState("");

  useEffect(() => {
    void ownerStore.listCustomerSummaries().then(setCustomers).catch(() => setCustomers([]));
  }, [bookings, transactions]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) =>
      `${c.name} ${c.phone} ${c.email}`.toLowerCase().includes(q),
    );
  }, [customers, query]);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div>
        <span className="eyebrow">
          <Users size={13} /> Client Directory
        </span>
        <h1 style={{ margin: "4px 0 4px", fontSize: "1.65rem" }}>Customers ({customers.length})</h1>
        <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--muted)" }}>
          Built strictly from real bookings and recorded studio transactions.
        </p>
      </div>

      <div className="panel" style={{ padding: "8px 12px", display: "flex", alignItems: "center", gap: 10 }}>
        <Search size={18} color="var(--muted)" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search customer by name, phone or email..."
          aria-label="Search customers"
          style={{ border: 0, outline: 0, width: "100%", minHeight: 38, background: "transparent" }}
        />
      </div>

      {filtered.length === 0 ? (
        <div className="panel" style={{ textAlign: "center", padding: 28 }}>
          <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.88rem" }}>
            No customer records yet. Clients appear here automatically after their first booking.
          </p>
        </div>
      ) : (
        <section style={{ display: "grid", gap: 10 }}>
          {filtered.map((client) => {
            const waHref = buildWhatsAppUrl(
              client.phone,
              `Hello ${client.name}, warm greetings from Padma Spa Bridal Studio!`,
            );
            return (
              <article key={client.key} className="panel" style={{ display: "grid", gap: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <div>
                    <h2 style={{ margin: "0 0 2px", fontSize: "1.1rem" }}>{client.name}</h2>
                    <span style={{ display: "block", fontSize: "0.82rem", color: "var(--muted)" }}>
                      {client.phone} {client.email ? `· ${client.email}` : ""}
                    </span>
                  </div>
                  <strong style={{ color: "var(--burgundy)", fontSize: "0.95rem" }}>
                    {formatInr(client.recordedPaid)} paid
                  </strong>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 14px", fontSize: "0.78rem", color: "var(--muted)" }}>
                  <span>Bookings: <strong>{client.totalBookings}</strong></span>
                  <span>Completed: <strong>{client.completedBookings}</strong></span>
                  {client.nextDate && <span>Next visit: <strong>{client.nextDate}</strong></span>}
                  {!client.nextDate && client.lastDate && <span>Last visit: <strong>{client.lastDate}</strong></span>}
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <a href={`tel:${client.phone.replace(/\s+/g, "")}`} className="btn btn-outline btn-sm">
                    <Phone size={15} /> Call
                  </a>
                  <a href={waHref} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm">
                    <MessageCircle size={15} /> WhatsApp
                  </a>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
