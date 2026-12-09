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
      depositPercent: 30,
      description: "HD bridal makeup, saree draping, hair styling and finishing touches.",
      active: true,
      featured: true,
    },
    {
      id: "bridal-trial",
      name: "Bridal Makeup Trial",
      category: "Makeup",
      duration: 90,
      price: 2500,
      depositPercent: 30,
      description: "A consultation and complete trial to finalize your wedding-day look.",
      active: true,
      featured: true,
    },
    {
      id: "party-makeup",
      name: "Party Makeup",
      category: "Makeup",
      duration: 75,
      price: 3500,
      depositPercent: 30,
      description: "Camera-ready makeup tailored to your outfit, event and personal style.",
      active: true,
    },
    {
      id: "hair-styling",
      name: "Hair Styling",
      category: "Hair",
      duration: 60,
      price: 1800,
      depositPercent: 30,
      description: "Contemporary, traditional and occasion hairstyles with secure finishing.",
      active: true,
      featured: true,
    },
    {
      id: "aari-blouse",
      name: "Custom Aari Blouse Work",
      category: "Aari Work",
      duration: 60,
      price: 3000,
      depositPercent: 30,
      description: "Handmade Aari embroidery consultation and design planning.",
      active: true,
    },
    {
      id: "glow-facial",
      name: "Signature Glow Facial",
      category: "Skin",
      duration: 60,
      price: 2499,
      depositPercent: 30,
      description: "A brightening and hydrating facial for smooth, celebration-ready skin.",
      active: true,
    },
    {
      id: "hair-spa",
      name: "Nourishing Hair Spa",
      category: "Hair",
      duration: 75,
      price: 1999,
      depositPercent: 30,
      description: "Scalp care, deep conditioning and a relaxing finish for healthier hair.",
      active: true,
    },
    {
      id: "full-parlour",
      name: "Complete Parlour Care",
      category: "Parlour",
      duration: 120,
      price: 2999,
      depositPercent: 30,
      description: "Threading, waxing, manicure, pedicure and essential grooming in one visit.",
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
    bookingNotice: "Bridal bookings are open — reserve your date early",
    defaultDepositPercent: 30,
  },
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
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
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
