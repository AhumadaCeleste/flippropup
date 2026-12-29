// Fotos y mapa del informe. Se bajan en el servidor, se achican y se pasan a JPG
// (el PDF no acepta WebP, que es lo que usan varios portales). Si una falla, el informe sale igual.
import sharp from "sharp";

async function bajar(url, cabeceras = {}, limite = 8000) {
  const r = await fetch(url, { signal: AbortSignal.timeout(limite), headers: { Accept: "image/*", ...cabeceras } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

async function foto(url) {
  try {
    if (new URL(url).protocol !== "https:") return null;
    const original = await bajar(url, { "User-Agent": "Mozilla/5.0" });
    const data = await sharp(original).rotate().resize(760, 440, { fit: "cover" }).flatten({ background: "#0F172A" }).jpeg({ quality: 70 }).toBuffer();
    return { data, format: "jpg" };
  } catch {
    return null;
  }
}

// Hasta dos fotos que se puedan leer por unidad; prueba con las siguientes si alguna falla.
export async function fotosDe(p) {
  const urls = [...new Set([p.foto_principal, ...(Array.isArray(p.fotos) ? p.fotos : [])].filter((u) => typeof u === "string"))].slice(0, 4);
  const listas = (await Promise.all(urls.slice(0, 2).map(foto))).filter(Boolean);
  for (const u of urls.slice(2)) {
    if (listas.length >= 2) break;
    const f = await foto(u);
    if (f) listas.push(f);
  }
  return listas;
}

// Corre la tarea de a pocos a la vez, para no pedirle todo junto a los portales.
export async function deAPocos(lista, cuantos, tarea) {
  const salida = new Array(lista.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(cuantos, lista.length) }, async () => {
    while (i < lista.length) { const n = i++; salida[n] = await tarea(lista[n], n); }
  }));
  return salida;
}

const TESELA = 256;
const mundo = (lat, lng, z) => {
  const s = Math.sin((lat * Math.PI) / 180);
  const lado = TESELA * 2 ** z;
  return [((lng + 180) / 360) * lado, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * lado];
};

export const tieneUbicacion = (p) =>
  p.lat !== null && p.lng !== null && Math.abs(Number(p.lat)) > 0.01 && Math.abs(Number(p.lat)) < 85 && Math.abs(Number(p.lng)) > 0.01;

// Mapa de OpenStreetMap con todas las unidades. Devuelve la imagen y dónde cae cada punto (en píxeles).
export async function mapaDe(puntos, ancho = 1040, alto = 760) {
  if (!puntos.length) return null;
  const margen = 90;
  let z = 16;
  let xy;
  for (; z > 3; z--) {
    xy = puntos.map((p) => mundo(Number(p.lat), Number(p.lng), z));
    const xs = xy.map((c) => c[0]);
    const ys = xy.map((c) => c[1]);
    if (Math.max(...xs) - Math.min(...xs) <= ancho - margen * 2 && Math.max(...ys) - Math.min(...ys) <= alto - margen * 2) break;
  }
  const centro = [0, 1].map((k) => (Math.min(...xy.map((c) => c[k])) + Math.max(...xy.map((c) => c[k]))) / 2);
  const x0 = Math.round(centro[0] - ancho / 2);
  const y0 = Math.round(centro[1] - alto / 2);

  const pedidos = [];
  for (let tx = Math.floor(x0 / TESELA); tx * TESELA < x0 + ancho; tx++)
    for (let ty = Math.floor(y0 / TESELA); ty * TESELA < y0 + alto; ty++) pedidos.push([tx, ty]);
  const teselas = (await deAPocos(pedidos, 6, async ([tx, ty]) => {
    try {
      const png = await bajar(`https://tile.openstreetmap.org/${z}/${tx}/${ty}.png`, { "User-Agent": "InformeInmobiliario/1.0" });
      return { input: png, left: tx * TESELA - x0, top: ty * TESELA - y0 };
    } catch {
      return null;
    }
  })).filter(Boolean);
  // Con huecos el mapa confunde más de lo que ayuda: se deja solo la lista.
  if (teselas.length < pedidos.length) return null;

  // Se arma sobre un lienzo con margen (las teselas del borde sobresalen) y después se recorta.
  const lienzo = await sharp({ create: { width: ancho + TESELA * 2, height: alto + TESELA * 2, channels: 3, background: "#E8EAF0" } })
    .composite(teselas.map((t) => ({ ...t, left: t.left + TESELA, top: t.top + TESELA })))
    .png().toBuffer();
  const data = await sharp(lienzo).extract({ left: TESELA, top: TESELA, width: ancho, height: alto })
    .modulate({ saturation: 0.6 }).jpeg({ quality: 78 }).toBuffer();
  return { data, format: "jpg", ancho, alto, puntos: separar(xy.map(([x, y]) => [x - x0, y - y0]), ancho, alto) };
}

// Cada unidad tiene su punto exacto y un globo con el número; los globos se corren para no taparse.
function separar(puntos, ancho, alto) {
  const R = 25;
  const g = puntos.map(([x, y], i) => ({ x, y, gx: x + Math.sin(i * 2.4) * 6, gy: y - 38 + Math.cos(i * 2.4) * 6 }));
  for (let vuelta = 0; vuelta < 300; vuelta++) {
    let movio = false;
    for (let i = 0; i < g.length; i++)
      for (let j = i + 1; j < g.length; j++) {
        const dx = g[j].gx - g[i].gx || 0.5;
        const dy = g[j].gy - g[i].gy;
        const d = Math.hypot(dx, dy);
        if (d < R * 2) {
          const f = (R * 2 - d) / 2 / d;
          g[i].gx -= dx * f; g[i].gy -= dy * f; g[j].gx += dx * f; g[j].gy += dy * f;
          movio = true;
        }
      }
    g.forEach((p) => {
      p.gx = Math.min(ancho - R, Math.max(R, p.gx));
      p.gy = Math.min(alto - R, Math.max(R, p.gy));
    });
    if (!movio) break;
  }
  return g;
}
