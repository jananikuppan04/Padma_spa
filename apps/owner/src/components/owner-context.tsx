"use client";

import {
  DEFAULT_GALLERY_ITEMS,
  DEFAULT_STUDIO_SETTINGS,
  DEFAULT_WORKING_HOURS,
  type BlockedDate,
  type Booking,
  type DataSourceMode,
  type GalleryItem,
  type Profile,
  type Service,
  type StudioSettings,
  type TransactionRecord,
  type WorkingHour,
} from "@padma/shared";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ownerStore } from "@/lib/store";

type OwnerContextValue = {
  profile: Profile | null;
  authChecked: boolean;
  mode: DataSourceMode | null;
  bookings: Booking[];
  blockedDates: BlockedDate[];
  services: Service[];
  galleryItems: GalleryItem[];
  workingHours: WorkingHour[];
  studioSettings: StudioSettings;
  transactions: TransactionRecord[];
  loading: boolean;
  toastMessage: string;
  dismissToast: () => void;
  refreshAll: () => Promise<void>;
  setProfile: (next: Profile | null) => void;
};

const OwnerContext = createContext<OwnerContextValue | null>(null);

export function OwnerProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [mode, setMode] = useState<DataSourceMode | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [blockedDates, setBlockedDates] = useState<BlockedDate[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>(DEFAULT_GALLERY_ITEMS);
  const [workingHours, setWorkingHours] = useState<WorkingHour[]>(DEFAULT_WORKING_HOURS);
  const [studioSettings, setStudioSettings] = useState<StudioSettings>(DEFAULT_STUDIO_SETTINGS);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState("");
  const prevBookingCountRef = useRef<number | null>(null);

  const refreshAll = useCallback(async () => {
    try {
      const [currentMode, prof] = await Promise.all([
        ownerStore.getMode(),
        ownerStore.getCurrentProfile().catch(() => null),
      ]);
      setMode(currentMode);

      const isAuthorized = Boolean(prof && ["owner", "manager"].includes(prof.role));
      setProfile(isAuthorized ? prof : null);
      setAuthChecked(true);

      if (!isAuthorized) {
        setBookings([]);
        setTransactions([]);
        return;
      }

      const [bRows, blkRows, svcRows, galRows, hrRows, settings, txRows] = await Promise.all([
        ownerStore.listAllBookings().catch(() => []),
        ownerStore.listBlockedDates().catch(() => []),
        ownerStore.listServices(true).catch(() => []),
        ownerStore.listGalleryItems(true).catch(() => DEFAULT_GALLERY_ITEMS),
        ownerStore.listWorkingHours().catch(() => DEFAULT_WORKING_HOURS),
        ownerStore.getStudioSettings().catch(() => DEFAULT_STUDIO_SETTINGS),
        ownerStore.listTransactions().catch(() => []),
      ]);

      if (prevBookingCountRef.current !== null && bRows.length > prevBookingCountRef.current) {
        const latest = bRows[0] ?? bRows[bRows.length - 1];
        const venueTag = latest?.venueType === "on_location" ? "On-Location / Venue" : "Studio Visit";
        const msg = `New request ${latest?.reference ?? ""}: ${latest?.customerName ?? "Customer"} · ${latest?.serviceName ?? "Service"} (${venueTag})`;
        setToastMessage(msg);
        if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
          try {
            new Notification("Padma Spa Owner — New Request", { body: msg });
          } catch {
            // ignore notification errors
          }
        }
      }
      prevBookingCountRef.current = bRows.length;

      setBookings(bRows);
      setBlockedDates(blkRows);
      setServices(svcRows);
      setGalleryItems(galRows);
      setWorkingHours(hrRows);
      setStudioSettings(settings);
      setTransactions(txRows);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
    const initTimer = window.setTimeout(() => {
      void refreshAll();
    }, 0);
    const unsub = ownerStore.subscribeToUpdates(() => {
      void refreshAll();
    });
    return () => {
      window.clearTimeout(initTimer);
      unsub();
    };
  }, [refreshAll]);

  const dismissToast = useCallback(() => setToastMessage(""), []);

  const value = useMemo<OwnerContextValue>(
    () => ({
      profile,
      authChecked,
      mode,
      bookings,
      blockedDates,
      services,
      galleryItems,
      workingHours,
      studioSettings,
      transactions,
      loading,
      toastMessage,
      dismissToast,
      refreshAll,
      setProfile,
    }),
    [
      profile,
      authChecked,
      mode,
      bookings,
      blockedDates,
      services,
      galleryItems,
      workingHours,
      studioSettings,
      transactions,
      loading,
      toastMessage,
      dismissToast,
      refreshAll,
    ],
  );

  return <OwnerContext.Provider value={value}>{children}</OwnerContext.Provider>;
}

export function useOwnerApp() {
  const ctx = useContext(OwnerContext);
  if (!ctx) throw new Error("useOwnerApp must be used inside OwnerProvider");
  return ctx;
}
