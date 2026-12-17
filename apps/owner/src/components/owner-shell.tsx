"use client";

import {
  Bell,
  CalendarDays,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Scissors,
  Settings,
  Users,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { ownerStore } from "@/lib/store";
import { OwnerProvider, useOwnerApp } from "./owner-context";

function ShellContent({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { profile, authChecked, toastMessage, dismissToast, refreshAll, setProfile } = useOwnerApp();

  const isLoginPage = pathname.startsWith("/login");

  useEffect(() => {
    if (!authChecked) return;
    if (!profile && !isLoginPage) {
      router.replace("/login");
    } else if (profile && isLoginPage) {
      router.replace("/");
    }
  }, [authChecked, isLoginPage, profile, router]);

  async function handleSignOut() {
    await ownerStore.signOut();
    setProfile(null);
    router.replace("/login");
  }

  async function requestNotifications() {
    if (typeof window !== "undefined" && "Notification" in window) {
      const perm = await Notification.requestPermission();
      if (perm === "granted") {
        new Notification("Padma Spa Owner", {
          body: "Real-time booking alerts are enabled.",
        });
      }
    }
  }

  if (isLoginPage) {
    return <main className="owner-main" style={{ paddingBottom: 24 }}>{children}</main>;
  }

  if (!authChecked || !profile) {
    return (
      <main className="owner-main">
        <div className="panel" style={{ textAlign: "center", padding: 28 }}>
          Verifying Padma Spa Owner session...
        </div>
      </main>
    );
  }

  return (
    <>
      <header className="owner-topbar">
        <div className="owner-topbar-inner">
          <Link href="/" className="owner-brand">
            <div style={{ background: "#fffaf3", padding: "3px 8px", borderRadius: 8 }}>
              <Image
                src="/images/padma-logo.png"
                alt="Padma Spa Owner"
                width={94}
                height={31}
                style={{ objectFit: "contain" }}
              />
            </div>
            <span className="owner-badge">Owner</span>
          </Link>

          <nav className="owner-desktop-nav" aria-label="Owner desktop navigation">
            <Link href="/" className={pathname === "/" ? "active" : ""}>Today</Link>
            <Link href="/calendar" className={pathname.startsWith("/calendar") ? "active" : ""}>Calendar</Link>
            <Link href="/services" className={pathname.startsWith("/services") ? "active" : ""}>Services</Link>
            <Link href="/customers" className={pathname.startsWith("/customers") ? "active" : ""}>Customers</Link>
            <Link href="/revenue" className={pathname.startsWith("/revenue") ? "active" : ""}>Revenue</Link>
            <Link href="/settings" className={pathname.startsWith("/settings") ? "active" : ""}>Settings</Link>
          </nav>

          <div className="owner-topbar-actions">
            <Link
              href="/customers"
              className="owner-icon-btn"
              aria-label="Customer Directory"
              style={{
                background: pathname.startsWith("/customers") ? "rgba(230,193,115,0.22)" : undefined,
              }}
            >
              <Users size={16} />
              <span className="owner-clients-label">Clients</span>
            </Link>
            <button
              type="button"
              className="owner-icon-btn"
              aria-label="Enable booking alerts"
              onClick={requestNotifications}
            >
              <Bell size={16} />
            </button>
            <button
              type="button"
              className="owner-icon-btn"
              aria-label="Sign out"
              onClick={handleSignOut}
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </header>

      {toastMessage && (
        <div className="live-toast" role="status">
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => {
              dismissToast();
              void refreshAll();
            }}
            style={{ background: "transparent", border: 0, color: "#fffaf3", cursor: "pointer", minWidth: 36, minHeight: 36 }}
            aria-label="Dismiss notification"
          >
            <X size={17} />
          </button>
        </div>
      )}

      <main className="owner-main">{children}</main>

      <nav className="owner-bottom-nav" aria-label="Owner bottom navigation">
        <Link href="/" className={`owner-bottom-item ${pathname === "/" ? "active" : ""}`}>
          <span className="nav-pill"><LayoutDashboard size={19} /></span>
          <span>Today</span>
        </Link>
        <Link href="/calendar" className={`owner-bottom-item ${pathname.startsWith("/calendar") ? "active" : ""}`}>
          <span className="nav-pill"><CalendarDays size={19} /></span>
          <span>Calendar</span>
        </Link>
        <Link href="/services" className={`owner-bottom-item ${pathname.startsWith("/services") ? "active" : ""}`}>
          <span className="nav-pill"><Scissors size={19} /></span>
          <span>Services</span>
        </Link>
        <Link href="/revenue" className={`owner-bottom-item ${pathname.startsWith("/revenue") ? "active" : ""}`}>
          <span className="nav-pill"><IndianRupee size={19} /></span>
          <span>Revenue</span>
        </Link>
        <Link href="/settings" className={`owner-bottom-item ${pathname.startsWith("/settings") ? "active" : ""}`}>
          <span className="nav-pill"><Settings size={19} /></span>
          <span>Settings</span>
        </Link>
      </nav>
    </>
  );
}

export function OwnerAppShell({ children }: { children: ReactNode }) {
  return (
    <OwnerProvider>
      <ShellContent>{children}</ShellContent>
    </OwnerProvider>
  );
}
