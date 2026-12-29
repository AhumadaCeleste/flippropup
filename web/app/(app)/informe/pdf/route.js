import { supabaseServidor } from "@/lib/supabase/server";
import { armarInforme } from "@/lib/informe/armar";
import { limpiarPlan, faltaDolar, idsDe, MAX_UNIDADES } from "@/lib/informe/calculos";

export const runtime = "nodejs";
export const maxDuration = 60;

const error = (mensaje, status) => Response.json({ error: mensaje }, { status });

export async function POST(request) {
  const pedido = await request.json().catch(() => null);
  const ids = idsDe(pedido?.ids);
  if (!ids.length) return error("Elegí al menos una unidad.", 400);
  if (ids.length > MAX_UNIDADES) return error(`El informe admite hasta ${MAX_UNIDADES} unidades.`, 400);
  if (faltaDolar(limpiarPlan(pedido))) return error("Cargá el valor del dólar para usar los montos en pesos.", 400);

  // Las reglas de Supabase solo devuelven avisos a los usuarios habilitados.
  const supabase = await supabaseServidor();
  const { data, error: fallo } = await supabase.from("publicaciones").select("*").in("id", ids);
  if (fallo) return error("No se pudieron leer los avisos. Probá de nuevo.", 502);
  const avisos = ids.map((id) => data.find((p) => p.id === id)).filter(Boolean);
  if (!avisos.length) return error("No encontramos esas unidades.", 404);

  try {
    const pdf = await armarInforme(avisos, pedido);
    return new Response(pdf, { headers: { "Content-Type": "application/pdf", "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("Informe PDF:", e);
    return error("No se pudo armar el PDF. Probá de nuevo.", 500);
  }
}
