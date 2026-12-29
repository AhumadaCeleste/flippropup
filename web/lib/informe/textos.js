// Lo que el informe dice de cada unidad. Sale solo de los datos guardados del aviso:
// si un dato no está, se pregunta; nunca se supone.
import { origenAviso } from "@/lib/filtros";
import { diasDesde } from "@/lib/formato";

export const usd = (v) => `USD\u00A0${Math.round(Number(v)).toLocaleString("es-AR")}`;
export const pesos = (v) => `$\u00A0${Math.round(Number(v)).toLocaleString("es-AR")}`;
export const importe = (v, moneda) => (v === null || v === undefined ? "Consultar" : moneda === "ARS" ? pesos(v) : usd(v));
const pct = (v) => `${Math.abs(v).toLocaleString("es-AR", { maximumFractionDigits: 0 })} %`;

export const porciento = (v) => `${v > 0 && v < 0.1 ? "menos de 0,1" : v.toLocaleString("es-AR", { maximumFractionDigits: 1 })}\u00A0%`;

const M2_VALIDO = (v) => Number(v) >= 100 && Number(v) <= 10000;

// Misma prioridad que la tarjeta: m² de Zonaprop; en terrenos IDECOR; si no, avisos parecidos.
export function referencia(p) {
  if (p.moneda !== "USD" || !M2_VALIDO(p.precio_m2)) return null;
  const donde = { barrio: p.barrio ? `en ${p.barrio}` : "en el barrio", zona: "en la zona", ciudad: "en la ciudad", tipo: "en avisos del mismo tipo" };
  const armar = (nombre, valor, lugar) => ({ nombre, valor: Number(valor), lugar, desvio: (Number(p.precio_m2) / Number(valor) - 1) * 100 });
  if (p.zp_m2) return armar("Zonaprop", p.zp_m2, donde[p.zp_nivel] || "");
  if (p.tipo === "terreno" && p.idecor_m2) return armar("IDECOR", p.idecor_m2, "");
  if (p.ref_m2) return armar("avisos parecidos", p.ref_m2, donde[p.ref_nivel] || "");
  return null;
}

export function describir(p, credito) {
  const ref = referencia(p);
  const dias = diasDesde(p.publicado_desde || p.fecha_publicacion || p.primera_vez);
  const anunciante = p.vendedor_tipo === "Particular" ? "Dueño directo" : p.vendedor_nombre;
  const terreno = p.tipo === "terreno";
  const favor = [];
  const contra = [];
  const preguntas = [];
  const debajo = ref ? -ref.desvio : 0;

  if (credito === "Sí") favor.push("Apto crédito");
  if (debajo >= 5) favor.push(`${pct(debajo)} por debajo del m² de ${ref.nombre}${ref.lugar ? " " + ref.lugar : ""}`);
  if (p.bajas_n > 0) favor.push(`Ya bajó de precio ${p.bajas_n === 1 ? "una vez" : `${p.bajas_n} veces`}${p.baja_total_pct >= 0.005 ? `: ${pct(p.baja_total_pct * 100)} menos que su máximo` : ""}`);
  if (dias >= 90) favor.push(`Lleva ${dias} días publicado: se puede intentar una oferta`);
  if (p.vendedor_tipo === "Particular") favor.push("Dueño directo: se negocia sin intermediarios");
  if (p.estado_obra === "listo") favor.push("El aviso lo describe reciclado, a estrenar o en muy buen estado");

  if (p.estado === "dado_de_baja") contra.push("El aviso ya no está publicado: confirmar si sigue en venta");
  if (credito === "No") contra.push("No es apto crédito");
  if (debajo <= -5) contra.push(`${pct(debajo)} por encima del m² de ${ref.nombre}${ref.lugar ? " " + ref.lugar : ""}`);
  if (p.estado_obra === "a reciclar") contra.push("A reciclar: hay que sumar el costo de la obra");
  if (debajo >= 35) contra.push("Precio muy bajo para la zona: revisar superficie, papeles y estado");
  if (!p.superficie_total) contra.push("No informa la superficie");
  if (p.moneda === "ARS") contra.push("Publicado en pesos: confirmar si aceptan dólares y a qué cambio");
  if (p.precio === null || p.precio === undefined) contra.push("No publica el precio");

  if (credito === "Preguntar") preguntas.push("¿Es apto crédito?");
  if (p.apto_escritura !== "Sí") preguntas.push(terreno ? "¿Tiene escritura o se vende por boleto?" : "¿Tiene escritura y planos al día?");
  if (p.tipo === "departamento") preguntas.push("¿Cuánto se paga de expensas y hay deudas?");
  if (terreno) preguntas.push("¿Qué servicios llegan al lote y qué se puede construir?");
  else preguntas.push(p.estado_obra === "a reciclar" ? "¿Hay problemas de estructura, techo o cañerías?" : "¿Está ocupado y cuándo lo entregan?");
  if (p.grupo_n > 1) preguntas.push(`Se publica ${p.grupo_n} veces: ¿quién tiene trato directo con el dueño?`);
  if (dias >= 90) preguntas.push("¿Por qué no se vendió todavía? ¿Aceptan una oferta?");

  return { ref, dias, anunciante, origen: origenAviso(p), favor, contra, preguntas: preguntas.slice(0, 5) };
}

export const lugarDe = (p) => [p.barrio, p.ciudad].filter(Boolean).join(", ");
export const metros = (p) => (p.superficie_total ? `${Math.round(p.superficie_total).toLocaleString("es-AR")} m²` : null);
