import {
  DEFAULT_GALLERY_ITEMS,
  DEFAULT_STUDIO_SETTINGS,
  DEFAULT_WORKING_HOURS,
  getCategoryImage,
  SINGLE_ARTIST_ID,
  services as defaultServices,
  staff as defaultStaff,
} from "./studio";
import { getSupabaseClient, isSupabaseConfigured, isSupabaseReachable } from "./supabase";
import type {
  BlockedDate,
  Booking,
  BookingStatus,
  BusySlot,
  CustomerSummary,
  DataSourceMode,
  GalleryItem,
  NewBookingInput,
  NewTransactionInput,
  PaymentStatus,
  Profile,
  Service,
  SignUpResult,
  StudioSettings,
  TransactionRecord,
  VenueType,
  WorkingHour,
} from "./types";
import {
  ACTIVE_BOOKING_STATUSES,
  CONFIRMED_OCCUPYING_STATUSES,
  formatServicePriceRange,
  getNowIndiaMinutes,
  getTodayIndiaDate,
  hasTimeOverlap,
  minutesToTime12,
  normalizePhoneDigits,
  timeToMinutes,
  toIndiaIso,
  validateBookingInput,
  validateServiceInput,
} from "./validation";

const LOCAL_SYNC_URL = "http://127.0.0.1:3099";
const LOCAL_STORE_KEY = "padma-spa-local-store-v4";
const LOCAL_CUSTOMER_KEY = "padma-customer-local-session";
const LOCAL_OWNER_KEY = "padma-owner-local-session";
const LOCAL_CUSTOMER_USERS_KEY = "padma-customer-local-users";

type LocalStoreState = {
  services: Service[];
  galleryItems: GalleryItem[];
  workingHours: WorkingHour[];
  studioSettings: StudioSettings;
  blockedDates: BlockedDate[];
  bookings: Booking[];
  transactions: TransactionRecord[];
  updatedAt: string;
};

type LocalCustomerUser = {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  passwordHash: string;
  glowPoints: number;
};

function createInitialLocalState(): LocalStoreState {
  return {
    services: defaultServices.map((s) => ({ ...s })),
    galleryItems: DEFAULT_GALLERY_ITEMS.map((g) => ({ ...g })),
    workingHours: DEFAULT_WORKING_HOURS.map((w) => ({ ...w })),
    studioSettings: { ...DEFAULT_STUDIO_SETTINGS },
    blockedDates: [],
    bookings: [],
    transactions: [],
    updatedAt: new Date().toISOString(),
  };
}

function isLocalBrowserHost(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1"
  );
}

async function resolveMode(): Promise<DataSourceMode> {
  if (isSupabaseConfigured) {
    const reachable = await isSupabaseReachable();
    if (reachable) return "supabase";
  }
  if (isLocalBrowserHost()) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 700);
      const res = await fetch(`${LOCAL_SYNC_URL}/health`, { signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) return "local-sync";
    } catch {
      // Fall back to local browser storage when dev sync server isn't running
    }
  }
  return "local-browser";
}

function readBrowserStore(): LocalStoreState {
  if (typeof window === "undefined") return createInitialLocalState();
  const raw = window.localStorage.getItem(LOCAL_STORE_KEY);
  if (!raw) {
    const initial = createInitialLocalState();
    window.localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(initial));
    return initial;
  }
  try {
    const parsed = JSON.parse(raw) as LocalStoreState;
    if (!parsed.galleryItems) parsed.galleryItems = DEFAULT_GALLERY_ITEMS.map((g) => ({ ...g }));
    if (!parsed.studioSettings.heroImageUrl) {
      parsed.studioSettings.heroImageUrl = DEFAULT_STUDIO_SETTINGS.heroImageUrl;
    }
    return parsed;
  } catch {
    return createInitialLocalState();
  }
}

function writeBrowserStore(next: LocalStoreState) {
  if (typeof window === "undefined") return;
  next.updatedAt = new Date().toISOString();
  window.localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent("padma-store-change"));
}

async function readLocalState(mode: DataSourceMode): Promise<LocalStoreState> {
  if (mode === "local-sync") {
    const res = await fetch(`${LOCAL_SYNC_URL}/state`, { cache: "no-store" });
    if (res.ok) {
      const parsed = (await res.json()) as LocalStoreState;
      if (!parsed.galleryItems) parsed.galleryItems = DEFAULT_GALLERY_ITEMS.map((g) => ({ ...g }));
      return parsed;
    }
  }
  return readBrowserStore();
}

async function mutateLocalState(
  mode: DataSourceMode,
  mutator: (state: LocalStoreState) => LocalStoreState,
): Promise<LocalStoreState> {
  if (mode === "local-sync") {
    const current = await readLocalState("local-sync");
    const next = mutator(structuredClone(current));
    next.updatedAt = new Date().toISOString();
    const res = await fetch(`${LOCAL_SYNC_URL}/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
    if (!res.ok) throw new Error("Unable to save update to local sync store.");
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("padma-store-change"));
    }
    return (await res.json()) as LocalStoreState;
  }
  const current = readBrowserStore();
  const next = mutator(structuredClone(current));
  writeBrowserStore(next);
  return next;
}

function mapDbService(row: Record<string, unknown>): Service {
  const category = String(row.category ?? "Parlour");
  const price = Number(row.price ?? 0);
  const priceMin =
    row.price_min != null
      ? Number(row.price_min)
      : Math.max(500, Math.floor((price * 0.85) / 100) * 100);
  const priceMax =
    row.price_max != null
      ? Number(row.price_max)
      : Math.ceil((price * 1.2) / 100) * 100;
  return {
    id: String(row.code),
    dbId: String(row.id),
    name: String(row.name),
    category,
    duration: Number(row.duration_minutes ?? 60),
    price,
    priceMin,
    priceMax,
    depositPercent: Number(row.deposit_percent ?? 30),
    description: String(row.description ?? ""),
    image: row.image_url ? String(row.image_url) : getCategoryImage(category),
    active: Boolean(row.active ?? true),
    featured: ["bridal-signature", "bridal-trial", "hair-styling"].includes(String(row.code)),
  };
}

function parsePackedBookingMeta(notesRaw?: string | null) {
  if (!notesRaw) return null;
  const match = notesRaw.match(/\[PadmaInquiry\s+([^\]]+)\]\s*(.*)$/s);
  if (!match) return null;
  const metaPart = match[1];
  const userNotes = match[2]?.trim() || undefined;
  const extract = (key: string) => {
    const m = metaPart.match(new RegExp(`${key}=([^|]+)`));
    return m ? m[1].trim() : undefined;
  };
  return {
    programType: extract("program"),
    venueType: extract("venue") === "on_location" ? ("on_location" as VenueType) : ("studio" as VenueType),
    venueAddress: extract("addr"),
    preferredSession: extract("session"),
    userNotes,
  };
}

function mapDbBooking(row: Record<string, unknown>): Booking {
  const service = (row.services ?? {}) as Record<string, unknown>;
  const artist = (row.staff ?? {}) as Record<string, unknown>;
  const startsAt = new Date(String(row.starts_at));
  const time = startsAt
    .toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Kolkata",
    })
    .toUpperCase();
  const date = startsAt.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const total = Number(row.total_amount ?? service.price ?? 0);
  const priceMin =
    service.price_min != null
      ? Number(service.price_min)
      : Math.max(500, Math.floor((total * 0.85) / 100) * 100);
  const priceMax =
    service.price_max != null
      ? Number(service.price_max)
      : Math.ceil((total * 1.2) / 100) * 100;

  const rawNotes = row.notes ? String(row.notes) : undefined;
  const packed = parsePackedBookingMeta(rawNotes);

  return {
    id: String(row.id),
    reference: String(row.reference),
    customerId: row.customer_id ? String(row.customer_id) : undefined,
    customerName: String(row.customer_name),
    phone: String(row.phone),
    email: String(row.email ?? ""),
    serviceId: String(service.code ?? row.service_code ?? row.service_id),
    serviceName: String(service.name ?? row.service_name ?? "Service"),
    staffId: String(artist.code ?? row.staff_code ?? row.staff_id ?? SINGLE_ARTIST_ID),
    staffName: String(artist.name ?? row.staff_name ?? "Padma"),
    date,
    time,
    preferredSession: String(
      row.preferred_session ?? packed?.preferredSession ?? "Flexible / Discuss with Padma",
    ),
    programType: String(row.program_type ?? packed?.programType ?? "Studio Visit"),
    venueType: (row.venue_type
      ? row.venue_type === "on_location"
        ? "on_location"
        : "studio"
      : packed?.venueType ?? "studio") as VenueType,
    venueAddress: row.venue_address
      ? String(row.venue_address)
      : packed?.venueAddress,
    priceRangeLabel: row.price_range_label
      ? String(row.price_range_label)
      : formatServicePriceRange({ price: total, priceMin, priceMax }),
    duration: Number(service.duration_minutes ?? row.duration_minutes ?? 60),
    total,
    deposit: Number(row.deposit_amount ?? 0),
    paymentStatus: (row.payment_status ? String(row.payment_status) : "unpaid") as PaymentStatus,
    status: String(row.status) as BookingStatus,
    notes: packed ? packed.userNotes : rawNotes,
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function mapDbGalleryItem(row: Record<string, unknown>): GalleryItem {
  return {
    id: String(row.id),
    title: String(row.title ?? ""),
    category: String(row.category ?? "Makeup"),
    caption: String(row.caption ?? ""),
    serviceId: String(row.service_code ?? "bridal-signature"),
    image: String(row.image_url ?? "/images/padma-bride.png"),
    sortOrder: Number(row.sort_order ?? 0),
    active: Boolean(row.active ?? true),
  };
}

const DAY_LABELS = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function mapDbWorkingHour(row: Record<string, unknown>): WorkingHour {
  const isoDay = Number(row.iso_day);
  return {
    id: row.id ? String(row.id) : undefined,
    isoDay,
    dayLabel: DAY_LABELS[isoDay] || `Day ${isoDay}`,
    opensAt: String(row.opens_at ?? "09:00").slice(0, 5),
    closesAt: String(row.closes_at ?? "18:00").slice(0, 5),
    isClosed: Boolean(row.is_closed),
  };
}

function simpleHash(raw: string): string {
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    hash = (hash << 5) - hash + raw.charCodeAt(i);
    hash |= 0;
  }
  return String(hash);
}

function pickSafeFutureTimeForLegacyRpc(date: string): string {
  const today = getTodayIndiaDate();
  if (date > today) return "10:00 AM";
  const nowMins = getNowIndiaMinutes() + 30;
  const rounded = Math.ceil(nowMins / 30) * 30;
  if (rounded >= 9 * 60 && rounded <= 17 * 60) {
    return minutesToTime12(rounded);
  }
  return "05:30 PM";
}

export function createStudioStore(appType: "customer" | "owner") {
  const authStorageKey = appType === "owner" ? "padma-owner-auth" : "padma-customer-auth";

  async function getMode(): Promise<DataSourceMode> {
    return resolveMode();
  }

  async function getStudioSettings(): Promise<StudioSettings> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const { data, error } = await sb.from("studio_settings").select("*").eq("id", 1).maybeSingle();
      if (!error && data) {
        return {
          studioName: String(data.studio_name ?? DEFAULT_STUDIO_SETTINGS.studioName),
          subtitle: String(data.subtitle ?? DEFAULT_STUDIO_SETTINGS.subtitle),
          tagline: String(data.tagline ?? DEFAULT_STUDIO_SETTINGS.tagline),
          phone: String(data.phone ?? DEFAULT_STUDIO_SETTINGS.phone),
          whatsappNumber: String(data.whatsapp_number ?? DEFAULT_STUDIO_SETTINGS.whatsappNumber),
          address: String(data.address ?? DEFAULT_STUDIO_SETTINGS.address),
          bookingNotice: String(data.booking_notice ?? DEFAULT_STUDIO_SETTINGS.bookingNotice),
          heroImageUrl: String(data.hero_image_url ?? DEFAULT_STUDIO_SETTINGS.heroImageUrl),
          defaultDepositPercent: Number(data.default_deposit_percent ?? 30),
        };
      }
      return DEFAULT_STUDIO_SETTINGS;
    }
    const state = await readLocalState(mode);
    return {
      ...DEFAULT_STUDIO_SETTINGS,
      ...state.studioSettings,
    };
  }

  async function updateStudioSettings(patch: Partial<StudioSettings>): Promise<StudioSettings> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const payload: Record<string, unknown> = {
        ...(patch.studioName !== undefined ? { studio_name: patch.studioName } : {}),
        ...(patch.subtitle !== undefined ? { subtitle: patch.subtitle } : {}),
        ...(patch.tagline !== undefined ? { tagline: patch.tagline } : {}),
        ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
        ...(patch.whatsappNumber !== undefined ? { whatsapp_number: patch.whatsappNumber } : {}),
        ...(patch.address !== undefined ? { address: patch.address } : {}),
        ...(patch.bookingNotice !== undefined ? { booking_notice: patch.bookingNotice } : {}),
        ...(patch.heroImageUrl !== undefined ? { hero_image_url: patch.heroImageUrl } : {}),
        ...(patch.defaultDepositPercent !== undefined
          ? { default_deposit_percent: patch.defaultDepositPercent }
          : {}),
      };
      const { data, error } = await sb
        .from("studio_settings")
        .upsert({ id: 1, ...payload }, { onConflict: "id" })
        .select("*")
        .single();
      if (error) {
        if (error.message.includes("Could not find") || error.message.includes("does not exist")) {
          throw new Error(`Please run supabase/migrations/20261209_dual_app_upgrade.sql in Supabase SQL Editor (${error.message}).`);
        }
        throw new Error(error.message);
      }
      if (!data) {
        throw new Error("Unable to save studio settings. Confirm your account has owner role in public.profiles.");
      }
      return {
        studioName: String(data.studio_name ?? DEFAULT_STUDIO_SETTINGS.studioName),
        subtitle: String(data.subtitle ?? DEFAULT_STUDIO_SETTINGS.subtitle),
        tagline: String(data.tagline ?? DEFAULT_STUDIO_SETTINGS.tagline),
        phone: String(data.phone ?? DEFAULT_STUDIO_SETTINGS.phone),
        whatsappNumber: String(data.whatsapp_number ?? DEFAULT_STUDIO_SETTINGS.whatsappNumber),
        address: String(data.address ?? DEFAULT_STUDIO_SETTINGS.address),
        bookingNotice: String(data.booking_notice ?? DEFAULT_STUDIO_SETTINGS.bookingNotice),
        heroImageUrl: String(data.hero_image_url ?? DEFAULT_STUDIO_SETTINGS.heroImageUrl),
        defaultDepositPercent: Number(data.default_deposit_percent ?? 30),
      };
    }
    const next = await mutateLocalState(mode, (state) => ({
      ...state,
      studioSettings: { ...state.studioSettings, ...patch },
    }));
    return next.studioSettings;
  }

  async function listServices(includeInactive = false): Promise<Service[]> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      let query = sb.from("services").select("*").order("created_at", { ascending: true });
      if (!includeInactive) query = query.eq("active", true);
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return (data ?? []).map(mapDbService);
    }
    const state = await readLocalState(mode);
    const list = state.services.map((s) => ({ ...s, image: s.image || getCategoryImage(s.category) }));
    return includeInactive ? list : list.filter((s) => s.active);
  }

  async function createService(input: {
    name: string;
    category: string;
    duration: number;
    price: number;
    priceMin: number;
    priceMax: number;
    depositPercent: number;
    description: string;
    image?: string;
  }): Promise<Service> {
    const validation = validateServiceInput(input);
    if (!validation.valid) throw new Error(validation.error);

    const code =
      input.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 32) +
      "-" +
      Math.floor(100 + Math.random() * 900);

    const chosenImage = input.image?.trim() || getCategoryImage(input.category);

    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const fullPayload = {
        code,
        name: input.name.trim(),
        category: input.category.trim(),
        description: input.description.trim(),
        duration_minutes: input.duration,
        price: input.price,
        price_min: input.priceMin,
        price_max: input.priceMax,
        image_url: chosenImage,
        deposit_percent: input.depositPercent,
        active: true,
      };
      const { data, error } = await sb.from("services").insert(fullPayload).select("*").single();
      if (error) {
        // Fallback if image_url / price_min columns haven't been added via migration yet
        if (error.message.includes("image_url") || error.message.includes("price_min")) {
          const { data: legacyData, error: legacyErr } = await sb
            .from("services")
            .insert({
              code,
              name: input.name.trim(),
              category: input.category.trim(),
              description: input.description.trim(),
              duration_minutes: input.duration,
              price: input.price,
              deposit_percent: input.depositPercent,
              active: true,
            })
            .select("*")
            .single();
          if (legacyErr) throw new Error(legacyErr.message);
          return mapDbService(legacyData);
        }
        throw new Error(error.message);
      }
      return mapDbService(data);
    }

    const created: Service = {
      id: code,
      name: input.name.trim(),
      category: input.category.trim(),
      duration: input.duration,
      price: input.price,
      priceMin: input.priceMin,
      priceMax: input.priceMax,
      depositPercent: input.depositPercent,
      description: input.description.trim(),
      image: chosenImage,
      active: true,
    };
    await mutateLocalState(mode, (state) => ({
      ...state,
      services: [...state.services, created],
    }));
    return created;
  }

  async function updateService(
    serviceCode: string,
    patch: Partial<
      Pick<
        Service,
        "name" | "category" | "duration" | "price" | "priceMin" | "priceMax" | "depositPercent" | "description" | "image" | "active"
      >
    >,
  ): Promise<void> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const fullPatch: Record<string, unknown> = {
        ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
        ...(patch.category !== undefined ? { category: patch.category.trim() } : {}),
        ...(patch.duration !== undefined ? { duration_minutes: patch.duration } : {}),
        ...(patch.price !== undefined ? { price: patch.price } : {}),
        ...(patch.priceMin !== undefined ? { price_min: patch.priceMin } : {}),
        ...(patch.priceMax !== undefined ? { price_max: patch.priceMax } : {}),
        ...(patch.image !== undefined ? { image_url: patch.image } : {}),
        ...(patch.depositPercent !== undefined ? { deposit_percent: patch.depositPercent } : {}),
        ...(patch.description !== undefined ? { description: patch.description.trim() } : {}),
        ...(patch.active !== undefined ? { active: patch.active } : {}),
      };
      const { error } = await sb.from("services").update(fullPatch).eq("code", serviceCode);
      if (error) {
        if (error.message.includes("image_url") || error.message.includes("price_min")) {
          const fallbackPatch = { ...fullPatch };
          delete fallbackPatch.image_url;
          delete fallbackPatch.price_min;
          delete fallbackPatch.price_max;
          const { error: legacyErr } = await sb.from("services").update(fallbackPatch).eq("code", serviceCode);
          if (legacyErr) throw new Error(legacyErr.message);
          throw new Error("Core service details updated, but image_url/price_min columns are not in Supabase yet. Run supabase/migrations/20261209_dual_app_upgrade.sql in SQL Editor.");
        }
        throw new Error(error.message);
      }
      return;
    }

    await mutateLocalState(mode, (state) => ({
      ...state,
      services: state.services.map((s) =>
        s.id === serviceCode
          ? {
              ...s,
              ...patch,
              image: patch.image ?? (patch.category ? getCategoryImage(patch.category) : s.image),
            }
          : s,
      ),
    }));
  }

  async function listGalleryItems(includeInactive = false): Promise<GalleryItem[]> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      let query = sb.from("gallery_items").select("*").order("sort_order", { ascending: true });
      if (!includeInactive) query = query.eq("active", true);
      const { data, error } = await query;
      if (error) {
        return DEFAULT_GALLERY_ITEMS;
      }
      if (!data || data.length === 0) return DEFAULT_GALLERY_ITEMS;
      return data.map(mapDbGalleryItem);
    }
    const state = await readLocalState(mode);
    const items = state.galleryItems ?? DEFAULT_GALLERY_ITEMS;
    return includeInactive ? items : items.filter((g) => g.active);
  }

  async function createGalleryItem(input: {
    title: string;
    category: string;
    caption: string;
    serviceId: string;
    image: string;
  }): Promise<GalleryItem> {
    if (!input.title.trim() || !input.image.trim()) {
      throw new Error("Gallery title and image are required.");
    }
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const { data, error } = await sb
        .from("gallery_items")
        .insert({
          title: input.title.trim(),
          category: input.category.trim(),
          caption: input.caption.trim(),
          service_code: input.serviceId || "bridal-signature",
          image_url: input.image,
          sort_order: Math.floor(Date.now() / 1000) % 100000,
          active: true,
        })
        .select("*")
        .single();
      if (error) {
        if (error.message.includes("gallery_items")) {
          throw new Error("Please run supabase/migrations/20261209_dual_app_upgrade.sql in Supabase SQL Editor to create the gallery_items table.");
        }
        throw new Error(error.message);
      }
      return mapDbGalleryItem(data);
    }

    const created: GalleryItem = {
      id: crypto.randomUUID(),
      title: input.title.trim(),
      category: input.category.trim(),
      caption: input.caption.trim(),
      serviceId: input.serviceId || "bridal-signature",
      image: input.image,
      sortOrder: Date.now(),
      active: true,
    };
    await mutateLocalState(mode, (state) => ({
      ...state,
      galleryItems: [...(state.galleryItems ?? DEFAULT_GALLERY_ITEMS), created],
    }));
    return created;
  }

  async function updateGalleryItem(
    id: string,
    patch: Partial<Pick<GalleryItem, "title" | "category" | "caption" | "serviceId" | "image" | "active">>,
  ): Promise<void> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(id);
      if (!isUuid) {
        await createGalleryItem({
          title: patch.title ?? "Studio Look",
          category: patch.category ?? "Makeup",
          caption: patch.caption ?? "",
          serviceId: patch.serviceId ?? "bridal-signature",
          image: patch.image ?? "/images/padma-bride.png",
        });
        return;
      }
      const { error } = await sb
        .from("gallery_items")
        .update({
          ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
          ...(patch.category !== undefined ? { category: patch.category.trim() } : {}),
          ...(patch.caption !== undefined ? { caption: patch.caption.trim() } : {}),
          ...(patch.serviceId !== undefined ? { service_code: patch.serviceId } : {}),
          ...(patch.image !== undefined ? { image_url: patch.image } : {}),
          ...(patch.active !== undefined ? { active: patch.active } : {}),
        })
        .eq("id", id);
      if (error) throw new Error(error.message);
      return;
    }

    await mutateLocalState(mode, (state) => ({
      ...state,
      galleryItems: (state.galleryItems ?? DEFAULT_GALLERY_ITEMS).map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    }));
  }

  async function deleteGalleryItem(id: string): Promise<void> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(id);
      if (!isUuid) return;
      const { error } = await sb.from("gallery_items").delete().eq("id", id);
      if (error) throw new Error(error.message);
      return;
    }
    await mutateLocalState(mode, (state) => ({
      ...state,
      galleryItems: (state.galleryItems ?? DEFAULT_GALLERY_ITEMS).filter((g) => g.id !== id),
    }));
  }

  async function listWorkingHours(): Promise<WorkingHour[]> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const { data, error } = await sb
        .from("working_hours")
        .select("*")
        .is("staff_id", null)
        .order("iso_day");
      if (error) throw new Error(error.message);
      if (!data || data.length === 0) return DEFAULT_WORKING_HOURS;
      return data.map(mapDbWorkingHour);
    }
    const state = await readLocalState(mode);
    return state.workingHours;
  }

  async function updateWorkingHour(
    isoDay: number,
    patch: Pick<WorkingHour, "opensAt" | "closesAt" | "isClosed">,
  ): Promise<void> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const { error } = await sb
        .from("working_hours")
        .update({
          opens_at: patch.opensAt,
          closes_at: patch.closesAt,
          is_closed: patch.isClosed,
        })
        .is("staff_id", null)
        .eq("iso_day", isoDay);
      if (error) throw new Error(error.message);
      return;
    }
    await mutateLocalState(mode, (state) => ({
      ...state,
      workingHours: state.workingHours.map((w) =>
        w.isoDay === isoDay ? { ...w, ...patch } : w,
      ),
    }));
  }

  async function listBlockedDates(): Promise<BlockedDate[]> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const { data, error } = await sb
        .from("blocked_dates")
        .select("id,date,reason,staff_id")
        .order("date");
      if (error) throw new Error(error.message);
      return (data ?? []).map((item) => ({
        id: String(item.id),
        date: String(item.date),
        reason: String(item.reason),
        staffId: item.staff_id ? String(item.staff_id) : undefined,
      }));
    }
    const state = await readLocalState(mode);
    return [...state.blockedDates].sort((a, b) => a.date.localeCompare(b.date));
  }

  async function addBlockedDate(input: Omit<BlockedDate, "id">): Promise<void> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const { error } = await sb.from("blocked_dates").insert({
        date: input.date,
        reason: input.reason.trim() || "Studio closed",
        staff_id: null,
      });
      if (error) throw new Error(error.message);
      return;
    }
    await mutateLocalState(mode, (state) => {
      if (state.blockedDates.some((d) => d.date === input.date)) {
        throw new Error("This date is already blocked.");
      }
      return {
        ...state,
        blockedDates: [
          ...state.blockedDates,
          { id: crypto.randomUUID(), date: input.date, reason: input.reason.trim() || "Studio closed" },
        ],
      };
    });
  }

  async function removeBlockedDate(id: string): Promise<void> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const { error } = await sb.from("blocked_dates").delete().eq("id", id);
      if (error) throw new Error(error.message);
      return;
    }
    await mutateLocalState(mode, (state) => ({
      ...state,
      blockedDates: state.blockedDates.filter((d) => d.id !== id),
    }));
  }

  async function listBusySlots(): Promise<BusySlot[]> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const from = getTodayIndiaDate();
      const toDate = new Date();
      toDate.setDate(toDate.getDate() + 180);
      const to = toDate.toISOString().slice(0, 10);
      const { data, error } = await sb.rpc("get_busy_slots", { p_from: from, p_to: to });
      if (error) throw new Error(error.message);
      return (data ?? []).map((row: Record<string, unknown>) => {
        const startsAt = new Date(String(row.starts_at));
        const endsAt = new Date(String(row.ends_at));
        return {
          staffId: String(row.staff_code),
          date: startsAt.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }),
          time: startsAt
            .toLocaleTimeString("en-IN", {
              hour: "2-digit",
              minute: "2-digit",
              hour12: true,
              timeZone: "Asia/Kolkata",
            })
            .toUpperCase(),
          duration: Math.max(15, Math.round((endsAt.getTime() - startsAt.getTime()) / 60000)),
        };
      });
    }
    const state = await readLocalState(mode);
    return state.bookings
      .filter((b) => CONFIRMED_OCCUPYING_STATUSES.includes(b.status))
      .map((b) => ({
        staffId: b.staffId,
        date: b.date,
        time: b.time,
        duration: b.duration,
      }));
  }

  async function createBooking(input: NewBookingInput): Promise<Booking> {
    const check = validateBookingInput(input);
    if (!check.valid) throw new Error(check.error);

    const sessionTime = input.time || pickSafeFutureTimeForLegacyRpc(input.date);
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const { data, error } = await sb.rpc("create_booking", {
        p_customer_name: input.customerName.trim(),
        p_phone: input.phone.trim(),
        p_email: input.email.trim(),
        p_service_code: input.serviceId,
        p_staff_code: SINGLE_ARTIST_ID,
        p_starts_at: toIndiaIso(input.date, sessionTime),
        p_notes: input.notes?.trim() ?? "",
        p_program_type: input.programType.trim(),
        p_venue_type: input.venueType,
        p_venue_address: input.venueAddress?.trim() ?? "",
        p_preferred_session: input.preferredSession.trim(),
      });

      if (!error) {
        const result = Array.isArray(data) ? data[0] : data;
        const mapped = mapDbBooking(result as Record<string, unknown>);
        rememberMyBookingRef(mapped.reference);
        return mapped;
      }

      // Backward-compatible fallback when live Supabase still has the original 7-param create_booking RPC
      if (error.message.includes("Could not find the function public.create_booking")) {
        const packedMeta = [
          `program=${input.programType.trim()}`,
          `venue=${input.venueType}`,
          input.venueType === "on_location" && input.venueAddress?.trim()
            ? `addr=${input.venueAddress.trim()}`
            : "",
          `session=${input.preferredSession.trim()}`,
        ]
          .filter(Boolean)
          .join(" | ");
        const combinedNotes = `[PadmaInquiry ${packedMeta}]${input.notes?.trim() ? ` ${input.notes.trim()}` : ""}`;

        const { data: legacyData, error: legacyErr } = await sb.rpc("create_booking", {
          p_customer_name: input.customerName.trim(),
          p_phone: input.phone.trim(),
          p_email: input.email.trim(),
          p_service_code: input.serviceId,
          p_staff_code: SINGLE_ARTIST_ID,
          p_starts_at: toIndiaIso(input.date, sessionTime),
          p_notes: combinedNotes,
        });
        if (legacyErr) throw new Error(legacyErr.message);
        const legacyResult = Array.isArray(legacyData) ? legacyData[0] : legacyData;
        const mapped = mapDbBooking({
          ...(legacyResult as Record<string, unknown>),
          program_type: input.programType.trim(),
          venue_type: input.venueType,
          venue_address: input.venueType === "on_location" ? input.venueAddress?.trim() : undefined,
          preferred_session: input.preferredSession.trim(),
        });
        rememberMyBookingRef(mapped.reference);
        return mapped;
      }

      throw new Error(error.message);
    }

    const session = getLocalCustomerSession();
    let createdBooking: Booking | null = null;

    await mutateLocalState(mode, (state) => {
      const service = state.services.find((s) => s.id === input.serviceId && s.active);
      if (!service) throw new Error("Selected service is unavailable.");

      const blocked = state.blockedDates.find((d) => d.date === input.date);
      if (blocked) {
        throw new Error(`Padma Spa is unavailable on ${input.date}: ${blocked.reason}.`);
      }

      const rangeLabel = formatServicePriceRange(service);
      const booking: Booking = {
        id: crypto.randomUUID(),
        reference: `PAD-${Math.floor(100000 + Math.random() * 900000)}`,
        customerId: session?.id,
        customerName: input.customerName.trim(),
        phone: input.phone.trim(),
        email: input.email.trim(),
        serviceId: service.id,
        serviceName: service.name,
        staffId: SINGLE_ARTIST_ID,
        staffName: defaultStaff[0].name,
        date: input.date,
        time: sessionTime,
        preferredSession: input.preferredSession.trim(),
        programType: input.programType.trim(),
        venueType: input.venueType,
        venueAddress: input.venueType === "on_location" ? input.venueAddress?.trim() : undefined,
        priceRangeLabel: rangeLabel,
        duration: service.duration,
        total: service.price,
        deposit: Math.round((service.price * service.depositPercent) / 100),
        paymentStatus: "unpaid",
        status: "pending",
        notes: input.notes?.trim() || undefined,
        createdAt: new Date().toISOString(),
      };
      createdBooking = booking;
      return {
        ...state,
        bookings: [...state.bookings, booking],
      };
    });

    if (createdBooking) {
      rememberMyBookingRef((createdBooking as Booking).reference);
    }

    return createdBooking!;
  }

  function rememberMyBookingRef(reference: string) {
    if (typeof window === "undefined") return;
    try {
      const savedRefs = JSON.parse(window.localStorage.getItem("padma-my-booking-refs") || "[]") as string[];
      window.localStorage.setItem(
        "padma-my-booking-refs",
        JSON.stringify(Array.from(new Set([...savedRefs, reference]))),
      );
    } catch {
      // ignore
    }
  }

  async function lookupBookingByReference(reference: string, phone: string): Promise<Booking | null> {
    if (!reference.trim() || normalizePhoneDigits(phone).length < 10) {
      throw new Error("Enter your booking reference (e.g. PAD-...) and 10-digit phone number.");
    }
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const { data, error } = await sb.rpc("lookup_booking", {
        p_reference: reference.trim(),
        p_phone: phone.trim(),
      });
      if (error) throw new Error(error.message);
      const row = Array.isArray(data) ? data[0] : data;
      return row ? mapDbBooking(row as Record<string, unknown>) : null;
    }

    const state = await readLocalState(mode);
    const digits = normalizePhoneDigits(phone).slice(-10);
    return (
      state.bookings.find(
        (b) =>
          b.reference.toUpperCase() === reference.trim().toUpperCase() &&
          normalizePhoneDigits(b.phone).slice(-10) === digits,
      ) ?? null
    );
  }

  async function listMyBookings(): Promise<Booking[]> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const { data: sessionData } = await sb.auth.getSession();
      if (!sessionData.session) return [];
      const { data, error } = await sb
        .from("bookings")
        .select("*, services(code,name,duration_minutes,price,price_min,price_max), staff(code,name)")
        .eq("customer_id", sessionData.session.user.id)
        .order("starts_at", { ascending: false });
      if (error) {
        // Retry without newer columns if migration not yet run
        const { data: fallbackData, error: fallbackErr } = await sb
          .from("bookings")
          .select("*, services(code,name,duration_minutes,price), staff(code,name)")
          .order("starts_at", { ascending: false });
        if (fallbackErr) return [];
        const email = sessionData.session.user.email?.toLowerCase();
        return (fallbackData ?? [])
          .filter((r: Record<string, unknown>) => String(r.email ?? "").toLowerCase() === email)
          .map(mapDbBooking);
      }
      return (data ?? []).map(mapDbBooking);
    }

    const state = await readLocalState(mode);
    const session = getLocalCustomerSession();
    const refs: string[] =
      typeof window !== "undefined"
        ? JSON.parse(window.localStorage.getItem("padma-my-booking-refs") || "[]")
        : [];
    return state.bookings
      .filter((b) => {
        if (session && b.customerId === session.id) return true;
        if (session && session.phone && normalizePhoneDigits(b.phone).slice(-10) === normalizePhoneDigits(session.phone).slice(-10)) {
          return true;
        }
        return refs.includes(b.reference);
      })
      .sort((a, b) => `${b.date} ${b.createdAt}`.localeCompare(`${a.date} ${a.createdAt}`));
  }

  async function listAllBookings(): Promise<Booking[]> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const { data, error } = await sb
        .from("bookings")
        .select("*, services(code,name,duration_minutes,price,price_min,price_max), staff(code,name)")
        .order("created_at", { ascending: false });
      if (error) {
        const { data: legacyData, error: legacyErr } = await sb
          .from("bookings")
          .select("*, services(code,name,duration_minutes,price), staff(code,name)")
          .order("created_at", { ascending: false });
        if (legacyErr) throw new Error(legacyErr.message);
        return (legacyData ?? []).map(mapDbBooking);
      }
      return (data ?? []).map(mapDbBooking);
    }
    const state = await readLocalState(mode);
    return [...state.bookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async function updateBookingStatus(
    id: string,
    status: BookingStatus,
    schedule?: { time?: string; total?: number },
  ): Promise<void> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const patch: Record<string, unknown> = { status };
      if (schedule?.total !== undefined && Number.isFinite(schedule.total)) {
        patch.total_amount = schedule.total;
      }
      if (schedule?.time) {
        const { data: row } = await sb.from("bookings").select("starts_at, services(duration_minutes)").eq("id", id).single();
        if (row) {
          const dateStr = new Date(String(row.starts_at)).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
          const rawSvc = Array.isArray(row.services) ? row.services[0] : row.services;
          const svc = (rawSvc ?? {}) as { duration_minutes?: number };
          const dur = Number(svc.duration_minutes ?? 60);
          const isoStart = toIndiaIso(dateStr, schedule.time);
          const endDate = new Date(new Date(isoStart).getTime() + dur * 60000);
          patch.starts_at = isoStart;
          patch.ends_at = endDate.toISOString();
        }
      }
      const { error } = await sb.from("bookings").update(patch).eq("id", id);
      if (error) throw new Error(error.message);
      return;
    }

    await mutateLocalState(mode, (state) => {
      const target = state.bookings.find((b) => b.id === id);
      if (!target) throw new Error("Booking not found.");
      const nextTime = schedule?.time ?? target.time;
      const nextTotal = schedule?.total !== undefined ? schedule.total : target.total;

      if (CONFIRMED_OCCUPYING_STATUSES.includes(status)) {
        const startMins = timeToMinutes(nextTime);
        const collision = state.bookings.some(
          (other) =>
            other.id !== id &&
            other.date === target.date &&
            other.staffId === target.staffId &&
            CONFIRMED_OCCUPYING_STATUSES.includes(other.status) &&
            hasTimeOverlap(startMins, target.duration, timeToMinutes(other.time), other.duration),
        );
        if (collision) {
          throw new Error(`Padma already has a confirmed booking overlapping ${nextTime} on ${target.date}. Assign a different slot before confirming.`);
        }
      }

      return {
        ...state,
        bookings: state.bookings.map((b) =>
          b.id === id
            ? { ...b, status, time: nextTime, total: nextTotal, updatedAt: new Date().toISOString() }
            : b,
        ),
      };
    });
  }

  async function listTransactions(): Promise<TransactionRecord[]> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const { data, error } = await sb
        .from("transactions")
        .select("*, bookings(reference, customer_name, services(name))")
        .order("recorded_at", { ascending: false });
      if (error) return [];
      return (data ?? []).map((row: Record<string, unknown>) => {
        const b = (row.bookings ?? {}) as Record<string, unknown>;
        const s = (b.services ?? {}) as Record<string, unknown>;
        return {
          id: String(row.id),
          bookingId: String(row.booking_id),
          bookingReference: b.reference ? String(b.reference) : undefined,
          customerName: b.customer_name ? String(b.customer_name) : undefined,
          serviceName: s.name ? String(s.name) : undefined,
          amount: Number(row.amount),
          paymentMethod: String(row.payment_method) as TransactionRecord["paymentMethod"],
          paymentType: String(row.payment_type) as TransactionRecord["paymentType"],
          referenceNote: row.reference_note ? String(row.reference_note) : undefined,
          recordedBy: row.recorded_by ? String(row.recorded_by) : undefined,
          recordedAt: String(row.recorded_at),
        };
      });
    }
    const state = await readLocalState(mode);
    return [...state.transactions].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  }

  async function recordTransaction(input: NewTransactionInput): Promise<void> {
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      throw new Error("Amount must be greater than ₹0.");
    }
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const { data: sessionData } = await sb.auth.getSession();
      const { error } = await sb.from("transactions").insert({
        booking_id: input.bookingId,
        amount: input.amount,
        payment_method: input.paymentMethod,
        payment_type: input.paymentType,
        reference_note: input.referenceNote?.trim() || null,
        recorded_by: sessionData.session?.user.id ?? null,
      });
      if (error) throw new Error(error.message);
      return;
    }

    await mutateLocalState(mode, (state) => {
      const booking = state.bookings.find((b) => b.id === input.bookingId);
      if (!booking) throw new Error("Booking not found.");
      const tx: TransactionRecord = {
        id: crypto.randomUUID(),
        bookingId: booking.id,
        bookingReference: booking.reference,
        customerName: booking.customerName,
        serviceName: booking.serviceName,
        amount: input.amount,
        paymentMethod: input.paymentMethod,
        paymentType: input.paymentType,
        referenceNote: input.referenceNote?.trim() || undefined,
        recordedAt: new Date().toISOString(),
      };
      const nextTransactions = [tx, ...state.transactions];
      const bookingTx = nextTransactions.filter((t) => t.bookingId === booking.id);
      const netPaid = bookingTx.reduce(
        (sum, t) => sum + (t.paymentType === "refund" ? -t.amount : t.amount),
        0,
      );
      const hasRefund = bookingTx.some((t) => t.paymentType === "refund");
      const nextPaymentStatus: PaymentStatus =
        netPaid >= booking.total && booking.total > 0
          ? "paid"
          : netPaid > 0
            ? "pending"
            : hasRefund && netPaid <= 0
              ? "refunded"
              : "unpaid";

      return {
        ...state,
        transactions: nextTransactions,
        bookings: state.bookings.map((b) =>
          b.id === booking.id ? { ...b, paymentStatus: nextPaymentStatus } : b,
        ),
      };
    });
  }

  async function deleteTransaction(id: string): Promise<void> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const { error } = await sb.from("transactions").delete().eq("id", id);
      if (error) throw new Error(error.message);
      return;
    }
    await mutateLocalState(mode, (state) => {
      const target = state.transactions.find((t) => t.id === id);
      const nextTransactions = state.transactions.filter((t) => t.id !== id);
      if (!target) return state;
      const booking = state.bookings.find((b) => b.id === target.bookingId);
      if (!booking) return { ...state, transactions: nextTransactions };
      const bookingTx = nextTransactions.filter((t) => t.bookingId === booking.id);
      const netPaid = bookingTx.reduce(
        (sum, t) => sum + (t.paymentType === "refund" ? -t.amount : t.amount),
        0,
      );
      const nextPaymentStatus: PaymentStatus =
        netPaid >= booking.total && booking.total > 0
          ? "paid"
          : netPaid > 0
            ? "pending"
            : "unpaid";
      return {
        ...state,
        transactions: nextTransactions,
        bookings: state.bookings.map((b) =>
          b.id === booking.id ? { ...b, paymentStatus: nextPaymentStatus } : b,
        ),
      };
    });
  }

  async function listCustomerSummaries(): Promise<CustomerSummary[]> {
    const [bookings, transactions] = await Promise.all([listAllBookings(), listTransactions()]);
    const paidByBooking = new Map<string, number>();
    for (const tx of transactions) {
      const delta = tx.paymentType === "refund" ? -tx.amount : tx.amount;
      paidByBooking.set(tx.bookingId, (paidByBooking.get(tx.bookingId) ?? 0) + delta);
    }

    const today = getTodayIndiaDate();
    const map = new Map<string, CustomerSummary>();

    for (const b of bookings) {
      const phoneKey = normalizePhoneDigits(b.phone).slice(-10) || b.customerName.toLowerCase();
      const existing = map.get(phoneKey) ?? {
        key: phoneKey,
        name: b.customerName,
        phone: b.phone,
        email: b.email,
        totalBookings: 0,
        activeBookings: 0,
        completedBookings: 0,
        recordedPaid: 0,
      };
      existing.totalBookings += 1;
      if (ACTIVE_BOOKING_STATUSES.includes(b.status)) existing.activeBookings += 1;
      if (b.status === "completed") existing.completedBookings += 1;
      existing.recordedPaid += paidByBooking.get(b.id) ?? 0;
      if (!existing.email && b.email) existing.email = b.email;
      if (b.date >= today && ACTIVE_BOOKING_STATUSES.includes(b.status)) {
        if (!existing.nextDate || b.date < existing.nextDate) existing.nextDate = b.date;
      }
      if (!existing.lastDate || b.date > existing.lastDate) existing.lastDate = b.date;
      map.set(phoneKey, existing);
    }

    return Array.from(map.values()).sort((a, b) => b.totalBookings - a.totalBookings);
  }

  function getLocalCustomerSession(): Profile | null {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(LOCAL_CUSTOMER_KEY);
      return raw ? (JSON.parse(raw) as Profile) : null;
    } catch {
      return null;
    }
  }

  async function getCurrentProfile(): Promise<Profile | null> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const { data: sessionData } = await sb.auth.getSession();
      if (!sessionData.session) return null;
      const { data, error } = await sb
        .from("profiles")
        .select("*")
        .eq("id", sessionData.session.user.id)
        .maybeSingle();
      if (error || !data) {
        // Return fallback customer metadata if profile trigger hasn't populated yet
        if (appType === "customer") {
          const meta = sessionData.session.user.user_metadata ?? {};
          return {
            id: sessionData.session.user.id,
            email: String(sessionData.session.user.email ?? ""),
            fullName: String(meta.full_name ?? ""),
            phone: String(meta.phone ?? ""),
            role: "customer",
            glowPoints: 0,
          };
        }
        return null;
      }
      return {
        id: String(data.id),
        email: String(data.email ?? sessionData.session.user.email ?? ""),
        fullName: String(data.full_name ?? ""),
        phone: String(data.phone ?? ""),
        role: String(data.role ?? "customer") as Profile["role"],
        glowPoints: Number(data.glow_points ?? 0),
      };
    }

    if (appType === "owner") {
      if (typeof window === "undefined") return null;
      const raw = window.localStorage.getItem(LOCAL_OWNER_KEY);
      return raw ? (JSON.parse(raw) as Profile) : null;
    }
    return getLocalCustomerSession();
  }

  async function signUpCustomer(input: {
    fullName: string;
    phone: string;
    email: string;
    password: string;
  }): Promise<SignUpResult> {
    if (input.fullName.trim().length < 2) throw new Error("Please enter your full name.");
    if (normalizePhoneDigits(input.phone).length < 10) throw new Error("Enter a valid 10-digit phone number.");
    if (!input.email.includes("@")) throw new Error("Enter a valid email address.");
    if (input.password.length < 6) throw new Error("Password must be at least 6 characters.");

    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const { data, error } = await sb.auth.signUp({
        email: input.email.trim(),
        password: input.password,
        options: {
          data: {
            full_name: input.fullName.trim(),
            phone: input.phone.trim(),
          },
        },
      });
      if (error) {
        if (error.message.toLowerCase().includes("rate limit")) {
          throw new Error(
            "Supabase email rate limit reached. In Supabase Dashboard → Authentication → Providers → Email, turn OFF 'Confirm email' (and Save) so new customers can create accounts immediately without sending emails.",
          );
        }
        throw new Error(error.message);
      }

      if (!data.session) {
        return {
          profile: null,
          needsEmailConfirmation: true,
          message:
            "Account created! Check your email inbox to confirm your email address, then sign in. (Or disable 'Confirm email' in Supabase Auth → Providers → Email for instant sign-in.)",
        };
      }

      const loaded = await getCurrentProfile();
      return {
        profile: loaded ?? {
          id: data.user!.id,
          email: input.email.trim(),
          fullName: input.fullName.trim(),
          phone: input.phone.trim(),
          role: "customer",
          glowPoints: 0,
        },
        needsEmailConfirmation: false,
        message: "Account created and signed in!",
      };
    }

    if (typeof window === "undefined") throw new Error("Browser storage unavailable.");
    const users = JSON.parse(window.localStorage.getItem(LOCAL_CUSTOMER_USERS_KEY) || "[]") as LocalCustomerUser[];
    if (users.some((u) => u.email.toLowerCase() === input.email.trim().toLowerCase())) {
      throw new Error("An account with this email already exists.");
    }
    const created: LocalCustomerUser = {
      id: crypto.randomUUID(),
      fullName: input.fullName.trim(),
      phone: input.phone.trim(),
      email: input.email.trim(),
      passwordHash: simpleHash(input.password),
      glowPoints: 0,
    };
    window.localStorage.setItem(LOCAL_CUSTOMER_USERS_KEY, JSON.stringify([...users, created]));
    const profile: Profile = {
      id: created.id,
      email: created.email,
      fullName: created.fullName,
      phone: created.phone,
      role: "customer",
      glowPoints: created.glowPoints,
    };
    window.localStorage.setItem(LOCAL_CUSTOMER_KEY, JSON.stringify(profile));
    return {
      profile,
      needsEmailConfirmation: false,
      message: "Account created and signed in!",
    };
  }

  async function signInCustomer(email: string, password: string): Promise<Profile> {
    if (!email.includes("@") || !password) throw new Error("Enter your email and password.");
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw new Error(error.message);
      const profile = await getCurrentProfile();
      if (!profile) throw new Error("Unable to load customer profile.");
      return profile;
    }

    if (typeof window === "undefined") throw new Error("Browser storage unavailable.");
    const users = JSON.parse(window.localStorage.getItem(LOCAL_CUSTOMER_USERS_KEY) || "[]") as LocalCustomerUser[];
    const match = users.find(
      (u) =>
        u.email.toLowerCase() === email.trim().toLowerCase() &&
        u.passwordHash === simpleHash(password),
    );
    if (!match) throw new Error("Invalid email or password. Create an account first if you are new.");
    const profile: Profile = {
      id: match.id,
      email: match.email,
      fullName: match.fullName,
      phone: match.phone,
      role: "customer",
      glowPoints: match.glowPoints,
    };
    window.localStorage.setItem(LOCAL_CUSTOMER_KEY, JSON.stringify(profile));
    return profile;
  }

  async function updateOwnProfile(patch: { fullName: string; phone: string }): Promise<Profile> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const { data: sessionData } = await sb.auth.getSession();
      if (!sessionData.session) throw new Error("Please sign in first.");
      const { error } = await sb
        .from("profiles")
        .update({ full_name: patch.fullName.trim(), phone: patch.phone.trim() })
        .eq("id", sessionData.session.user.id);
      if (error) throw new Error(error.message);
      const updated = await getCurrentProfile();
      if (!updated) throw new Error("Unable to refresh profile.");
      return updated;
    }
    const current = getLocalCustomerSession();
    if (!current) throw new Error("Please sign in first.");
    const next: Profile = { ...current, fullName: patch.fullName.trim(), phone: patch.phone.trim() };
    if (typeof window !== "undefined") {
      window.localStorage.setItem(LOCAL_CUSTOMER_KEY, JSON.stringify(next));
    }
    return next;
  }

  async function signInOwner(email: string, password: string): Promise<Profile> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw new Error(error.message);
      const profile = await getCurrentProfile();
      if (!profile) {
        await sb.auth.signOut();
        throw new Error("Signed in, but no row found in public.profiles. Run schema.sql and set role = 'owner' for this email.");
      }
      if (!["owner", "manager"].includes(profile.role)) {
        await sb.auth.signOut();
        throw new Error(`Access denied: account role is '${profile.role}'. Promote this email to 'owner' in Supabase SQL Editor.`);
      }
      return profile;
    }
    throw new Error("Supabase is unreachable. Use Local Owner Preview mode for local testing.");
  }

  async function enterLocalOwnerPreview(): Promise<Profile> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      throw new Error("Live Supabase is connected. Please sign in with your owner credentials.");
    }
    const ownerProfile: Profile = {
      id: "local-padma-owner",
      email: "owner@padmaspa.local",
      fullName: "Padma",
      phone: DEFAULT_STUDIO_SETTINGS.phone,
      role: "owner",
      glowPoints: 0,
    };
    if (typeof window !== "undefined") {
      window.localStorage.setItem(LOCAL_OWNER_KEY, JSON.stringify(ownerProfile));
    }
    return ownerProfile;
  }

  async function signOut(): Promise<void> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey);
      if (sb) await sb.auth.signOut();
    }
    if (typeof window !== "undefined") {
      if (appType === "owner") window.localStorage.removeItem(LOCAL_OWNER_KEY);
      else window.localStorage.removeItem(LOCAL_CUSTOMER_KEY);
    }
  }

  function subscribeToUpdates(onChange: (event?: { table?: string }) => void): () => void {
    let active = true;
    let cleanup: () => void = () => {};

    void resolveMode().then((mode) => {
      if (!active) return;

      if (mode === "supabase") {
        const sb = getSupabaseClient(authStorageKey)!;
        const channel = sb
          .channel(`padma-${appType}-sync`)
          .on("postgres_changes", { event: "*", schema: "public", table: "bookings" }, () =>
            onChange({ table: "bookings" }),
          )
          .on("postgres_changes", { event: "*", schema: "public", table: "blocked_dates" }, () =>
            onChange({ table: "blocked_dates" }),
          )
          .on("postgres_changes", { event: "*", schema: "public", table: "services" }, () =>
            onChange({ table: "services" }),
          )
          .on("postgres_changes", { event: "*", schema: "public", table: "working_hours" }, () =>
            onChange({ table: "working_hours" }),
          )
          .on("postgres_changes", { event: "*", schema: "public", table: "studio_settings" }, () =>
            onChange({ table: "studio_settings" }),
          )
          .on("postgres_changes", { event: "*", schema: "public", table: "transactions" }, () =>
            onChange({ table: "transactions" }),
          )
          .on("postgres_changes", { event: "*", schema: "public", table: "gallery_items" }, () =>
            onChange({ table: "gallery_items" }),
          )
          .subscribe();

        const { data: authListener } = sb.auth.onAuthStateChange(() => {
          onChange({ table: "auth" });
        });

        cleanup = () => {
          authListener.subscription.unsubscribe();
          void sb.removeChannel(channel);
        };
        return;
      }

      if (mode === "local-sync") {
        let es: EventSource | null = null;
        try {
          es = new EventSource(`${LOCAL_SYNC_URL}/events`);
          es.onmessage = () => onChange({ table: "sync" });
        } catch {
          // Ignore SSE failure
        }
        const localHandler = () => onChange({ table: "local" });
        window.addEventListener("padma-store-change", localHandler);
        cleanup = () => {
          es?.close();
          window.removeEventListener("padma-store-change", localHandler);
        };
        return;
      }

      const localHandler = () => onChange({ table: "local" });
      window.addEventListener("padma-store-change", localHandler);
      window.addEventListener("storage", localHandler);
      cleanup = () => {
        window.removeEventListener("padma-store-change", localHandler);
        window.removeEventListener("storage", localHandler);
      };
    });

    return () => {
      active = false;
      cleanup();
    };
  }

  return {
    getMode,
    getStudioSettings,
    updateStudioSettings,
    listServices,
    createService,
    updateService,
    listGalleryItems,
    createGalleryItem,
    updateGalleryItem,
    deleteGalleryItem,
    listWorkingHours,
    updateWorkingHour,
    listBlockedDates,
    addBlockedDate,
    removeBlockedDate,
    listBusySlots,
    createBooking,
    lookupBookingByReference,
    listMyBookings,
    listAllBookings,
    updateBookingStatus,
    listTransactions,
    recordTransaction,
    deleteTransaction,
    listCustomerSummaries,
    getCurrentProfile,
    signUpCustomer,
    signInCustomer,
    updateOwnProfile,
    signInOwner,
    enterLocalOwnerPreview,
    signOut,
    subscribeToUpdates,
  };
}
