"use client";

import { useEffect } from "react";

/** Registra /sw.js para que Android ofrezca instalarla como app. */
export function PwaServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
  }, []);
  return null;
}
