"use client";

import { useEffect, useRef } from "react";
import { useStore } from "@/lib/store";
import type { Note } from "@/lib/types";

function noteTitle(note: Note): string {
  return note.body.split(/\n/).map((line) => line.trim()).find(Boolean)?.slice(0, 80) || "New Note";
}

function notePreview(note: Note): string {
  const lines = note.body.split(/\n/).map((line) => line.trim()).filter(Boolean);
  return lines.slice(1).join(" ").slice(0, 110) || "No additional text";
}

function noteDate(value: string): string {
  const date = new Date(value);
  const today = new Date();
  return date.toDateString() === today.toDateString()
    ? new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(date)
    : new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(date);
}

export default function NotesScreen() {
  const { state, dispatch } = useStore();
  const note = state.data.notes.find((item) => item.id === state.ui.noteFor);
  const editor = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (note) editor.current?.focus();
  }, [note?.id]);

  if (note) {
    return (
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", padding: "4px 18px 0" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "3px 0 12px" }}>
          <button onClick={() => dispatch({ type: "closeNote" })} style={toolbarButton}>‹ Notes</button>
          <button onClick={() => dispatch({ type: "deleteNote", id: note.id })} style={{ ...toolbarButton, color: "var(--muted)", fontSize: 13 }}>Delete</button>
        </div>
        <textarea
          ref={editor}
          aria-label="Note"
          value={note.body}
          onChange={(event) => dispatch({ type: "updateNote", id: note.id, body: event.target.value })}
          placeholder="Start writing…"
          style={{ flex: 1, width: "100%", minHeight: 0, resize: "none", border: "none", outline: "none", background: "transparent", color: "var(--text)", fontSize: 17, lineHeight: 1.55, padding: "8px 3px 40px" }}
        />
      </div>
    );
  }

  const notes = [...state.data.notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "6px 22px 110px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "4px 0 18px" }}>
        <h1 style={{ margin: 0, fontSize: 33, letterSpacing: "-.5px" }}>Notes</h1>
        <button aria-label="New note" onClick={() => dispatch({ type: "newNote" })} style={{ ...toolbarButton, fontSize: 27, lineHeight: 1 }}>＋</button>
      </div>
      <div style={{ overflow: "hidden", borderRadius: 17, background: "var(--surface)", border: "1px solid var(--line)" }}>
        {notes.map((item, index) => (
          <button
            key={item.id}
            onClick={() => dispatch({ type: "openNote", id: item.id })}
            style={{ width: "100%", display: "block", padding: "14px 16px", border: "none", borderBottom: index < notes.length - 1 ? "1px solid var(--line-row)" : "none", background: "transparent", color: "var(--text)", textAlign: "left" }}
          >
            <span style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 16, fontWeight: 700 }}>{noteTitle(item)}</span>
            <span style={{ display: "flex", gap: 8, marginTop: 4, minWidth: 0, fontSize: 12.5, color: "var(--muted)" }}>
              <span style={{ flex: "none" }}>{noteDate(item.updatedAt)}</span>
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{notePreview(item)}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

const toolbarButton: React.CSSProperties = { padding: "6px 4px", border: "none", background: "transparent", color: "var(--accent-bright)", fontSize: 16, fontWeight: 650 };
