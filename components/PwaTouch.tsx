"use client";

import { useTheme } from "next-themes";
import { useEffect } from "react";

/** El contenedor que se desplaza bajo el dedo: el más cercano con scroll vertical real. */
function scrollerFor(target: EventTarget | null): HTMLElement | null {
  let node = target instanceof Element ? target : null;
  while (node && node !== document.body) {
    if (node instanceof HTMLElement) {
      if (node.hasAttribute("data-scrollable")) return node;
      const { overflowY } = getComputedStyle(node);
      if ((overflowY === "auto" || overflowY === "scroll") && node.scrollHeight > node.clientHeight) return node;
    }
    node = node.parentElement;
  }
  return null;
}

/**
 * Comportamiento de app en el celular (mismo enfoque que ExpenseBro):
 * - Jalar hacia abajo cuando el contenido ya está hasta arriba no mueve nada: la pantalla
 *   queda fija y no se ve el fondo detrás (iOS anterior a 16 ignora overscroll-behavior).
 * - La barra de estado toma el color del tema elegido en la app, no solo el del sistema.
 */
export function PwaTouch() {
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    let startX = 0;
    let startY = 0;
    let atTop = false;
    let decided = false;
    let block = false;

    const onStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) return;
      startX = event.touches[0].clientX;
      startY = event.touches[0].clientY;
      const scroller = scrollerFor(event.target);
      atTop = scroller ? scroller.scrollTop <= 0 : true;
      decided = false;
      block = false;
    };

    const onMove = (event: TouchEvent) => {
      if (event.touches.length !== 1 || !atTop) return;
      const dx = event.touches[0].clientX - startX;
      const dy = event.touches[0].clientY - startY;
      // Se decide una vez por gesto: solo un jalón vertical hacia abajo; los deslizamientos
      // horizontales (filas, filtros) siguen funcionando.
      if (!decided && Math.abs(dx) + Math.abs(dy) > 4) {
        decided = true;
        block = dy > 0 && Math.abs(dy) > Math.abs(dx);
      }
      if (block && event.cancelable) event.preventDefault();
    };

    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMove, { passive: false });
    return () => {
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchmove", onMove);
    };
  }, []);

  useEffect(() => {
    if (!resolvedTheme) return;
    const color = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
    if (!color) return;
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.setAttribute("content", color));
  }, [resolvedTheme]);

  return null;
}
