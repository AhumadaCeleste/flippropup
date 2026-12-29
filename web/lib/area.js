// Cuadrante de calles: un polígono de esquinas [lat, lng]. En la URL viaja como "lat,lng;lat,lng;…"
// y en las búsquedas guardadas como lista (el robot la lee igual, ver scraper/run.py).
export const MAX_ESQUINAS = 12;

export function areaDesdeTexto(texto) {
  const puntos = String(texto || "").split(";").map((x) => x.split(",").map(Number))
    .filter((p) => p.length === 2 && p.every(Number.isFinite) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180);
  return puntos.length >= 3 && puntos.length <= MAX_ESQUINAS ? puntos : null;
}

export const areaATexto = (area) => (area || []).map(([lat, lng]) => `${lat.toFixed(5)},${lng.toFixed(5)}`).join(";");

export function cajaDeArea(area) {
  const lats = area.map((p) => p[0]), lngs = area.map((p) => p[1]);
  return { sur: Math.min(...lats), norte: Math.max(...lats), oeste: Math.min(...lngs), este: Math.max(...lngs) };
}

export function puntoEnArea(lat, lng, area) {
  let dentro = false;
  for (let i = 0, j = area.length - 1; i < area.length; j = i++) {
    const [yi, xi] = area[i], [yj, xj] = area[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}

// Si se marcan 4 esquinas salteadas los lados se cruzan (queda un moño): se reordenan para cerrar el cuadrante.
export function ordenarEsquinas(p) {
  if (p.length !== 4) return p;
  const lado = (a, b, c) => Math.sign((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]));
  const cruza = (a, b, c, d) => lado(a, b, c) !== lado(a, b, d) && lado(c, d, a) !== lado(c, d, b);
  const ordenes = [[0, 1, 2, 3], [0, 2, 1, 3], [0, 1, 3, 2]].map((o) => o.map((i) => p[i]));
  return ordenes.find(([a, b, c, d]) => !cruza(a, b, c, d) && !cruza(b, c, d, a)) || p;
}

// Las cuatro calles: [entre, y, entre, y].
export const resumenCalles = (c) => `entre ${c[0]} y ${c[1]}, y entre ${c[2]} y ${c[3]}`;
