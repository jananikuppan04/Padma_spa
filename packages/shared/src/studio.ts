import type { BridalPackage, GalleryItem, Service, Staff, StudioSettings, WorkingHour } from "./types";

export const DEFAULT_STUDIO_SETTINGS: StudioSettings = {
  studioName: "Padma Spa",
  subtitle: "Bridal Studio",
  tagline: "Look & feel beautiful. The best service. The best styles.",
  phone: "+91 95431 02039",
  whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "919543102039",
  address: "47, Puthupalayam, Playerpalayam, Kanchipuram, Tamil Nadu 631501",
  bookingNotice: "Bridal & celebration inquiries open — share your program details",
  heroImageUrl: "/images/padma-bride.png",
  defaultDepositPercent: 30,
};

export const STUDIO_IMAGE_PRESETS = [
  { label: "Padma Bridal Portrait (Home)", url: "/images/padma-bride.png" },
  { label: "Bridal & Party Makeup", url: "/images/categories/makeup.jpg" },
  { label: "South Indian Bridal Hair", url: "/images/categories/hair.jpg" },
  { label: "Custom Aari Embroidery", url: "/images/categories/aari.jpg" },
  { label: "Parlour & Spa Ritual", url: "/images/categories/parlour.jpg" },
  { label: "Signature Glow Facial", url: "/images/categories/skin.jpg" },
] as const;

export const studio = {
  name: DEFAULT_STUDIO_SETTINGS.studioName,
  subtitle: DEFAULT_STUDIO_SETTINGS.subtitle,
  tagline: DEFAULT_STUDIO_SETTINGS.tagline,
  phone: DEFAULT_STUDIO_SETTINGS.phone,
  phoneLink: "tel:+919543102039",
  whatsappNumber: DEFAULT_STUDIO_SETTINGS.whatsappNumber,
  address: DEFAULT_STUDIO_SETTINGS.address,
  hours: [
    "Monday–Wednesday: 9:00 AM–6:00 PM",
    "Thursday–Friday: 9:00 AM–8:00 PM",
    "Saturday–Sunday: 9:00 AM–6:00 PM",
  ],
};

export const SERVICE_CATEGORIES = [
  "All",
  "Makeup",
  "Hair",
  "Aari Work",
  "Parlour",
  "Skin",
] as const;

export const PROGRAM_TYPES = [
  "Wedding / Muhurtham",
  "Engagement / Reception",
  "Party / Family Function",
  "Bridal Trial & Consultation",
  "Custom Aari Design Discussion",
  "Regular Studio Parlour Care",
] as const;

export const PREFERRED_SESSIONS = [
  "Early Morning (Before 9 AM)",
  "Morning (9 AM – 12 PM)",
  "Afternoon (12 PM – 4 PM)",
  "Evening (4 PM – 8 PM)",
  "Flexible / Discuss with Padma",
] as const;

export function getCategoryImage(category: string): string {
  const key = category.trim().toLowerCase();
  if (key.includes("makeup")) return "/images/categories/makeup.jpg";
  if (key.includes("hair")) return "/images/categories/hair.jpg";
  if (key.includes("aari")) return "/images/categories/aari.jpg";
  if (key.includes("skin")) return "/images/categories/skin.jpg";
  return "/images/categories/parlour.jpg";
}

export const services: Service[] = [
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
];

export const SINGLE_ARTIST_ID = "padma-owner";

export const staff: Staff[] = [
  {
    id: SINGLE_ARTIST_ID,
    name: "Padma",
    role: "Owner & Lead Artist",
    active: true,
    services: services.map((service) => service.id),
  },
];

export const DEFAULT_WORKING_HOURS: WorkingHour[] = [
  { isoDay: 1, dayLabel: "Monday", opensAt: "09:00", closesAt: "18:00", isClosed: false },
  { isoDay: 2, dayLabel: "Tuesday", opensAt: "09:00", closesAt: "18:00", isClosed: false },
  { isoDay: 3, dayLabel: "Wednesday", opensAt: "09:00", closesAt: "18:00", isClosed: false },
  { isoDay: 4, dayLabel: "Thursday", opensAt: "09:00", closesAt: "20:00", isClosed: false },
  { isoDay: 5, dayLabel: "Friday", opensAt: "09:00", closesAt: "20:00", isClosed: false },
  { isoDay: 6, dayLabel: "Saturday", opensAt: "09:00", closesAt: "18:00", isClosed: false },
  { isoDay: 7, dayLabel: "Sunday", opensAt: "09:00", closesAt: "18:00", isClosed: false },
];

export const timeSlots = [
  "09:00 AM",
  "09:30 AM",
  "10:00 AM",
  "10:30 AM",
  "11:00 AM",
  "11:30 AM",
  "12:00 PM",
  "12:30 PM",
  "01:00 PM",
  "01:30 PM",
  "02:00 PM",
  "02:30 PM",
  "03:00 PM",
  "03:30 PM",
  "04:00 PM",
  "04:30 PM",
  "05:00 PM",
  "05:30 PM",
  "06:00 PM",
  "06:30 PM",
];

export const bridalPackages: BridalPackage[] = [
  {
    name: "Classic Bride",
    price: 32000,
    priceMin: 28000,
    priceMax: 36000,
    description: "Essential bridal makeup, hair styling and saree draping.",
    features: ["HD makeup", "Traditional hair styling", "Saree draping", "Lashes"],
    serviceCode: "bridal-signature",
    image: "/images/categories/makeup.jpg",
  },
  {
    name: "Signature Bride",
    price: 52000,
    priceMin: 48000,
    priceMax: 60000,
    description: "A complete plan from consultation and trial to the wedding day.",
    features: ["Consultation & trial", "Airbrush makeup", "Premium hairstyle", "Skin prep ritual"],
    serviceCode: "bridal-trial",
    image: "/images/categories/hair.jpg",
  },
  {
    name: "Royal Bride",
    price: 85000,
    priceMin: 75000,
    priceMax: 95000,
    description: "Multi-event artistry and personal support for the full celebration.",
    features: ["Two event looks", "Premium products", "Pre-bridal ritual", "On-location support"],
    serviceCode: "bridal-signature",
    image: "/images/categories/aari.jpg",
  },
];

export const GALLERY_PORTFOLIO = [
  {
    id: "kanchipuram-bridal",
    title: "Signature Kanchipuram Bride",
    category: "Makeup",
    caption: "Luminous bridal finish paired with classic temple jewellery & jasmine.",
    serviceId: "bridal-signature",
    image: "/images/padma-bride.png",
  },
  {
    id: "traditional-hair",
    title: "Traditional Bridal Jadai & Hair",
    category: "Hair",
    caption: "Secure floral hair styling crafted for long muhurtham ceremonies.",
    serviceId: "hair-styling",
    image: "/images/categories/hair.jpg",
  },
  {
    id: "aari-embroidery",
    title: "Custom Aari Blouse Craft",
    category: "Aari Work",
    caption: "Hand-embroidered zari, beads and custom silk blouse planning.",
    serviceId: "aari-blouse",
    image: "/images/categories/aari.jpg",
  },
  {
    id: "bridal-trial-session",
    title: "Bridal Look Trial & Consultation",
    category: "Makeup",
    caption: "Shade matching and draping preview ahead of the wedding day.",
    serviceId: "bridal-trial",
    image: "/images/categories/makeup.jpg",
  },
  {
    id: "pre-bridal-glow",
    title: "Pre-Bridal Skin & Glow Ritual",
    category: "Skin",
    caption: "Calm skin prep and brightening facial rituals ahead of celebrations.",
    serviceId: "glow-facial",
    image: "/images/categories/skin.jpg",
  },
  {
    id: "complete-parlour-care",
    title: "Complete Parlour Care",
    category: "Parlour",
    caption: "Relaxing full-service grooming and beauty rituals under one roof.",
    serviceId: "full-parlour",
    image: "/images/categories/parlour.jpg",
  },
] as const;

export const DEFAULT_GALLERY_ITEMS: GalleryItem[] = GALLERY_PORTFOLIO.map((item, idx) => ({
  id: item.id,
  title: item.title,
  category: item.category,
  caption: item.caption,
  serviceId: item.serviceId,
  image: item.image,
  sortOrder: idx + 1,
  active: true,
}));
