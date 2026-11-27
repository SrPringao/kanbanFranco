// Colores de proyecto. A partir de un color elegido se derivan dos versiones legibles:
// una para texto sobre fondo claro y otra para fondo oscuro (spec 4.3: nunca usar el
// color base sobre la superficie oscura).

export const PROJECT_PALETTE = [
  "#2747C9", // azul
  "#3A746B", // verde azulado
  "#5F40A1", // morado
  "#761232", // vino
  "#2F7D32", // verde
  "#0E6E8C", // cian
  "#3730A3", // índigo
  "#A3246B", // rosa
  "#8A6100", // ocre
  "#7C4A1E", // café
  "#B42318", // rojo
  "#4B5563", // gris
] as const;

export function isHexColor(value: string) {
  return /^#[0-9a-fA-F]{6}$/.test(value);
}

function hexToHsl(hex: string) {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: l * 100 };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return { h: h * 60, s: s * 100, l: l * 100 };
}

function hslToHex(h: number, s: number, l: number) {
  const sat = s / 100;
  const light = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sat * Math.min(light, 1 - light);
  const f = (n: number) => light - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = (x: number) =>
    Math.round(x * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`.toUpperCase();
}

function luminance(hex: string) {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const LIGHT_SURFACE = "#FFFFFF";
const DARK_SURFACE = "#18181B";

/**
 * Del color elegido: `color` (se oscurece solo si no alcanza 4.5:1 sobre blanco) y
 * `colorDark` (versión clara que alcanza 4.5:1 sobre la superficie oscura).
 */
export function deriveProjectColors(hex: string) {
  const { h, s, l } = hexToHsl(hex);
  let lightL = l;
  let color = hex.toUpperCase();
  while (contrast(color, LIGHT_SURFACE) < 4.5 && lightL > 5) {
    lightL -= 2;
    color = hslToHex(h, s, lightL);
  }
  let darkL = Math.max(l, 66);
  let colorDark = hslToHex(h, Math.min(s, 75), darkL);
  while (contrast(colorDark, DARK_SURFACE) < 4.5 && darkL < 95) {
    darkL += 2;
    colorDark = hslToHex(h, Math.min(s, 75), darkL);
  }
  return { color, colorDark };
}
