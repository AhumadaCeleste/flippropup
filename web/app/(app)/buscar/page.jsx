import { supabaseServidor } from "@/lib/supabase/server";
import { filtrosDesdeParams, resumenFiltros, nombrePortal } from "@/lib/filtros";
import { MAXIMO_MAPA, buscarPublicaciones, ubicacionesLaVoz, idsSeguidos, barriosOficiales } from "@/lib/consultas";
import FormularioBusqueda from "@/components/FormularioBusqueda";
import Tarjeta from "@/components/Tarjeta";
import MapaResultados from "@/components/MapaResultados";

export const metadata = { title: "Buscar · Flip PropUp" };

export default async function Buscar({ searchParams }) {
  const sp = await searchParams;
  const filtros = filtrosDesdeParams(sp);
  const supabase = await supabaseServidor();
  const [ubicaciones, oficiales] = await Promise.all([ubicacionesLaVoz(supabase), barriosOficiales(supabase)]);
  const enMapa = sp.vista === "mapa";
  const [{ lista: resultados, totales, total, incompleto }, seguidos] = await Promise.all([
    enMapa
      ? buscarPublicaciones(supabase, filtros, ubicaciones, MAXIMO_MAPA, { conCoordenadas: true })
      : buscarPublicaciones(supabase, filtros, ubicaciones),
    idsSeguidos(supabase),
  ]);

  const params = new URLSearchParams();
  Object.entries(sp).forEach(([k, v]) => (Array.isArray(v) ? v : [v]).forEach((x) => k !== "vista" && x != null && params.append(k, x)));
  const enlaceVista = (v) => `/buscar?${new URLSearchParams([...params, ...(v === "mapa" ? [["vista", "mapa"]] : [])])}`;
  const puntos = enMapa
    ? resultados.map(({ id, lat, lng, portal, precio, moneda, titulo, foto_principal, dormitorios, superficie_total }) =>
        ({ id, lat, lng, portal, precio, moneda, titulo, foto_principal, dormitorios, superficie_total }))
    : [];

  return (
    <>
      <div className="encabezado">
        <div>
          <h1>Buscar</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>Los resultados salen de lo que el robot guardó esta mañana.</p>
        </div>
      </div>
      <FormularioBusqueda ubicaciones={ubicaciones} filtros={filtros} oficiales={oficiales} enMapa={enMapa} />
      <div className="encabezado">
        <div>
          <h2 style={{ margin: 0 }}>{total.toLocaleString("es-AR")} resultados{enMapa || filtros.area ? " con ubicación" : ""}</h2>
          <span className="muted" style={{ fontSize: 14 }}>
            {Object.entries(totales).map(([p, n]) => `${nombrePortal(p)}: ${n.toLocaleString("es-AR")}`).join(" · ")}
            {incompleto
              ? ` · se muestran ${resultados.length.toLocaleString("es-AR")}; afiná los filtros para ver otros`
              : total > resultados.length ? ` · ${resultados.length.toLocaleString("es-AR")} propiedades juntando las repetidas` : ""}
          </span>
        </div>
        <div style={{ display: "grid", gap: 6, justifyItems: "end" }}>
          <nav className="pestanas" aria-label="Vista de resultados">
            <a href={enlaceVista("lista")} aria-current={!enMapa ? "page" : undefined}>Lista</a>
            <a href={enlaceVista("mapa")} aria-current={enMapa ? "page" : undefined}>Mapa</a>
          </nav>
          <span className="muted" style={{ fontSize: 14, textAlign: "right" }}>{resumenFiltros(filtros, ubicaciones, oficiales)}</span>
        </div>
      </div>
      {filtros.area && !enMapa && (
        <p className="muted" style={{ margin: 0, fontSize: 14 }}>
          El cuadrante solo puede incluir avisos con ubicación en el portal; los que no la tienen quedan afuera.
        </p>
      )}
      {enMapa ? (
        resultados.length ? (
          <section style={{ display: "grid", gap: 8 }}>
            <p className="muted" style={{ margin: 0, fontSize: 14 }}>
              Tocá un punto para ver la foto, el precio y la ficha. Un número indica varios avisos en el mismo lugar.
              Los avisos sin ubicación en el portal no aparecen acá, pero sí en la Lista.
            </p>
            <MapaResultados puntos={puntos} area={filtros.area} />
            <div className="grilla" style={{ marginTop: 16 }}>
              {resultados.slice(0, 60).map((p) => <Tarjeta key={p.id} p={p} seguido={seguidos.has(p.id)} />)}
            </div>
          </section>
        ) : (
          <div className="panel vacio"><h2>Ninguno de estos avisos tiene ubicación todavía</h2><p>El robot las va completando cada mañana.</p></div>
        )
      ) : resultados.length ? (
        <div className="grilla">
          {resultados.map((p) => <Tarjeta key={p.id} p={p} seguido={seguidos.has(p.id)} />)}
        </div>
      ) : (
        <div className="panel vacio">
          <h2>Todavía no hay avisos con estos filtros</h2>
          <p>Probá con menos filtros, o guardá la búsqueda: el robot la corre enseguida y después todas las mañanas.</p>
        </div>
      )}
    </>
  );
}
