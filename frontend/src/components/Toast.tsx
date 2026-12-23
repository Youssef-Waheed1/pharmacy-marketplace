"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircleIcon } from "@/components/Icons";

type Listener = (message: string) => void;
const listeners = new Set<Listener>();

/** Show a short status message at the bottom of the screen. */
export function toast(message: string): void {
  listeners.forEach((listener) => listener(message));
}

interface ToastItem {
  id: number;
  message: string;
}

const TOAST_MS = 4000;

function ToastRow({ item, onDone }: { item: ToastItem; onDone: (id: number) => void }) {
  const remaining = useRef(TOAST_MS);
  const startedAt = useRef(0);
  const timer = useRef<number | null>(null);

  const start = useCallback(() => {
    startedAt.current = Date.now();
    timer.current = window.setTimeout(() => onDone(item.id), remaining.current);
  }, [item.id, onDone]);

  useEffect(() => {
    start();
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, [start]);

  // Pause the dismiss timer while the toast is hovered (devices with a mouse only);
  // the CSS progress bar pauses through .toast:hover in globals.css.
  const pause = () => {
    if (timer.current === null) return;
    if (!window.matchMedia("(hover: hover)").matches) return;
    window.clearTimeout(timer.current);
    timer.current = null;
    remaining.current = Math.max(0, remaining.current - (Date.now() - startedAt.current));
  };

  const resume = () => {
    if (timer.current !== null) return;
    start();
  };

  return (
    <div className="toast" onMouseEnter={pause} onMouseLeave={resume}>
      <CheckCircleIcon />
      <span>{item.message}</span>
      <span className="toast-progress" aria-hidden="true" />
    </div>
  );
}

export default function ToastHost() {
  const [items, setItems] = useState<ToastItem[]>([]);
  const remove = useCallback((id: number) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    const listener: Listener = (message) => {
      const id = Date.now() + Math.random();
      setItems((prev) => [...prev.slice(-2), { id, message }]);
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  return (
    <div className="toast-region" role="status" aria-live="polite">
      {items.map((item) => (
        <ToastRow key={item.id} item={item} onDone={remove} />
      ))}
    </div>
  );
}
