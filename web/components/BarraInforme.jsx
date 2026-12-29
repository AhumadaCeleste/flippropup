"use client";
// Barra que aparece abajo cuando hay unidades elegidas para el informe.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSeleccion, guardarSeleccion } from "@/lib/seleccion";

export default function BarraInforme() {
  const ids = useSeleccion();
  const ruta = usePathname();
  if (!ids.length || ruta.startsWith("/informe")) return null;
  return (
    <div className="barra-informe" role="region" aria-label="Unidades para el informe">
      <strong>{ids.length} {ids.length === 1 ? "unidad elegida" : "unidades elegidas"}</strong>
      <Link className="btn btn-chico btn-principal" href={`/informe?ids=${ids.join(",")}`}>Armar informe</Link>
      <button type="button" className="btn btn-chico btn-texto" onClick={() => guardarSeleccion([])}>Vaciar</button>
    </div>
  );
}
