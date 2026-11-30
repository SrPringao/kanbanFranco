import type { ReactNode } from "react";

/**
 * Marco de cada pantalla. En el celular (< 640px) es fijo al tamaño exacto de la pantalla
 * y solo <main> se desplaza, sin rebote: la página no se jala ni deja ver el fondo, igual
 * que en ExpenseBro. En escritorio no cambia nada: la página se desplaza normal.
 *
 * `withFab`: deja espacio abajo para la barra flotante de "Qué hay que hacer…".
 */
export function AppShell({
  children,
  className = "",
  withFab = false,
}: {
  children: ReactNode;
  className?: string;
  withFab?: boolean;
}) {
  return (
    <div className="app-shell">
      {/* Franja bajo la hora y la batería: el contenido pasa por debajo sin encimarse. */}
      <div className="status-scrim" aria-hidden />
      <main data-scrollable className={`app-scroll ${withFab ? "app-scroll-fab" : ""} ${className}`}>
        {children}
      </main>
    </div>
  );
}
