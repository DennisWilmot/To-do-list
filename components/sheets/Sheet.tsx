"use client";

import React from "react";

/** Bottom sheet shell: dim backdrop + slide-up panel. */
export default function Sheet({
  onClose,
  accent = "rgba(198,113,57,.25)",
  children,
}: {
  onClose: () => void;
  accent?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="viewport-overlay" style={{ zIndex: 20, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
      <div onClick={onClose} style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,.6)", animation: "fadeIn .2s ease" }} />
      <div
        style={{
          position: "relative",
          width: "100%",
          maxWidth: 430,
          margin: "0 auto",
          background: "var(--surface)",
          borderTop: `1px solid ${accent}`,
          borderRadius: "24px 24px 0 0",
          padding: "22px 22px calc(34px + env(safe-area-inset-bottom))",
          animation: "sheetUp .28s cubic-bezier(.22,1,.36,1)",
          boxShadow: "0 -16px 50px rgba(0,0,0,.6)",
        }}
      >
        <div style={{ width: 38, height: 5, borderRadius: 5, background: "#4a3c30", margin: "0 auto 16px" }} />
        {children}
      </div>
    </div>
  );
}

export const sheetKicker = (color: string): React.CSSProperties => ({
  fontSize: 12,
  fontWeight: 700,
  letterSpacing: ".4px",
  textTransform: "uppercase",
  color,
});

export const sheetTitle: React.CSSProperties = {
  fontSize: 19,
  fontWeight: 700,
  margin: "6px 0 4px",
  lineHeight: 1.3,
};
