"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Bell, Volume2, VolumeX, X } from "lucide-react";
import type { OrderRecord } from "@/lib/types";
import styles from "./Admin.module.css";

interface OrderSoundNotifierProps {
  onNewOrders: (orders: OrderRecord[]) => void;
}

export function playOrderChime(audioCtxRef: React.MutableRefObject<AudioContext | null>) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const notes = [1046.5, 1318.5, 1567.98]; // C6 -> E6 -> G6
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);

      gain.gain.setValueAtTime(0.001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.22, now + idx * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.36);
    });
  } catch (err) {
    console.warn("[OrderSoundNotifier] Could not play chime:", err);
  }
}

export function OrderSoundNotifier({ onNewOrders }: OrderSoundNotifierProps) {
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [toastOrder, setToastOrder] = useState<OrderRecord | null>(null);
  const lastCheckedRef = useRef<string>(new Date().toISOString());
  const seenIdsRef = useRef<Set<string>>(new Set());
  const audioCtxRef = useRef<AudioContext | null>(null);

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (next) {
      playOrderChime(audioCtxRef);
    }
  };

  const pollOrders = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/admin/orders?since=${encodeURIComponent(lastCheckedRef.current)}&limit=20`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = await res.json();
      if (data.serverTime) {
        lastCheckedRef.current = data.serverTime;
      }

      const incoming: OrderRecord[] = Array.isArray(data.orders) ? data.orders : [];
      const fresh = incoming.filter((o) => !seenIdsRef.current.has(o.id));
      if (fresh.length > 0) {
        fresh.forEach((o) => seenIdsRef.current.add(o.id));
        if (soundEnabled) {
          playOrderChime(audioCtxRef);
        }
        setToastOrder(fresh[0]);
        onNewOrders(fresh);
      }
    } catch {
      // Non-fatal polling error
    }
  }, [onNewOrders, soundEnabled]);

  useEffect(() => {
    const interval = setInterval(pollOrders, 8000);
    return () => clearInterval(interval);
  }, [pollOrders]);

  useEffect(() => {
    if (!toastOrder) return;
    const timer = setTimeout(() => setToastOrder(null), 9000);
    return () => clearTimeout(timer);
  }, [toastOrder]);

  return (
    <>
      <button
        type="button"
        onClick={toggleSound}
        className={`${styles.soundBtn} ${soundEnabled ? styles.soundBtnOn : ""}`}
        title={soundEnabled ? "Sound alerts enabled (click to mute)" : "Sound alerts muted (click to enable & test)"}
      >
        {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
        <span>{soundEnabled ? "Sound On" : "Sound Muted"}</span>
      </button>

      {toastOrder && (
        <div className={styles.toast} role="status" aria-live="polite">
          <Bell size={20} color="#f3c878" />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 13 }}>
              New Order {toastOrder.orderNumber}
            </div>
            <div style={{ fontSize: 12, opacity: 0.85 }}>
              {toastOrder.customer.firstName} • Rs. {toastOrder.totalPrice.toLocaleString()} ({toastOrder.shippingAddress.city})
            </div>
          </div>
          <button
            type="button"
            onClick={() => setToastOrder(null)}
            style={{ background: "transparent", border: "none", color: "#fff", cursor: "pointer" }}
            aria-label="Dismiss notification"
          >
            <X size={16} />
          </button>
        </div>
      )}
    </>
  );
}
