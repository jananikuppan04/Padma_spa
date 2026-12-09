import {
  DEFAULT_STUDIO_SETTINGS,
  DEFAULT_WORKING_HOURS,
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
  NewBookingInput,
  NewTransactionInput,
  PaymentStatus,
  Profile,
  Service,
  StudioSettings,
  TransactionRecord,
  WorkingHour,
} from "./types";
import {
  ACTIVE_BOOKING_STATUSES,
  getTodayIndiaDate,
  hasTimeOverlap,
  normalizePhoneDigits,
  timeToMinutes,
  toIndiaIso,
  validateBookingInput,
  validateServiceInput,
} from "./validation";

const LOCAL_SYNC_URL = "http://127.0.0.1:3099";
const LOCAL_STORE_KEY = "padma-spa-local-store-v2";
const LOCAL_CUSTOMER_KEY = "padma-customer-local-session";
const LOCAL_OWNER_KEY = "padma-owner-local-session";
const LOCAL_CUSTOMER_USERS_KEY = "padma-customer-local-users";

type LocalStoreState = {
  services: Service[];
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
    return JSON.parse(raw) as LocalStoreState;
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
    if (res.ok) return (await res.json()) as LocalStoreState;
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
  return {
    id: String(row.code),
    dbId: String(row.id),
    name: String(row.name),
    category: String(row.category),
    duration: Number(row.duration_minutes ?? 60),
    price: Number(row.price ?? 0),
    depositPercent: Number(row.deposit_percent ?? 30),
    description: String(row.description ?? ""),
    active: Boolean(row.active ?? true),
    featured: ["bridal-signature", "bridal-trial", "hair-styling"].includes(String(row.code)),
  };
}

function mapDbBooking(row: Record<string, unknown>): Booking {
  const service = (row.services ?? {}) as Record<string, unknown>;
  const artist = (row.staff ?? {}) as Record<string, unknown>;
  const startsAt = new Date(String(row.starts_at));
  const time = startsAt.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).toUpperCase();
  const date = startsAt.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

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
    duration: Number(service.duration_minutes ?? row.duration_minutes ?? 60),
    total: Number(row.total_amount ?? service.price ?? 0),
    deposit: Number(row.deposit_amount ?? 0),
    paymentStatus: (row.payment_status ? String(row.payment_status) : "unpaid") as PaymentStatus,
    status: String(row.status) as BookingStatus,
    notes: row.notes ? String(row.notes) : undefined,
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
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
          defaultDepositPercent: Number(data.default_deposit_percent ?? 30),
        };
      }
      return DEFAULT_STUDIO_SETTINGS;
    }
    const state = await readLocalState(mode);
    return state.studioSettings;
  }

  async function updateStudioSettings(patch: Partial<StudioSettings>): Promise<StudioSettings> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const { error } = await sb
        .from("studio_settings")
        .update({
          ...(patch.studioName !== undefined ? { studio_name: patch.studioName } : {}),
          ...(patch.subtitle !== undefined ? { subtitle: patch.subtitle } : {}),
          ...(patch.tagline !== undefined ? { tagline: patch.tagline } : {}),
          ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
          ...(patch.whatsappNumber !== undefined ? { whatsapp_number: patch.whatsappNumber } : {}),
          ...(patch.address !== undefined ? { address: patch.address } : {}),
          ...(patch.bookingNotice !== undefined ? { booking_notice: patch.bookingNotice } : {}),
          ...(patch.defaultDepositPercent !== undefined
            ? { default_deposit_percent: patch.defaultDepositPercent }
            : {}),
        })
        .eq("id", 1);
      if (error) throw new Error(error.message);
      return getStudioSettings();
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
    return includeInactive ? state.services : state.services.filter((s) => s.active);
  }

  async function createService(input: {
    name: string;
    category: string;
    duration: number;
    price: number;
    depositPercent: number;
    description: string;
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

    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const { data, error } = await sb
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
      if (error) throw new Error(error.message);
      return mapDbService(data);
    }

    const created: Service = {
      id: code,
      name: input.name.trim(),
      category: input.category.trim(),
      duration: input.duration,
      price: input.price,
      depositPercent: input.depositPercent,
      description: input.description.trim(),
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
    patch: Partial<Pick<Service, "name" | "category" | "duration" | "price" | "depositPercent" | "description" | "active">>,
  ): Promise<void> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const { error } = await sb
        .from("services")
        .update({
          ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
          ...(patch.category !== undefined ? { category: patch.category.trim() } : {}),
          ...(patch.duration !== undefined ? { duration_minutes: patch.duration } : {}),
          ...(patch.price !== undefined ? { price: patch.price } : {}),
          ...(patch.depositPercent !== undefined ? { deposit_percent: patch.depositPercent } : {}),
          ...(patch.description !== undefined ? { description: patch.description.trim() } : {}),
          ...(patch.active !== undefined ? { active: patch.active } : {}),
        })
        .eq("code", serviceCode);
      if (error) throw new Error(error.message);
      return;
    }

    await mutateLocalState(mode, (state) => ({
      ...state,
      services: state.services.map((s) => (s.id === serviceCode ? { ...s, ...patch } : s)),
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
      .filter((b) => ACTIVE_BOOKING_STATUSES.includes(b.status))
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

    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const { data, error } = await sb.rpc("create_booking", {
        p_customer_name: input.customerName.trim(),
        p_phone: input.phone.trim(),
        p_email: input.email.trim(),
        p_service_code: input.serviceId,
        p_staff_code: SINGLE_ARTIST_ID,
        p_starts_at: toIndiaIso(input.date, input.time),
        p_notes: input.notes?.trim() ?? "",
      });
      if (error) throw new Error(error.message);
      const result = Array.isArray(data) ? data[0] : data;
      return mapDbBooking(result as Record<string, unknown>);
    }

    const session = getLocalCustomerSession();
    let createdBooking: Booking | null = null;

    await mutateLocalState(mode, (state) => {
      const service = state.services.find((s) => s.id === input.serviceId && s.active);
      if (!service) throw new Error("Selected service is unavailable.");

      const isBlocked = state.blockedDates.some((d) => d.date === input.date);
      if (isBlocked) throw new Error("Padma Spa is closed or blocked on this date.");

      const start = timeToMinutes(input.time);
      const collision = state.bookings.some(
        (existing) =>
          existing.date === input.date &&
          existing.staffId === SINGLE_ARTIST_ID &&
          ACTIVE_BOOKING_STATUSES.includes(existing.status) &&
          hasTimeOverlap(start, service.duration, timeToMinutes(existing.time), existing.duration),
      );
      if (collision) {
        throw new Error("Padma is already booked during that time. Please select another slot.");
      }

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
        time: input.time,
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

    if (typeof window !== "undefined" && createdBooking) {
      const savedRefs = JSON.parse(window.localStorage.getItem("padma-my-booking-refs") || "[]") as string[];
      window.localStorage.setItem(
        "padma-my-booking-refs",
        JSON.stringify(Array.from(new Set([...savedRefs, (createdBooking as Booking).reference]))),
      );
    }

    return createdBooking!;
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
        .select("*, services(code,name,duration_minutes,price), staff(code,name)")
        .eq("customer_id", sessionData.session.user.id)
        .order("starts_at", { ascending: false });
      if (error) throw new Error(error.message);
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
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  }

  async function listAllBookings(): Promise<Booking[]> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const { data, error } = await sb
        .from("bookings")
        .select("*, services(code,name,duration_minutes,price), staff(code,name)")
        .order("starts_at", { ascending: true });
      if (error) throw new Error(error.message);
      return (data ?? []).map(mapDbBooking);
    }
    const state = await readLocalState(mode);
    return [...state.bookings].sort((a, b) => {
      const dateCmp = a.date.localeCompare(b.date);
      if (dateCmp !== 0) return dateCmp;
      return timeToMinutes(a.time) - timeToMinutes(b.time);
    });
  }

  async function updateBookingStatus(id: string, status: BookingStatus): Promise<void> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const { error } = await sb.from("bookings").update({ status }).eq("id", id);
      if (error) throw new Error(error.message);
      return;
    }
    await mutateLocalState(mode, (state) => ({
      ...state,
      bookings: state.bookings.map((b) =>
        b.id === id ? { ...b, status, updatedAt: new Date().toISOString() } : b,
      ),
    }));
  }

  async function listTransactions(): Promise<TransactionRecord[]> {
    const mode = await resolveMode();
    if (mode === "supabase") {
      const sb = getSupabaseClient(authStorageKey)!;
      const { data, error } = await sb
        .from("transactions")
        .select("*, bookings(reference, customer_name, services(name))")
        .order("recorded_at", { ascending: false });
      if (error) throw new Error(error.message);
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
      if (error || !data) return null;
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
  }): Promise<Profile> {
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
      if (error) throw new Error(error.message);
      if (!data.user) throw new Error("Account created. Please verify your email before signing in.");
      return {
        id: data.user.id,
        email: input.email.trim(),
        fullName: input.fullName.trim(),
        phone: input.phone.trim(),
        role: "customer",
        glowPoints: 0,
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
    return profile;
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
      if (!profile || !["owner", "manager"].includes(profile.role)) {
        await sb.auth.signOut();
        throw new Error("Access denied: this account is not authorized as Padma Spa owner.");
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
          .subscribe();
        cleanup = () => {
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
