"use client";
// Mapa de resultados con Leaflet (se carga solo en el navegador).
import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";

const COLORES = { lavoz: "#38BDF8", mercadolibre: "#FACC15", inmoup: "#C084FC", cordobaprop: "#A3E635", inmobiliarias: "#F472B6", zonaprop: "#F97316" };
const NOMBRES = { lavoz: "La Voz", mercadolibre: "Mercado Libre", inmoup: "InmoUP", cordobaprop: "CórdobaProp", inmobiliarias: "Inmobiliarias", marketplace: "Marketplace", zonaprop: "Zonaprop" };

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const precio = (p, m) => (p == null ? "Consultar" : `${m === "USD" ? "U$S" : "$"} ${Math.round(p).toLocaleString("es-AR")}`);
const colorDe = (p) => (p.destacado ? "#00F5A0" : COLORES[p.portal] || "#00F5A0");

const ficha = (p) => `
  <div style="width:220px;font-family:inherit">
    ${p.foto_principal ? `<img src="${esc(p.foto_principal)}" alt="" loading="lazy" style="width:100%;height:120px;object-fit:cover;border-radius:6px">` : ""}
    <div style="font-weight:800;font-size:17px;margin-top:6px">${esc(precio(p.precio, p.moneda))}</div>
    <div style="font-size:13px;margin:2px 0 6px">${esc(p.titulo)}</div>
    <div style="font-size:12px;opacity:.75">${esc(NOMBRES[p.portal] || p.portal)}${p.dormitorios ? " · " + esc(p.dormitorios) : ""}${p.superficie_total ? " · " + Math.round(p.superficie_total) + " m²" : ""}</div>
    <a href="/aviso/${p.id}" style="display:inline-block;margin-top:8px;font-weight:700">Ver ficha →</a>
  </div>`;

const listaFichas = (lista) => `
  <div style="font-weight:800;margin-bottom:8px">${lista.length} avisos en este punto</div>
  ${lista.map(ficha).join('<hr style="border:0;border-top:1px solid #475569;margin:12px 0">')}`;

// Límites sin los pocos avisos mal ubicados por el portal, que alejarían el mapa a otra provincia.
function limites(lista) {
  const rango = (k) => {
    const v = lista.map((p) => Number(p[k])).sort((a, b) => a - b);
    const corte = v.length >= 20 ? Math.floor(v.length * 0.02) : 0;
    return [v[corte], v[v.length - 1 - corte]];
  };
  const [sur, norte] = rango("lat"), [oeste, este] = rango("lng");
  return [[sur, oeste], [norte, este]];
}

export default function MapaResultados({ puntos, alto = 560, centro = null, area = null }) {
  const caja = useRef(null);
  useEffect(() => {
    let mapa;
    let cancelado = false;
    import("leaflet").then(({ default: L }) => {
      if (cancelado || !caja.current) return;
      // preferCanvas: dibuja miles de puntos sin trabar el navegador.
      mapa = L.map(caja.current, { scrollWheelZoom: true, preferCanvas: true }).setView(centro || [-31.4167, -64.1833], 13);
      // Teselas de OpenStreetMap (sin clave). Se oscurecen con CSS (.mapa-oscuro) para el estilo de la marca.
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(mapa);
      if (area) L.polygon(area, { color: "#00F5A0", weight: 3, fillOpacity: 0.08, interactive: false }).addTo(mapa);

      // Varios avisos en el mismo punto (un edificio, o el centro del barrio) se tapaban entre sí: van juntos con su cantidad.
      const lugares = new Map();
      puntos.forEach((p) => {
        const clave = p.id && !p.destacado ? `${Number(p.lat).toFixed(5)},${Number(p.lng).toFixed(5)}` : lugares.size + "·suelto";
        lugares.has(clave) ? lugares.get(clave).push(p) : lugares.set(clave, [p]);
      });
      lugares.forEach((lista) => {
        const p = lista[0];
        const donde = [Number(p.lat), Number(p.lng)];
        if (lista.length > 1) {
          L.marker(donde, { icon: L.divIcon({ className: "punto-varios", html: String(lista.length), iconSize: [26, 26] }), title: `${lista.length} avisos en este punto` })
            .bindPopup(() => listaFichas(lista), { maxHeight: 340, minWidth: 220 }).addTo(mapa);
          return;
        }
        const m = L.circleMarker(donde, {
          radius: p.destacado ? 11 : lugares.size > 400 ? 6 : 8, color: "#0F172A", weight: 2, fillColor: colorDe(p), fillOpacity: 0.95,
        }).addTo(mapa);
        if (p.id) m.bindPopup(() => ficha(p)).bindTooltip(esc(precio(p.precio, p.moneda)), { direction: "top", offset: [0, -8] });
        else if (p.etiqueta) m.bindPopup(`<strong>${esc(p.etiqueta)}</strong>`);
      });
      if (area) mapa.fitBounds(L.latLngBounds(area).pad(0.1));
      else if (puntos.length > 1 && !centro) mapa.fitBounds(L.latLngBounds(limites(puntos)).pad(0.1));
    });
    return () => { cancelado = true; if (mapa) mapa.remove(); };
  }, [puntos, centro, area]);

  return (
    <div>
      <div ref={caja} className="mapa-oscuro" style={{ height: alto, borderRadius: 12, border: "1px solid var(--line)", overflow: "hidden", isolation: "isolate" }} />
      <div className="opciones" style={{ marginTop: 8, fontSize: 13 }}>
        {Object.entries(NOMBRES).map(([k, n]) => (
          <span key={k} className="muted" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 10, height: 10, borderRadius: 99, background: COLORES[k] || "#00F5A0", display: "inline-block" }} /> {n}
          </span>
        ))}
      </div>
    </div>
  );
}
