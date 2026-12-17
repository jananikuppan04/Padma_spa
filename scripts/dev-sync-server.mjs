import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const PORT = 3099;
const DATA_FILE = path.resolve(process.cwd(), ".padma-dev-store.json");

const defaultState = {
  services: [
    {
      id: "bridal-signature",
      name: "Signature Bridal Makeup",
      category: "Makeup",
      duration: 150,
      price: 8500,
      priceMin: 7500,
      priceMax: 10500,
      depositPercent: 30,
      description: "HD bridal makeup, saree draping, hair styling and finishing touches.",
      image: "/images/categories/makeup.jpg",
      active: true,
      featured: true,
    },
    {
      id: "bridal-trial",
      name: "Bridal Makeup Trial",
      category: "Makeup",
      duration: 90,
      price: 2500,
      priceMin: 2000,
      priceMax: 3000,
      depositPercent: 30,
      description: "A consultation and complete trial to finalize your wedding-day look.",
      image: "/images/categories/makeup.jpg",
      active: true,
      featured: true,
    },
    {
      id: "party-makeup",
      name: "Party Makeup",
      category: "Makeup",
      duration: 75,
      price: 3500,
      priceMin: 3000,
      priceMax: 4500,
      depositPercent: 30,
      description: "Camera-ready makeup tailored to your outfit, event and personal style.",
      image: "/images/categories/makeup.jpg",
      active: true,
    },
    {
      id: "hair-styling",
      name: "Hair Styling",
      category: "Hair",
      duration: 60,
      price: 1800,
      priceMin: 1500,
      priceMax: 2500,
      depositPercent: 30,
      description: "Contemporary, traditional and occasion hairstyles with secure finishing.",
      image: "/images/categories/hair.jpg",
      active: true,
      featured: true,
    },
    {
      id: "aari-blouse",
      name: "Custom Aari Blouse Work",
      category: "Aari Work",
      duration: 60,
      price: 3000,
      priceMin: 2500,
      priceMax: 5000,
      depositPercent: 30,
      description: "Handmade Aari embroidery consultation and design planning.",
      image: "/images/categories/aari.jpg",
      active: true,
    },
    {
      id: "glow-facial",
      name: "Signature Glow Facial",
      category: "Skin",
      duration: 60,
      price: 2499,
      priceMin: 2000,
      priceMax: 3000,
      depositPercent: 30,
      description: "A brightening and hydrating facial for smooth, celebration-ready skin.",
      image: "/images/categories/skin.jpg",
      active: true,
    },
    {
      id: "hair-spa",
      name: "Nourishing Hair Spa",
      category: "Hair",
      duration: 75,
      price: 1999,
      priceMin: 1800,
      priceMax: 2500,
      depositPercent: 30,
      description: "Scalp care, deep conditioning and a relaxing finish for healthier hair.",
      image: "/images/categories/hair.jpg",
      active: true,
    },
    {
      id: "full-parlour",
      name: "Complete Parlour Care",
      category: "Parlour",
      duration: 120,
      price: 2999,
      priceMin: 2500,
      priceMax: 3800,
      depositPercent: 30,
      description: "Threading, waxing, manicure, pedicure and essential grooming in one visit.",
      image: "/images/categories/parlour.jpg",
      active: true,
    },
  ],
  workingHours: [
    { isoDay: 1, dayLabel: "Monday", opensAt: "09:00", closesAt: "18:00", isClosed: false },
    { isoDay: 2, dayLabel: "Tuesday", opensAt: "09:00", closesAt: "18:00", isClosed: false },
    { isoDay: 3, dayLabel: "Wednesday", opensAt: "09:00", closesAt: "18:00", isClosed: false },
    { isoDay: 4, dayLabel: "Thursday", opensAt: "09:00", closesAt: "20:00", isClosed: false },
    { isoDay: 5, dayLabel: "Friday", opensAt: "09:00", closesAt: "20:00", isClosed: false },
    { isoDay: 6, dayLabel: "Saturday", opensAt: "09:00", closesAt: "18:00", isClosed: false },
    { isoDay: 7, dayLabel: "Sunday", opensAt: "09:00", closesAt: "18:00", isClosed: false },
  ],
  studioSettings: {
    studioName: "Padma Spa",
    subtitle: "Bridal Studio",
    tagline: "Look & feel beautiful. The best service. The best styles.",
    phone: "+91 95431 02039",
    whatsappNumber: "919543102039",
    address: "47, Puthupalayam, Playerpalayam, Kanchipuram, Tamil Nadu 631501",
    bookingNotice: "Bridal & celebration inquiries open — share your program details",
    heroImageUrl: "/images/padma-bride.png",
    defaultDepositPercent: 30,
  },
  galleryItems: [
    {
      id: "kanchipuram-bridal",
      title: "Signature Kanchipuram Bride",
      category: "Makeup",
      caption: "Luminous bridal finish paired with classic temple jewellery & jasmine.",
      serviceId: "bridal-signature",
      image: "/images/padma-bride.png",
      sortOrder: 1,
      active: true,
    },
    {
      id: "traditional-hair",
      title: "Traditional Bridal Jadai & Hair",
      category: "Hair",
      caption: "Secure floral hair styling crafted for long muhurtham ceremonies.",
      serviceId: "hair-styling",
      image: "/images/categories/hair.jpg",
      sortOrder: 2,
      active: true,
    },
    {
      id: "aari-embroidery",
      title: "Custom Aari Blouse Craft",
      category: "Aari Work",
      caption: "Hand-embroidered zari, beads and custom silk blouse planning.",
      serviceId: "aari-blouse",
      image: "/images/categories/aari.jpg",
      sortOrder: 3,
      active: true,
    },
    {
      id: "bridal-trial-session",
      title: "Bridal Look Trial & Consultation",
      category: "Makeup",
      caption: "Shade matching and draping preview ahead of the wedding day.",
      serviceId: "bridal-trial",
      image: "/images/categories/makeup.jpg",
      sortOrder: 4,
      active: true,
    },
    {
      id: "pre-bridal-glow",
      title: "Pre-Bridal Skin & Glow Ritual",
      category: "Skin",
      caption: "Calm skin prep and brightening facial rituals ahead of celebrations.",
      serviceId: "glow-facial",
      image: "/images/categories/skin.jpg",
      sortOrder: 5,
      active: true,
    },
    {
      id: "complete-parlour-care",
      title: "Complete Parlour Care",
      category: "Parlour",
      caption: "Relaxing full-service grooming and beauty rituals under one roof.",
      serviceId: "full-parlour",
      image: "/images/categories/parlour.jpg",
      sortOrder: 6,
      active: true,
    },
  ],
  blockedDates: [],
  bookings: [],
  transactions: [],
  updatedAt: new Date().toISOString(),
};

function loadState() {
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(defaultState, null, 2));
    return structuredClone(defaultState);
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    // Backfill priceMin/priceMax on existing local store files if missing
    if (Array.isArray(parsed.services)) {
      parsed.services = parsed.services.map((svc) => {
        const def = defaultState.services.find((d) => d.id === svc.id);
        return {
          ...def,
          ...svc,
          priceMin: svc.priceMin ?? def?.priceMin ?? Math.max(500, Math.floor((svc.price * 0.85) / 100) * 100),
          priceMax: svc.priceMax ?? def?.priceMax ?? Math.ceil((svc.price * 1.2) / 100) * 100,
          image: svc.image ?? def?.image ?? "/images/categories/parlour.jpg",
        };
      });
    }
    if (!parsed.galleryItems) parsed.galleryItems = structuredClone(defaultState.galleryItems);
    if (!parsed.studioSettings.heroImageUrl) {
      parsed.studioSettings.heroImageUrl = defaultState.studioSettings.heroImageUrl;
    }
    return parsed;
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState(next) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(next, null, 2));
}

const clients = new Set();

function broadcast(payload) {
  const msg = `data: ${JSON.stringify(payload)}\n\n`;
  for (const res of clients) {
    try {
      res.write(msg);
    } catch {
      clients.delete(res);
    }
  }
}

const server = http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,PUT,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.url === "/health" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  if (req.url === "/events" && req.method === "GET") {
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    res.write(`data: ${JSON.stringify({ type: "connected" })}\n\n`);
    clients.add(res);
    req.on("close", () => clients.delete(res));
    return;
  }

  if (req.url === "/state" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(loadState()));
    return;
  }

  if (req.url === "/state" && req.method === "PUT") {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      try {
        const parsed = JSON.parse(body);
        parsed.updatedAt = new Date().toISOString();
        saveState(parsed);
        broadcast({ type: "update", updatedAt: parsed.updatedAt });
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(parsed));
      } catch {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Invalid JSON payload" }));
      }
    });
    return;
  }

  res.writeHead(404);
  res.end();
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`[padma-dev-sync] Listening on http://127.0.0.1:${PORT}`);
});
