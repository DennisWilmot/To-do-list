"use client";

import { useEffect } from "react";
import { StoreProvider, useStore } from "@/lib/store";
import TodayScreen from "@/components/TodayScreen";
import GoalsScreen from "@/components/GoalsScreen";
import InsightsScreen from "@/components/InsightsScreen";
import NotesScreen from "@/components/NotesScreen";
import TabBar from "@/components/TabBar";
import MapSheet from "@/components/sheets/MapSheet";
import CompleteSheet from "@/components/sheets/CompleteSheet";
import CloseSheet from "@/components/sheets/CloseSheet";
import CheckinSheet from "@/components/sheets/CheckinSheet";
import Duel from "@/components/Duel";
import Grill from "@/components/Grill";

function App() {
  const { state } = useStore();
  const { tab } = state.ui;

  // register the service worker for PWA / installable behavior
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    } else if ("serviceWorker" in navigator) {
      // A dev worker can cache HMR assets and make local testing appear stale.
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        registrations.forEach((registration) => registration.unregister());
      });
    }
  }, []);

  // Keep the app pinned to the visual viewport when a mobile keyboard opens.
  // This avoids Safari moving the whole document to reveal a focused field.
  useEffect(() => {
    const root = document.documentElement;
    const viewport = window.visualViewport;
    const syncViewport = () => {
      const visibleHeight = Math.round(viewport?.height || window.innerHeight);
      const visibleTop = Math.round(viewport?.offsetTop || 0);
      root.style.setProperty("--app-height", `${visibleHeight}px`);
      root.style.setProperty("--app-offset-top", `${visibleTop}px`);
    };
    const resetForOrientation = () => {
      syncViewport();
    };
    syncViewport();
    viewport?.addEventListener("resize", syncViewport);
    viewport?.addEventListener("scroll", syncViewport);
    window.addEventListener("orientationchange", resetForOrientation);
    return () => {
      viewport?.removeEventListener("resize", syncViewport);
      viewport?.removeEventListener("scroll", syncViewport);
      window.removeEventListener("orientationchange", resetForOrientation);
    };
  }, []);

  return (
    <div className="app-frame">
      <div className="app-glow" />
      <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
        {/* status spacer for notch / standalone */}
        <div style={{ height: "max(28px, env(safe-area-inset-top))", flex: "none" }} />

        {tab === "today" && <TodayScreen />}
        {tab === "goals" && <GoalsScreen />}
        {tab === "notes" && <NotesScreen />}
        {tab === "insights" && <InsightsScreen />}

        <TabBar />
      </div>

      {/* overlays */}
      <MapSheet />
      <CompleteSheet />
      <CloseSheet />
      <CheckinSheet />
      <Duel />
      <Grill />
    </div>
  );
}

export default function Page() {
  return (
    <StoreProvider>
      <App />
    </StoreProvider>
  );
}
