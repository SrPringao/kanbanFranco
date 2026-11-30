"use client";

import { useEffect, useState } from "react";

/**
 * Alto del teclado en pantalla (0 si está cerrado). En iOS el teclado no reduce la página:
 * las hojas y paneles fijos abajo quedarían tapados, así que se suben con este valor.
 */
export function useKeyboardInset() {
  const [inset, setInset] = useState(0);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      const covered = window.innerHeight - viewport.height - viewport.offsetTop;
      // Menos de 80px es la barra de Safari o redondeo, no el teclado.
      setInset(covered > 80 ? Math.round(covered) : 0);
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, []);

  return inset;
}
