"use client";
import { useSeleccion, alternarSeleccion } from "@/lib/seleccion";
import { MAX_UNIDADES } from "@/lib/informe/calculos";

export default function BotonInforme({ id, chico = true }) {
  const ids = useSeleccion();
  const elegida = ids.includes(id);
  const lleno = !elegida && ids.length >= MAX_UNIDADES;
  return (
    <button type="button" className={`btn${chico ? " btn-chico" : ""}${elegida ? " btn-activo" : ""}`} aria-pressed={elegida}
      disabled={lleno} title={lleno ? `El informe admite hasta ${MAX_UNIDADES} unidades` : undefined} onClick={() => alternarSeleccion(id)}>
      {elegida ? "✓ En el informe" : "+ Informe"}
    </button>
  );
}
