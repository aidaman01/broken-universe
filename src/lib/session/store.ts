"use client";

import { useSyncExternalStore } from "react";
import { sessionReducer, type SessionAction } from "./reducer";
import type { Session } from "./types";

/**
 * A tiny client-side store for the one active session, shared by the lab and report pages.
 * The session is saved to localStorage so a reload keeps progress.
 */

const STORAGE_KEY = "broken-universe.session.v1";

let current: Session | null = null;
let loaded = false;
const listeners = new Set<() => void>();

function load(): Session | null {
  if (loaded) return current;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Session;
      if (parsed && parsed.version === 1) current = parsed;
    }
  } catch {
    current = null;
  }
  return current;
}

function save() {
  try {
    if (current) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage full or blocked (private mode): the session still works in memory.
  }
}

function emit() {
  save();
  for (const l of listeners) l();
}

export function getSession(): Session | null {
  return load();
}

export function setSession(session: Session | null) {
  load();
  current = session;
  emit();
}

export function dispatch(action: SessionAction) {
  const state = load();
  if (!state) return;
  const next = sessionReducer(state, action);
  if (next !== state) {
    current = next;
    emit();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSession(): Session | null {
  return useSyncExternalStore(subscribe, getSession, () => null);
}
