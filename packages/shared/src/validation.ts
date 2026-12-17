import type { BlockedDate, BookingStatus, BusySlot, NewBookingInput, Service, WorkingHour } from "./types";

export const ACTIVE_BOOKING_STATUSES: BookingStatus[] = [
  "pending",
  "confirmed",
  "checked_in",
  "in_service",
];

export const CONFIRMED_OCCUPYING_STATUSES: BookingStatus[] = [
  "confirmed",
  "checked_in",
  "in_service",
];

export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export function formatPriceRange(min: number, max: number): string {
  const safeMin = Math.max(0, Math.round(min));
  const safeMax = Math.max(safeMin, Math.round(max));
  if (safeMin === safeMax) {
    return `Approx. ${formatInr(safeMin)}`;
  }
  return `${formatInr(safeMin)} – ${formatInr(safeMax)}`;
}

export function formatServicePriceRange(service: Pick<Service, "price" | "priceMin" | "priceMax">): string {
  const min = service.priceMin || Math.max(500, Math.floor((service.price * 0.85) / 100) * 100);
  const max = service.priceMax || Math.ceil((service.price * 1.2) / 100) * 100;
  return formatPriceRange(min, max);
}

export function normalizePhoneDigits(phone: string): string {
  return phone.replace(/\D/g, "");
}

export function isValidPhone(phone: string): boolean {
  const digits = normalizePhoneDigits(phone);
  return digits.length >= 10 && digits.length <= 15;
}

export function isValidEmail(email: string): boolean {
  if (!email.trim()) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function validateBookingInput(input: NewBookingInput): { valid: boolean; error?: string } {
  if (input.customerName.trim().length < 2) {
    return { valid: false, error: "Please enter your full name (at least 2 characters)." };
  }
  if (!isValidPhone(input.phone)) {
    return { valid: false, error: "Please enter a valid 10-digit mobile number." };
  }
  if (!isValidEmail(input.email)) {
    return { valid: false, error: "Please enter a valid email address or leave it blank." };
  }
  if (!input.serviceId) {
    return { valid: false, error: "Please choose a service or program." };
  }
  if (!input.programType?.trim()) {
    return { valid: false, error: "Please select the program or occasion." };
  }
  if (!input.date || !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    return { valid: false, error: "Please choose your preferred date." };
  }
  if (input.venueType === "on_location" && (input.venueAddress?.trim().length ?? 0) < 3) {
    return { valid: false, error: "Please enter the hall, mall, or venue location for on-location service." };
  }
  return { valid: true };
}

export function validateServiceInput(input: {
  name: string;
  category: string;
  duration: number;
  price: number;
  priceMin?: number;
  priceMax?: number;
  depositPercent: number;
}): { valid: boolean; error?: string } {
  if (input.name.trim().length < 2) {
    return { valid: false, error: "Service name must be at least 2 characters." };
  }
  if (!input.category.trim()) {
    return { valid: false, error: "Service category is required." };
  }
  if (!Number.isFinite(input.duration) || input.duration < 15 || input.duration > 600) {
    return { valid: false, error: "Duration must be between 15 and 600 minutes." };
  }
  if (!Number.isFinite(input.price) || input.price < 0) {
    return { valid: false, error: "Base reference price cannot be negative." };
  }
  if (
    input.priceMin !== undefined &&
    input.priceMax !== undefined &&
    input.priceMax < input.priceMin
  ) {
    return { valid: false, error: "Maximum range price cannot be less than minimum range price." };
  }
  if (!Number.isFinite(input.depositPercent) || input.depositPercent < 0 || input.depositPercent > 100) {
    return { valid: false, error: "Deposit percent must be between 0 and 100." };
  }
  return { valid: true };
}

export function timeToMinutes(time: string): number {
  const trimmed = time.trim().toUpperCase();
  const match12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (match12) {
    const hours = Number(match12[1]);
    const minutes = Number(match12[2]);
    const period = match12[3];
    return (hours % 12) * 60 + minutes + (period === "PM" ? 720 : 0);
  }
  const match24 = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (match24) {
    return Number(match24[1]) * 60 + Number(match24[2]);
  }
  return 0;
}

export function minutesToTime12(totalMinutes: number): string {
  const hrs24 = Math.floor(totalMinutes / 60) % 24;
  const mins = totalMinutes % 60;
  const period = hrs24 >= 12 ? "PM" : "AM";
  const hrs12 = hrs24 % 12 === 0 ? 12 : hrs24 % 12;
  return `${String(hrs12).padStart(2, "0")}:${String(mins).padStart(2, "0")} ${period}`;
}

export function toIndiaIso(date: string, time = "09:00 AM"): string {
  const totalMinutes = timeToMinutes(time);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${date}T${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:00+05:30`;
}

export function getTodayIndiaDate(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

export function getNowIndiaMinutes(): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Kolkata",
  }).formatToParts(new Date());
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return hour * 60 + minute;
}

export function getIsoDay(dateStr: string): number {
  const d = new Date(`${dateStr}T12:00:00+05:30`);
  const jsDay = d.getDay();
  return jsDay === 0 ? 7 : jsDay;
}

export function hasTimeOverlap(
  startA: number,
  durationA: number,
  startB: number,
  durationB: number,
): boolean {
  const endA = startA + durationA;
  const endB = startB + durationB;
  return startA < endB && endA > startB;
}

export function getAvailableSlotsForDate(params: {
  date: string;
  duration: number;
  staffId: string;
  busySlots: BusySlot[];
  blockedDates: BlockedDate[];
  workingHours: WorkingHour[];
}): { blockedReason?: string; isClosed?: boolean; slots: string[] } {
  const { date, duration, staffId, busySlots, blockedDates, workingHours } = params;
  if (!date) return { slots: [] };

  const blocked = blockedDates.find(
    (item) => item.date === date && (!item.staffId || item.staffId === staffId),
  );
  if (blocked) {
    return { blockedReason: blocked.reason || "Studio closed on this date", slots: [] };
  }

  const isoDay = getIsoDay(date);
  const dayHours = workingHours.find((item) => item.isoDay === isoDay);
  if (!dayHours || dayHours.isClosed) {
    return { isClosed: true, slots: [] };
  }

  const opens = timeToMinutes(dayHours.opensAt);
  const closes = timeToMinutes(dayHours.closesAt);
  const todayIndia = getTodayIndiaDate();
  const nowMinutes = date === todayIndia ? getNowIndiaMinutes() + 15 : -1;

  if (date < todayIndia) {
    return { slots: [] };
  }

  const slots: string[] = [];
  for (let start = opens; start + duration <= closes; start += 30) {
    if (nowMinutes >= 0 && start <= nowMinutes) continue;
    const collision = busySlots.some((busy) => {
      if (busy.date !== date || busy.staffId !== staffId) return false;
      return hasTimeOverlap(start, duration, timeToMinutes(busy.time), busy.duration);
    });
    if (!collision) {
      slots.push(minutesToTime12(start));
    }
  }
  return { slots };
}

export function buildWhatsAppUrl(whatsappNumber: string, message: string): string {
  const digits = normalizePhoneDigits(whatsappNumber) || "919543102039";
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function formatWorkingHoursSummary(hours: WorkingHour[]): string[] {
  const sorted = [...hours].sort((a, b) => a.isoDay - b.isoDay);
  return sorted.map((h) =>
    h.isClosed
      ? `${h.dayLabel}: Closed`
      : `${h.dayLabel}: ${minutesToTime12(timeToMinutes(h.opensAt))} – ${minutesToTime12(timeToMinutes(h.closesAt))}`,
  );
}
