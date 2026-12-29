"use client";
// Unidades elegidas para el informe. Se guardan en este navegador, así se pueden
// juntar avisos de varias búsquedas y de seguimientos antes de armarlo.
import { useSyncExternalStore } from "react";
import { MAX_UNIDADES, idsDe } from "@/lib/informe/calculos";

const CLAVE = "informe-unidades";
const EVENTO = "informe-unidades";
const NADA = [];

let texto = null;
let ids = NADA;
function leer() {
  let actual = "";
  try { actual = localStorage.getItem(CLAVE) || ""; } catch {}
  if (actual !== texto) { texto = actual; ids = idsDe(actual); }
  return ids;
}
export function guardarSeleccion(lista) {
  try { localStorage.setItem(CLAVE, idsDe(lista).slice(0, MAX_UNIDADES).join(",")); } catch {}
  window.dispatchEvent(new Event(EVENTO));
}
export function alternarSeleccion(id) {
  const l = leer();
  guardarSeleccion(l.includes(id) ? l.filter((x) => x !== id) : [...l, id]);
}
function suscribir(avisar) {
  window.addEventListener(EVENTO, avisar);
  window.addEventListener("storage", avisar);
  return () => { window.removeEventListener(EVENTO, avisar); window.removeEventListener("storage", avisar); };
}
export const useSeleccion = () => useSyncExternalStore(suscribir, leer, () => NADA);
