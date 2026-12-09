"use client";

import {
  formatInr,
  type PaymentMethod,
  type PaymentType,
} from "@padma/shared";
import { IndianRupee, Plus, Trash2 } from "lucide-react";
import { FormEvent, useMemo, useState } from "react";
import { useOwnerApp } from "@/components/owner-context";
import { ownerStore } from "@/lib/store";

export default function OwnerRevenuePage() {
  const { bookings, transactions, refreshAll } = useOwnerApp();
  const [bookingId, setBookingId] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("upi");
  const [type, setType] = useState<PaymentType>("settlement");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const totals = useMemo(() => {
    const net = transactions.reduce(
      (sum, tx) => sum + (tx.paymentType === "refund" ? -tx.amount : tx.amount),
      0,
    );
    const byMethod = new Map<string, number>();
    for (const tx of transactions) {
      const delta = tx.paymentType === "refund" ? -tx.amount : tx.amount;
      byMethod.set(tx.paymentMethod, (byMethod.get(tx.paymentMethod) ?? 0) + delta);
    }
    return {
      net,
      count: transactions.length,
      upi: byMethod.get("upi") ?? 0,
      cash: byMethod.get("cash") ?? 0,
      cardAndBank: (byMethod.get("card") ?? 0) + (byMethod.get("bank_transfer") ?? 0) + (byMethod.get("razorpay") ?? 0),
    };
  }, [transactions]);

  async function handleRecord(e: FormEvent) {
    e.preventDefault();
    if (!bookingId) {
      setError("Please select the booking this payment belongs to.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await ownerStore.recordTransaction({
        bookingId,
        amount: Number(amount),
        paymentMethod: method,
        paymentType: type,
        referenceNote: note,
      });
      setAmount("");
      setNote("");
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to record transaction.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    await ownerStore.deleteTransaction(id);
    await refreshAll();
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div>
        <span className="eyebrow">
          <IndianRupee size={13} /> Recorded Ledger Only
        </span>
        <h1 style={{ margin: "4px 0 4px", fontSize: "1.65rem" }}>Revenue Dashboard</h1>
        <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--muted)" }}>
          Calculated exclusively from verified, recorded payment transactions. Unpaid bookings are never counted as revenue.
        </p>
      </div>

      {/* KPIs */}
      <div className="kpi-grid">
        <article className="kpi-card">
          <span>Net Recorded Revenue</span>
          <strong>{formatInr(totals.net)}</strong>
        </article>
        <article className="kpi-card">
          <span>Transactions</span>
          <strong>{totals.count}</strong>
        </article>
        <article className="kpi-card">
          <span>UPI Collected</span>
          <strong>{formatInr(totals.upi)}</strong>
        </article>
        <article className="kpi-card">
          <span>Cash Collected</span>
          <strong>{formatInr(totals.cash)}</strong>
        </article>
      </div>

      {/* Record Real Payment Form */}
      <section className="panel" style={{ display: "grid", gap: 12 }}>
        <div>
          <span className="eyebrow">Studio Receipt</span>
          <h2 style={{ margin: "4px 0 4px", fontSize: "1.18rem" }}>Record Received Payment</h2>
        </div>

        {bookings.length === 0 ? (
          <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--muted)" }}>
            Create or receive a booking first before recording a payment against it.
          </p>
        ) : (
          <form onSubmit={handleRecord} style={{ display: "grid", gap: 10 }}>
            <div className="field">
              <label htmlFor="rev-booking">Booking</label>
              <select
                id="rev-booking"
                value={bookingId}
                onChange={(e) => {
                  const id = e.target.value;
                  setBookingId(id);
                  const found = bookings.find((b) => b.id === id);
                  if (found) setAmount(String(found.total));
                }}
                required
              >
                <option value="">Select booking...</option>
                {bookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.reference} · {b.customerName} · {b.serviceName} ({formatInr(b.total)})
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div className="field">
                <label htmlFor="rev-amount">Amount (INR)</label>
                <input
                  id="rev-amount"
                  type="number"
                  min={1}
                  step="1"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="rev-method">Method</label>
                <select id="rev-method" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
                  <option value="upi">UPI</option>
                  <option value="cash">Cash</option>
                  <option value="card">Card</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="razorpay">Razorpay</option>
                </select>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div className="field">
                <label htmlFor="rev-type">Type</label>
                <select id="rev-type" value={type} onChange={(e) => setType(e.target.value as PaymentType)}>
                  <option value="settlement">Settlement</option>
                  <option value="deposit">Deposit</option>
                  <option value="refund">Refund</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="rev-note">Receipt Note (Optional)</label>
                <input
                  id="rev-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="UTR / receipt no."
                />
              </div>
            </div>

            {error && <div className="alert alert-error">{error}</div>}
            <button type="submit" className="btn btn-primary btn-full" disabled={saving}>
              <Plus size={16} /> {saving ? "Recording..." : "Record Payment"}
            </button>
          </form>
        )}
      </section>

      {/* Recorded Transactions Ledger */}
      <section className="panel" style={{ display: "grid", gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: "1.18rem" }}>Transaction History ({transactions.length})</h2>
        {transactions.length === 0 ? (
          <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--muted)" }}>
            No recorded transactions yet. Total revenue is ₹0 until real studio payments are recorded.
          </p>
        ) : (
          <div style={{ display: "grid", gap: 8 }}>
            {transactions.map((tx) => (
              <div
                key={tx.id}
                style={{
                  padding: "10px 12px",
                  borderRadius: 12,
                  background: "var(--bg)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <div>
                  <strong style={{ display: "block", fontSize: "0.9rem" }}>
                    {tx.bookingReference ?? "Booking"} · {tx.customerName ?? "Client"}
                  </strong>
                  <small style={{ color: "var(--muted)" }}>
                    {tx.paymentMethod.toUpperCase()} · {tx.paymentType} · {new Date(tx.recordedAt).toLocaleDateString("en-IN")}
                    {tx.referenceNote ? ` · ${tx.referenceNote}` : ""}
                  </small>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <strong style={{ color: tx.paymentType === "refund" ? "var(--danger)" : "var(--success)" }}>
                    {tx.paymentType === "refund" ? "-" : "+"}
                    {formatInr(tx.amount)}
                  </strong>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    aria-label="Delete transaction"
                    onClick={() => void handleDelete(tx.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
