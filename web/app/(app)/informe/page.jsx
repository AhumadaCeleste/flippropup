import Link from "next/link";
import { supabaseServidor } from "@/lib/supabase/server";
import { idsDe, MAX_UNIDADES } from "@/lib/informe/calculos";
import ArmarInforme from "@/components/ArmarInforme";

export const metadata = { title: "Informe · Flip PropUp" };

export default async function PaginaInforme({ searchParams }) {
  const ids = idsDe((await searchParams).ids).slice(0, MAX_UNIDADES);
  let unidades = [];
  if (ids.length) {
    const supabase = await supabaseServidor();
    const { data, error } = await supabase.from("publicaciones")
      .select("id,titulo,precio,moneda,barrio,ciudad,dormitorios,superficie_total,foto_principal,apto_credito,puntaje,estado").in("id", ids);
    if (error) throw new Error(error.message);
    unidades = ids.map((id) => data.find((p) => p.id === id)).filter(Boolean);
  }
  return (
    <>
      <div className="encabezado">
        <div>
          <h1>Armar informe</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>Ordená las unidades por prioridad, sumá las formas de pago si las tenés y descargá el PDF.</p>
        </div>
        <Link href="/buscar" className="btn">Sumar más unidades</Link>
      </div>
      {unidades.length ? <ArmarInforme iniciales={unidades} /> : (
        <div className="panel vacio">
          <h2>Todavía no elegiste unidades</h2>
          <p>En <Link href="/buscar">Buscar</Link> o en <Link href="/seguimientos">Mis seguimientos</Link>, tocá “+ Informe” en las que quieras incluir.</p>
        </div>
      )}
    </>
  );
}
