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
    let stableHeight = Math.round(window.innerHeight);
    const syncViewport = () => {
      const focused = document.activeElement instanceof HTMLInputElement
        || document.activeElement instanceof HTMLTextAreaElement
        || document.activeElement instanceof HTMLSelectElement;
      const candidate = Math.round(window.innerHeight);
      // iOS reports a much shorter viewport while its keyboard is animating.
      // Keeping the pre-keyboard layout height prevents the app surface from
      // ending above the keyboard and exposing a large black strip.
      if (!focused || candidate > stableHeight) stableHeight = candidate;
      root.style.setProperty("--app-height", `${stableHeight}px`);
      const visibleHeight = Math.round(viewport?.height || stableHeight);
      const keyboardHeight = focused ? Math.max(0, stableHeight - visibleHeight) : 0;
      root.style.setProperty("--keyboard-height", `${keyboardHeight}px`);
      document.body.classList.toggle("keyboard-open", keyboardHeight > 80);
    };
    const resetForOrientation = () => {
      stableHeight = Math.round(window.innerHeight);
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
      document.body.classList.remove("keyboard-open");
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
