"use client";

import { useLayoutEffect, useRef, type TextareaHTMLAttributes } from "react";

/** Textarea que crece con su contenido: muestra todo el texto sin scroll interno. */
export function AutoTextarea({ value, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { value: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    };
    fit();
    // El ancho cambia al abrir el drawer o girar el teléfono: recalcula el alto.
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, [value]);

  return <textarea ref={ref} value={value} {...props} />;
}
