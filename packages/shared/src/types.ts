export type UserRole = "customer" | "staff" | "manager" | "owner";

export type BookingStatus =
  | "pending"
  | "confirmed"
  | "checked_in"
  | "in_service"
  | "completed"
  | "cancelled"
  | "no_show";

export type PaymentStatus = "unpaid" | "pending" | "paid" | "refunded" | "failed";

export type PaymentMethod = "cash" | "upi" | "card" | "bank_transfer" | "razorpay";

export type PaymentType = "deposit" | "settlement" | "refund";

export type Service = {
  id: string;
  dbId?: string;
  name: string;
  category: string;
  duration: number;
  price: number;
  depositPercent: number;
  description: string;
  active: boolean;
  featured?: boolean;
};

export type Staff = {
  id: string;
  dbId?: string;
  name: string;
  role: string;
  active: boolean;
  services: string[];
};

export type WorkingHour = {
  id?: string;
  isoDay: number;
  dayLabel: string;
  opensAt: string;
  closesAt: string;
  isClosed: boolean;
};

export type StudioSettings = {
  studioName: string;
  subtitle: string;
  tagline: string;
  phone: string;
  whatsappNumber: string;
  address: string;
  bookingNotice: string;
  defaultDepositPercent: number;
};

export type Booking = {
  id: string;
  reference: string;
  customerId?: string;
  customerName: string;
  phone: string;
  email: string;
  serviceId: string;
  serviceName: string;
  staffId: string;
  staffName: string;
  date: string;
  time: string;
  duration: number;
  total: number;
  deposit: number;
  paymentStatus: PaymentStatus;
  status: BookingStatus;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
};

export type NewBookingInput = {
  customerName: string;
  phone: string;
  email: string;
  serviceId: string;
  staffId: string;
  date: string;
  time: string;
  notes?: string;
};

export type BlockedDate = {
  id: string;
  date: string;
  reason: string;
  staffId?: string;
};

export type BusySlot = {
  staffId: string;
  date: string;
  time: string;
  duration: number;
};

export type TransactionRecord = {
  id: string;
  bookingId: string;
  bookingReference?: string;
  customerName?: string;
  serviceName?: string;
  amount: number;
  paymentMethod: PaymentMethod;
  paymentType: PaymentType;
  referenceNote?: string;
  recordedBy?: string;
  recordedAt: string;
};

export type NewTransactionInput = {
  bookingId: string;
  amount: number;
  paymentMethod: PaymentMethod;
  paymentType: PaymentType;
  referenceNote?: string;
};

export type Profile = {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: UserRole;
  glowPoints: number;
};

export type CustomerSummary = {
  key: string;
  name: string;
  phone: string;
  email: string;
  totalBookings: number;
  activeBookings: number;
  completedBookings: number;
  lastDate?: string;
  nextDate?: string;
  recordedPaid: number;
};

export type BridalPackage = {
  name: string;
  price: number;
  description: string;
  features: string[];
  serviceCode: string;
};

export type DataSourceMode = "supabase" | "local-sync" | "local-browser";
