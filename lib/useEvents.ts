"use client";
import { useEffect, useState } from "react";
import { EVENTS, type PoliticalEvent } from "./data";

let cache: PoliticalEvent[] | null = null;
let inflight: Promise<PoliticalEvent[]> | null = null;

function load() {
  if (cache) return Promise.resolve(cache);
  inflight ||= fetch("/api/events")
    .then((r) => r.json())
    .then((j) => (cache = Array.isArray(j?.events) && j.events.length ? j.events : EVENTS))
    .catch(() => EVENTS);
  return inflight;
}

/** Peristiwa politik terbaru (data/events.json); mulai dari salinan bawaan agar langsung tampil. */
export function useEvents(): PoliticalEvent[] {
  const [ev, setEv] = useState<PoliticalEvent[]>(cache ?? EVENTS);
  useEffect(() => { let alive = true; load().then((e) => alive && setEv(e)); return () => { alive = false; }; }, []);
  return ev;
}
