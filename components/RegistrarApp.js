"use client";

import { useEffect } from "react";

// Registra el service worker (public/sw.js) solo en produccion.
export default function RegistrarApp() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
