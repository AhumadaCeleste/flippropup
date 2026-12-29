"use client";
// Cuadrante de calles: se escriben las cuatro calles que lo encierran o se marcan las esquinas en el mapa.
import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import { listarCalles } from "@/app/acciones";
import { areaATexto, ordenarEsquinas, resumenCalles, MAX_ESQUINAS } from "@/lib/area";

const CENTRO = [-31.4167, -64.1833];

export default function CuadranteCalles({ puntos, setPuntos, calles, setCalles, estado, ocupado, ubicar }) {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef(null);
  const mapa = useRef(null);
  const capa = useRef(null);
  const cambiar = useRef(setPuntos); // siempre la última versión, sin volver a crear el mapa en cada tecla
  cambiar.current = setPuntos;
  const aMano = useRef(false); // el último cambio fue sobre el mapa: no mover la vista
  const [listo, setListo] = useState(false);
  const [nombres, setNombres] = useState([]);

  useEffect(() => {
    if (abierto && !nombres.length) listarCalles().then(setNombres).catch(() => {});
  }, [abierto, nombres.length]);

  useEffect(() => {
    if (!abierto) return;
    let cancelado = false;
    import("leaflet").then(({ default: L }) => {
      if (cancelado || !caja.current) return;
      const m = L.map(caja.current).setView(CENTRO, 14);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(m);
      m.on("click", (e) => {
        aMano.current = true;
        cambiar.current((p) => (p.length >= MAX_ESQUINAS ? p : ordenarEsquinas([...p, [e.latlng.lat, e.latlng.lng]])));
      });
      capa.current = L.layerGroup().addTo(m);
      mapa.current = { L, m };
      setListo(true);
    });
    return () => {
      cancelado = true;
      mapa.current?.m.remove();
      mapa.current = null;
      setListo(false);
    };
  }, [abierto]);

  useEffect(() => {
    if (!listo || !mapa.current) return;
    const { L, m } = mapa.current;
    capa.current.clearLayers();
    if (puntos.length > 1) L.polygon(puntos, { color: "#00F5A0", weight: 3, fillOpacity: 0.12, interactive: false }).addTo(capa.current);
    puntos.forEach((p, i) => {
      L.marker(p, { draggable: true, title: "Arrastrá para corregir la esquina", icon: L.divIcon({ className: "esquina", iconSize: [18, 18] }) })
        .on("dragend", (e) => {
          const { lat, lng } = e.target.getLatLng();
          aMano.current = true;
          cambiar.current((l) => ordenarEsquinas(l.map((x, k) => (k === i ? [lat, lng] : x))));
        })
        .addTo(capa.current);
    });
    // Si se ubicó por calles o venía en la búsqueda, el mapa va hasta ahí.
    if (puntos.length > 2 && !aMano.current) m.fitBounds(L.latLngBounds(puntos).pad(0.3));
    aMano.current = false;
  }, [puntos, listo]);

  const conCalles = calles.every((c) => c.trim());
  const hayArea = puntos.length >= 3;
  const campo = (i, etiqueta, ejemplo) => (
    <label className="campo">
      <span>{etiqueta}</span>
      <input type="text" value={calles[i]} placeholder={ejemplo} autoComplete="off" list={calles[i].trim().length > 2 ? "calles-cordoba" : undefined}
        onChange={(e) => setCalles(calles.map((c, k) => (k === i ? e.target.value : c)))} />
    </label>
  );

  return (
    <div className="campo">
      <span>Cuadrante de calles</span>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <button type="button" className={`btn btn-chico${hayArea ? " btn-activo" : ""}`} aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>
          {abierto ? "Cerrar el mapa" : hayArea ? "Cambiar cuadrante" : "Elegir cuadrante"}
        </button>
        {hayArea && (
          <button type="button" className="chip chip-acento" onClick={() => { setPuntos([]); setCalles(["", "", "", ""]); }} aria-label="Quitar el cuadrante">
            {conCalles ? resumenCalles(calles) : "Marcado en el mapa"} ×
          </button>
        )}
      </div>
      {abierto && (
        <div style={{ display: "grid", gap: 12, marginTop: 6 }}>
          <datalist id="calles-cordoba">{nombres.map((n) => <option key={n} value={n} />)}</datalist>
          <div className="fila">
            {campo(0, "Entre la calle", "Ej.: Av. Colón")}
            {campo(1, "y la calle", "Ej.: Bv. San Juan")}
            {campo(2, "y entre la calle", "Ej.: Av. Vélez Sarsfield")}
            {campo(3, "y la calle", "Ej.: Mariano Moreno")}
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <button type="button" className="btn btn-chico" disabled={!conCalles || ocupado} onClick={() => ubicar()}>
              {ocupado ? "Ubicando…" : "Ubicar en el mapa"}
            </button>
            <button type="button" className="btn btn-chico" disabled={!puntos.length} onClick={() => setPuntos((p) => p.slice(0, -1))}>Deshacer punto</button>
            <button type="button" className="btn btn-chico btn-texto" disabled={!puntos.length} onClick={() => setPuntos([])}>Borrar todo</button>
          </div>
          <small className="muted">
            Las calles son las de Córdoba capital. También podés tocar las esquinas en el mapa (de 3 a {MAX_ESQUINAS} puntos) y arrastrarlas para corregirlas. Después tocá Buscar.
          </small>
          <div ref={caja} className="mapa-oscuro" style={{ height: 380, borderRadius: 12, border: "1px solid var(--line)", overflow: "hidden", isolation: "isolate" }} />
        </div>
      )}
      {estado && <small role="status">{estado}</small>}
      {hayArea && <input type="hidden" name="area" value={areaATexto(puntos)} />}
      {hayArea && conCalles && <input type="hidden" name="calles" value={calles.map((c) => c.replace(/\|/g, " ").trim()).join("|")} />}
    </div>
  );
}
