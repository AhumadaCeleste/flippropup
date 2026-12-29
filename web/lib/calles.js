// Ubica un cuadrante a partir de las cuatro calles que lo encierran (solo en el servidor: usa el trazado de toda la ciudad).
// Trazado: Georef / INDEC, datos.gob.ar (CC-BY 4.0). Se genera con scraper/calles.py.
import trazado from "./datos/calles-cordoba.json";
import { ordenarEsquinas } from "./area";

const M_LAT = 1.1057, M_LNG = 0.9497; // metros por cienmilésimo de grado en Córdoba
const APROXIMAR = 600; // hasta cuántos metros se estira una calle que cambia de nombre antes de llegar a la otra

// Palabras que la gente escribe distinto (o saltea) y el registro abrevia.
const SOBRAN = new Set(("av avda avenida bv bvd blvd bvar boulevard bulevar calle pje pasaje de del la las los el y e " +
  "gral grl general dr dra doctor doctora pres presidente int intendente gdor gob gobernador ospo obispo mons monsenor cnel coronel " +
  "tte teniente cap capitan sgto sargento ing ingeniero prof profesor brig brigadier alte almirante don").split(" "));
const palabras = (t) => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()
  .split(" ").filter((w) => w && !SOBRAN.has(w)).map((w) => w.replace(/y/g, "i"));

const NOMBRES = Object.keys(trazado);
const INDICE = NOMBRES.map((nombre) => ({ nombre, w: palabras(nombre) }));
// Nombres de uso que no figuran en el registro.
const APODOS = { canada: ["AV MARCELO T DE ALVEAR", "AV FIGUEROA ALCORTA"] };

export const nombresCalles = () => NOMBRES;

// Calles que pueden ser la escrita: si hay una con exactamente esas palabras vale esa; si no, las que las contienen.
function candidatas(texto) {
  const w = palabras(String(texto).replace(/\bbs\.?\s*as\b\.?/i, "buenos aires"));
  if (!w.length) return [];
  const apodo = APODOS[w.join(" ")];
  if (apodo) return [apodo];
  const contienen = INDICE.filter((c) => w.every((x) => c.w.includes(x)));
  const exactas = contienen.filter((c) => c.w.length === w.length);
  return (exactas.length ? exactas : contienen).slice(0, 12).map((c) => [c.nombre]);
}

const cache = new Map();
function tramos(calle) {
  const clave = calle.join("|");
  if (!cache.has(clave)) {
    cache.set(clave, calle.flatMap((n) => trazado[n] || []).flatMap((f) => {
      const lados = [];
      let y = f[0], x = f[1];
      for (let i = 2; i < f.length; i += 2) {
        const y2 = y + f[i], x2 = x + f[i + 1];
        lados.push([x * M_LNG, y * M_LAT, x2 * M_LNG, y2 * M_LAT]);
        y = y2; x = x2;
      }
      return lados;
    }));
  }
  return cache.get(clave);
}

function pie(px, py, [x1, y1, x2, y2]) {
  const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l)) : 0;
  const x = x1 + t * dx, y = y1 + t * dy;
  return { x, y, d: Math.hypot(px - x, py - y) };
}

// Puntos donde se encuentran dos calles. Si no se tocan (una cambia de nombre antes), el punto más cercano sobre la otra.
function cruces(a, b) {
  const A = tramos(a), B = tramos(b);
  const puntos = [];
  let mejor = null;
  for (const s of A) for (const t of B) {
    const rx = s[2] - s[0], ry = s[3] - s[1], qx = t[2] - t[0], qy = t[3] - t[1];
    const den = rx * qy - ry * qx;
    if (den) {
      const u = ((t[0] - s[0]) * qy - (t[1] - s[1]) * qx) / den, v = ((t[0] - s[0]) * ry - (t[1] - s[1]) * rx) / den;
      if (u >= 0 && u <= 1 && v >= 0 && v <= 1) { puntos.push({ x: s[0] + u * rx, y: s[1] + u * ry }); continue; }
    }
    for (const c of [pie(s[0], s[1], t), pie(s[2], s[3], t), pie(t[0], t[1], s), pie(t[2], t[3], s)])
      if (!mejor || c.d < mejor.d) mejor = c;
  }
  if (!puntos.length) return mejor && mejor.d <= APROXIMAR ? [{ ...mejor, aprox: mejor.d > 40 }] : [];
  // Las avenidas de doble mano cruzan varias veces en la misma esquina: se promedian.
  const grupos = [];
  for (const p of puntos) {
    const g = grupos.find((h) => Math.hypot(h.x / h.n - p.x, h.y / h.n - p.y) < 80);
    if (g) { g.x += p.x; g.y += p.y; g.n++; } else grupos.push({ ...p, n: 1 });
  }
  return grupos.slice(0, 6).map((g) => ({ x: g.x / g.n, y: g.y / g.n }));
}

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

// Las calles se piden de a pares enfrentados, pero si alguien las escribe dando la vuelta a la manzana también vale.
export function esquinasDeCuadrante([a, b, c, d]) {
  const r = cerrarCuadrante([a, b, c, d]);
  if (!r.error || r.falta) return r;
  for (const orden of [[a, c, b, d], [a, d, b, c]]) {
    const otro = cerrarCuadrante(orden);
    if (!otro.error) return { ...otro, calles: orden };
  }
  return r;
}

function cerrarCuadrante([e1, y1, e2, y2]) {
  const textos = [e1, y1, e2, y2];
  const listas = textos.map(candidatas);
  const sinCalle = textos.filter((_, i) => !listas[i].length);
  if (sinCalle.length) return { falta: true, error: `No encontré ${sinCalle.length === 1 ? "la calle" : "las calles"} ${sinCalle.join(", ")} en Córdoba capital.` };

  const guardados = new Map();
  const cruce = (a, b) => {
    const k = `${a}×${b}`;
    if (!guardados.has(k)) guardados.set(k, cruces(a, b));
    return guardados.get(k);
  };
  const pares = [[0, 2], [1, 2], [1, 3], [0, 3]]; // en este orden las esquinas dan la vuelta
  const hay = pares.map(([i, j]) => listas[i].some((a) => listas[j].some((b) => cruce(a, b).length)));
  const faltan = pares.filter((_, k) => !hay[k]).map(([i, j]) => `${textos[i]} y ${textos[j]}`);
  if (faltan.length) return { error: `${faltan.join("; ")} no se cruzan.` };

  // Con nombres que se repiten o calles que se cruzan dos veces, vale la combinación que cierra el cuadrante más chico.
  let mejor = null;
  for (const a of listas[0]) for (const c of listas[2]) for (const p1 of cruce(a, c))
    for (const b of listas[1]) for (const p2 of cruce(b, c))
      for (const d of listas[3]) for (const p3 of cruce(b, d)) for (const p4 of cruce(a, d)) {
        const p = [p1, p2, p3, p4];
        const lados = p.map((q, i) => dist(q, p[(i + 1) % 4]));
        if (Math.min(...lados) < 30) continue; // dos esquinas en el mismo lugar no cierran un área
        const total = lados.reduce((x, y) => x + y, 0) + 1000 * p.filter((q) => q.aprox).length;
        if (!mejor || total < mejor.total) mejor = { total, p };
      }
  if (!mejor) return { error: "Esas cuatro calles no encierran un área." };
  return {
    esquinas: ordenarEsquinas(mejor.p.map((q) => [q.y / M_LAT / 1e5, q.x / M_LNG / 1e5])),
    aproximadas: mejor.p.flatMap((q, k) => (q.aprox ? [`${textos[pares[k][0]]} y ${textos[pares[k][1]]}`] : [])),
  };
}
