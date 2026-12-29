// Junta los avisos con lo que se cargó en la pantalla y devuelve el PDF.
import { renderToBuffer } from "@react-pdf/renderer";
import { Informe } from "./documento";
import { limpiarPlan, evaluar, aDolares, creditoDe } from "./calculos";
import { describir } from "./textos";
import { fotosDe, mapaDe, tieneUbicacion, deAPocos } from "./imagenes";

const ZONA = "America/Argentina/Cordoba";
const corta = (f) => new Date(f).toLocaleDateString("es-AR", { timeZone: ZONA, day: "2-digit", month: "2-digit", year: "numeric" });
// La tipografía del PDF no trae emojis ni símbolos raros, que son comunes en los títulos de los avisos.
const imprimible = (t) => String(t ?? "").replace(/[^\u0020-\u007E\u00A0-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2026\n]/g, "").replace(/ {2,}/g, " ").trim();

// Los títulos de los avisos son largos: en tablas y listas van cortados en una palabra entera.
const recortar = (t, n) => (t.length <= n ? t : `${t.slice(0, n).replace(/[\s,.;:-]+\S*$/, "")}…`);

export async function armarInforme(avisos, pedido) {
  const plan = limpiarPlan(pedido);
  plan.formas = plan.formas.map((f) => ({ ...f, detalle: imprimible(f.detalle) }));
  const fotos = await deAPocos(avisos, 6, fotosDe);
  const unidades = avisos.map((crudo, i) => {
    const p = { ...crudo };
    for (const k of ["titulo", "barrio", "ciudad", "vendedor_nombre", "dormitorios", "banos"]) if (p[k] != null) p[k] = imprimible(p[k]);
    const extra = pedido?.unidades?.[p.id] || {};
    const credito = creditoDe(p, extra.credito);
    const nombre = imprimible(String(extra.nombre ?? "").slice(0, 80)) || p.titulo || `Aviso ${p.id}`;
    const precioUsd = aDolares(p.precio, p.moneda, plan.dolar);
    return {
      p, credito, precioUsd,
      confirmado: ["Sí", "No"].includes(extra.credito),
      nombre,
      corto: recortar(nombre, 48),
      nota: imprimible(String(extra.nota ?? "").slice(0, 600)),
      fotos: fotos[i],
      ubicada: tieneUbicacion(p),
      pago: evaluar(precioUsd, credito, plan),
      d: describir(p, credito),
    };
  });
  const ahora = new Date();
  const lecturas = avisos.map((p) => p.ultima_vez).filter(Boolean).sort();
  const titulo = imprimible(String(pedido?.titulo ?? "").slice(0, 90)) || "Informe de propiedades";
  const inf = {
    unidades, plan, titulo,
    cliente: imprimible(String(pedido?.cliente ?? "").slice(0, 60)),
    fecha: { corta: corta(ahora), larga: ahora.toLocaleDateString("es-AR", { timeZone: ZONA, day: "numeric", month: "long", year: "numeric" }) },
    lectura: lecturas.length ? [corta(lecturas[0]), corta(lecturas.at(-1))] : null,
    mapa: await mapaDe(unidades.filter((u) => u.ubicada).map((u) => u.p)).catch(() => null),
  };
  inf.pie = `Flip PropUp · ${titulo} · ${inf.fecha.corta}`;
  return renderToBuffer(<Informe inf={inf} />);
}
