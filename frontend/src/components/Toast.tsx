"use client";

import { useEffect, useState } from "react";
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

export default function ToastHost() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    const listener: Listener = (message) => {
      const id = Date.now() + Math.random();
      setItems((prev) => [...prev.slice(-2), { id, message }]);
      window.setTimeout(() => {
        setItems((prev) => prev.filter((item) => item.id !== id));
      }, 4000);
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  return (
    <div className="toast-region" role="status" aria-live="polite">
      {items.map((item) => (
        <div className="toast" key={item.id}>
          <CheckCircleIcon />
          <span>{item.message}</span>
        </div>
      ))}
    </div>
  );
}
