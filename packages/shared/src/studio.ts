import type { BridalPackage, Service, Staff, StudioSettings, WorkingHour } from "./types";

export const DEFAULT_STUDIO_SETTINGS: StudioSettings = {
  studioName: "Padma Spa",
  subtitle: "Bridal Studio",
  tagline: "Look & feel beautiful. The best service. The best styles.",
  phone: "+91 95431 02039",
  whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "919543102039",
  address: "47, Puthupalayam, Playerpalayam, Kanchipuram, Tamil Nadu 631501",
  bookingNotice: "Bridal bookings are open — reserve your date early",
  defaultDepositPercent: 30,
};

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

export const services: Service[] = [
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
    description: "Essential bridal makeup, hair styling and saree draping.",
    features: ["HD makeup", "Traditional hair styling", "Saree draping", "Lashes"],
    serviceCode: "bridal-signature",
  },
  {
    name: "Signature Bride",
    price: 52000,
    description: "A complete plan from consultation and trial to the wedding day.",
    features: ["Consultation & trial", "Airbrush makeup", "Premium hairstyle", "Skin prep ritual"],
    serviceCode: "bridal-trial",
  },
  {
    name: "Royal Bride",
    price: 85000,
    description: "Multi-event artistry and personal support for the full celebration.",
    features: ["Two event looks", "Premium products", "Pre-bridal ritual", "On-location support"],
    serviceCode: "bridal-signature",
  },
];

export const GALLERY_PORTFOLIO = [
  {
    id: "kanchipuram-bridal",
    title: "Signature Kanchipuram Bride",
    category: "Makeup",
    caption: "Luminous bridal finish paired with classic temple jewellery & jasmine.",
    serviceId: "bridal-signature",
  },
  {
    id: "traditional-hair",
    title: "Traditional Bridal Jadai & Hair",
    category: "Hair",
    caption: "Secure floral hair styling crafted for long muhurtham ceremonies.",
    serviceId: "hair-styling",
  },
  {
    id: "aari-embroidery",
    title: "Custom Aari Blouse Craft",
    category: "Aari Work",
    caption: "Hand-embroidered zari, beads and custom silk blouse planning.",
    serviceId: "aari-blouse",
  },
  {
    id: "bridal-trial-session",
    title: "Bridal Look Trial & Consultation",
    category: "Makeup",
    caption: "Shade matching and draping preview ahead of the wedding day.",
    serviceId: "bridal-trial",
  },
  {
    id: "pre-bridal-glow",
    title: "Pre-Bridal Skin & Spa Ritual",
    category: "Parlour",
    caption: "Calm skin prep, glow facials and complete parlour grooming.",
    serviceId: "glow-facial",
  },
  {
    id: "party-occasion",
    title: "Reception & Sangeet Glam",
    category: "Makeup",
    caption: "Soft-glam evening artistry tailored to silk and contemporary wear.",
    serviceId: "party-makeup",
  },
] as const;
