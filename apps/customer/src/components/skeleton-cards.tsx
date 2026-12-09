export function ServiceCardSkeleton() {
  return (
    <div className="service-card" aria-hidden="true">
      <div className="service-card-top">
        <div className="skeleton" style={{ width: 82, height: 24 }} />
        <div className="skeleton" style={{ width: 64, height: 24 }} />
      </div>
      <div className="skeleton" style={{ width: "68%", height: 22 }} />
      <div className="skeleton" style={{ width: "100%", height: 34 }} />
      <div className="service-card-footer">
        <div className="skeleton" style={{ width: 70, height: 20 }} />
        <div className="skeleton" style={{ width: 110, height: 40 }} />
      </div>
    </div>
  );
}

export function BookingListSkeleton() {
  return (
    <div style={{ display: "grid", gap: 10 }} aria-hidden="true">
      {[1, 2].map((item) => (
        <div key={item} className="surface-card" style={{ display: "grid", gap: 10 }}>
          <div className="skeleton" style={{ width: "45%", height: 20 }} />
          <div className="skeleton" style={{ width: "75%", height: 18 }} />
          <div className="skeleton" style={{ width: "35%", height: 26 }} />
        </div>
      ))}
    </div>
  );
}
