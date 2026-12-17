"use client";

import {
  DEFAULT_GALLERY_ITEMS,
  DEFAULT_STUDIO_SETTINGS,
  DEFAULT_WORKING_HOURS,
  services as fallbackServices,
  type Booking,
  type DataSourceMode,
  type GalleryItem,
  type Profile,
  type Service,
  type StudioSettings,
  type WorkingHour,
} from "@padma/shared";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { customerStore } from "@/lib/store";

type CustomerContextValue = {
  services: Service[];
  galleryItems: GalleryItem[];
  workingHours: WorkingHour[];
  studioSettings: StudioSettings;
  profile: Profile | null;
  myBookings: Booking[];
  savedServiceIds: string[];
  loading: boolean;
  mode: DataSourceMode | null;
  showOnboarding: boolean;
  dismissOnboarding: () => void;
  replayOnboarding: () => void;
  toggleSavedService: (serviceId: string) => void;
  refreshAll: () => Promise<void>;
  setProfile: (next: Profile | null) => void;
};

const CustomerContext = createContext<CustomerContextValue | null>(null);

const SAVED_KEY = "padma-customer-saved-services";
const ONBOARDED_KEY = "padma-customer-onboarded-v2";

export function CustomerProvider({ children }: { children: ReactNode }) {
  const [services, setServices] = useState<Service[]>(fallbackServices);
  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>(DEFAULT_GALLERY_ITEMS);
  const [workingHours, setWorkingHours] = useState<WorkingHour[]>(DEFAULT_WORKING_HOURS);
  const [studioSettings, setStudioSettings] = useState<StudioSettings>(DEFAULT_STUDIO_SETTINGS);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [myBookings, setMyBookings] = useState<Booking[]>([]);
  const [savedServiceIds, setSavedServiceIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<DataSourceMode | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);

  const refreshAll = useCallback(async () => {
    try {
      const [currentMode, svc, gal, hrs, settings, prof, bookings] = await Promise.all([
        customerStore.getMode(),
        customerStore.listServices(false).catch(() => fallbackServices),
        customerStore.listGalleryItems(false).catch(() => DEFAULT_GALLERY_ITEMS),
        customerStore.listWorkingHours().catch(() => DEFAULT_WORKING_HOURS),
        customerStore.getStudioSettings().catch(() => DEFAULT_STUDIO_SETTINGS),
        customerStore.getCurrentProfile().catch(() => null),
        customerStore.listMyBookings().catch(() => []),
      ]);
      setMode(currentMode);
      setServices(svc);
      setGalleryItems(gal);
      setWorkingHours(hrs);
      setStudioSettings(settings);
      setProfile(prof);
      setMyBookings(bookings);
      if (typeof window !== "undefined") {
        try {
          const savedRaw = window.localStorage.getItem(SAVED_KEY);
          if (savedRaw) setSavedServiceIds(JSON.parse(savedRaw) as string[]);
          const onboarded = window.localStorage.getItem(ONBOARDED_KEY);
          if (!onboarded) setShowOnboarding(true);
        } catch {
          // ignore storage errors
        }
      }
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
    const unsubscribe = customerStore.subscribeToUpdates(() => {
      void refreshAll();
    });
    return () => {
      window.clearTimeout(initTimer);
      unsubscribe();
    };
  }, [refreshAll]);

  const dismissOnboarding = useCallback(() => {
    setShowOnboarding(false);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(ONBOARDED_KEY, "true");
    }
  }, []);

  const replayOnboarding = useCallback(() => {
    setShowOnboarding(true);
  }, []);

  const toggleSavedService = useCallback((serviceId: string) => {
    setSavedServiceIds((prev) => {
      const next = prev.includes(serviceId)
        ? prev.filter((id) => id !== serviceId)
        : [...prev, serviceId];
      if (typeof window !== "undefined") {
        window.localStorage.setItem(SAVED_KEY, JSON.stringify(next));
      }
      return next;
    });
  }, []);

  const value = useMemo<CustomerContextValue>(
    () => ({
      services,
      galleryItems,
      workingHours,
      studioSettings,
      profile,
      myBookings,
      savedServiceIds,
      loading,
      mode,
      showOnboarding,
      dismissOnboarding,
      replayOnboarding,
      toggleSavedService,
      refreshAll,
      setProfile,
    }),
    [
      services,
      galleryItems,
      workingHours,
      studioSettings,
      profile,
      myBookings,
      savedServiceIds,
      loading,
      mode,
      showOnboarding,
      dismissOnboarding,
      replayOnboarding,
      toggleSavedService,
      refreshAll,
    ],
  );

  return <CustomerContext.Provider value={value}>{children}</CustomerContext.Provider>;
}

export function useCustomerApp() {
  const ctx = useContext(CustomerContext);
  if (!ctx) throw new Error("useCustomerApp must be used inside CustomerProvider");
  return ctx;
}
