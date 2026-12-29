"use client";
import { useEffect, useState } from "react";
import { precio } from "@/lib/formato";
import { guardarSeleccion } from "@/lib/seleccion";
import { TIPOS_PAGO, limpiarPlan, evaluar, compraMaxima, aDolares, creditoDe, faltaDolar } from "@/lib/informe/calculos";

const usd = (v) => `U$S ${Math.round(v).toLocaleString("es-AR")}`;
const BORRADOR = "informe-borrador"; // dura lo que la pestaña: son datos de un cliente
const VACIO = { titulo: "Informe de propiedades", cliente: "", dolar: "", gastosPct: 9, formas: [], unidades: {} };

const nuevaForma = (tipo) => ({
  id: `${Date.now()}-${Math.random()}`, tipo, detalle: "", moneda: "USD", monto: "",
  gastosPct: TIPOS_PAGO.find((t) => t.valor === tipo).gastos ?? 0,
  ...(tipo === "credito" && { prestaPct: 75, plazo: 20, tasa: "" }),
});

const pct = (v) => `${v.toLocaleString("es-AR", { maximumFractionDigits: 1 })}\u00A0%`;
const etiquetaMonto = (tipo) =>
  ({ credito: "Monto máximo", venta_inmueble: "Precio de venta estimado", venta_vehiculo: "Precio de venta estimado", permuta: "Valor al que se entrega" })[tipo] || "Monto";

function Resultado({ e }) {
  if (!e) return null;
  if (e.estado === "sin_precio") return <span className="muted">Sin precio en dólares para calcular</span>;
  if (e.estado === "falta") return <span className="suba">Falta poner {pct(e.faltaPct)} del inmueble ({usd(e.falta)}, con gastos)</span>;
  if (e.estado === "condicion") return <span className="informe-condicion">Entra si se confirma {e.condiciones.join(" y ")}</span>;
  return <span className="baja">Entra{e.diferencia >= 1 ? `, sobran ${usd(e.diferencia)}` : " justo"}</span>;
}

export default function ArmarInforme({ iniciales }) {
  const [lista, setLista] = useState(iniciales);
  const [d, setD] = useState(VACIO);
  const [listo, setListo] = useState(false);
  const [estado, setEstado] = useState({ armando: false, error: "", ok: false });

  useEffect(() => {
    try { setD({ ...VACIO, ...JSON.parse(sessionStorage.getItem(BORRADOR) || "{}") }); } catch {}
    setListo(true);
  }, []);
  useEffect(() => {
    if (listo) try { sessionStorage.setItem(BORRADOR, JSON.stringify(d)); } catch {}
  }, [d, listo]);

  const cambiarLista = (l) => {
    setLista(l);
    guardarSeleccion(l.map((p) => p.id));
    window.history.replaceState(null, "", l.length ? `/informe?ids=${l.map((p) => p.id).join(",")}` : "/informe");
  };
  const mover = (i, a) => { const l = [...lista]; [l[i], l[a]] = [l[a], l[i]]; cambiarLista(l); };
  const poner = (k) => (e) => setD({ ...d, [k]: e.target.value });
  const forma = (id, k) => (e) => setD({ ...d, formas: d.formas.map((f) => (f.id === id ? { ...f, [k]: e.target.value } : f)) });
  const unidad = (id, k) => (e) => setD({ ...d, unidades: { ...d.unidades, [id]: { ...d.unidades[id], [k]: e.target.value } } });

  const plan = limpiarPlan(d);
  const sinDolar = faltaDolar(plan);

  async function descargar() {
    setEstado({ armando: true, error: "", ok: false });
    try {
      const r = await fetch("/informe/pdf", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...d, ids: lista.map((p) => p.id) }),
      });
      if (!r.ok || !r.headers.get("content-type")?.includes("pdf")) {
        const { error } = await r.json().catch(() => ({}));
        throw new Error(error || "No se pudo armar el PDF. Volvé a entrar y probá de nuevo.");
      }
      const enlace = document.createElement("a");
      enlace.href = URL.createObjectURL(await r.blob());
      const nombre = (d.titulo || "informe").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
      enlace.download = `${nombre || "informe"}-flippropup.pdf`;
      document.body.append(enlace);
      enlace.click();
      enlace.remove();
      setTimeout(() => URL.revokeObjectURL(enlace.href), 60000);
      setEstado({ armando: false, error: "", ok: true });
    } catch (e) {
      setEstado({ armando: false, error: e.message, ok: false });
    }
  }

  if (!lista.length) return <div className="panel vacio"><h2>El informe quedó sin unidades</h2><p>Volvé a Buscar y tocá “+ Informe” en las que quieras incluir.</p></div>;

  return (
    <>
      <section className="panel" style={{ display: "grid", gap: 16 }}>
        <h2>Portada</h2>
        <div className="fila">
          <label className="campo"><span>Título</span><input type="text" maxLength={90} value={d.titulo} onChange={poner("titulo")} /></label>
          <label className="campo"><span>Cliente (opcional)</span><input type="text" maxLength={60} value={d.cliente} onChange={poner("cliente")} /></label>
        </div>
      </section>

      <section className="panel" style={{ display: "grid", gap: 16 }}>
        <div>
          <h2>Formas de pago del cliente</h2>
          <p className="muted" style={{ margin: "4px 0 0", fontSize: 14 }}>
            Es opcional. Con esto el informe calcula qué unidades le entran. No se guarda en la base: queda en esta pestaña hasta que la cierres.
          </p>
        </div>
        {d.formas.map((f) => (
          <fieldset key={f.id} className="forma-pago">
            <legend>{TIPOS_PAGO.find((t) => t.valor === f.tipo)?.etiqueta}</legend>
            <label className="campo"><span>Detalle (opcional)</span><input type="text" maxLength={60} value={f.detalle} onChange={forma(f.id, "detalle")} placeholder={f.tipo === "credito" ? "Banco" : "Qué es"} /></label>
            <div className="campo"><span>{etiquetaMonto(f.tipo)}</span>
              <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: 6 }}>
                <select value={f.moneda} onChange={forma(f.id, "moneda")} aria-label="Moneda" style={{ width: 76, paddingInline: 8 }}><option value="USD">U$S</option><option value="ARS">$</option></select>
                <input type="number" min="0" inputMode="numeric" aria-label={etiquetaMonto(f.tipo)} value={f.monto} onChange={forma(f.id, "monto")} />
              </div>
            </div>
            {f.tipo.startsWith("venta") && <label className="campo"><span>Gastos de venta (%)</span><input type="number" min="0" max="100" step="0.5" value={f.gastosPct} onChange={forma(f.id, "gastosPct")} /></label>}
            {f.tipo === "credito" && (
              <>
                <label className="campo"><span>Presta hasta (%){Number(f.prestaPct) > 0 && Number(f.prestaPct) <= 100 ? ` · pone ${pct(100 - f.prestaPct)}` : ""}</span><input type="number" min="0" max="100" value={f.prestaPct} onChange={forma(f.id, "prestaPct")} /></label>
                <label className="campo"><span>Plazo (años)</span><input type="number" min="0" max="50" value={f.plazo} onChange={forma(f.id, "plazo")} /></label>
                <label className="campo"><span>Tasa anual (%)</span><input type="number" min="0" step="0.1" value={f.tasa} onChange={forma(f.id, "tasa")} placeholder="Para la cuota" /></label>
              </>
            )}
            <button type="button" className="btn btn-chico btn-texto" onClick={() => setD({ ...d, formas: d.formas.filter((x) => x.id !== f.id) })}>Quitar</button>
          </fieldset>
        ))}
        <div className="opciones" role="group" aria-label="Agregar forma de pago">
          {TIPOS_PAGO.map((t) => (
            <button key={t.valor} type="button" className="btn btn-chico" disabled={d.formas.length >= 10} onClick={() => setD({ ...d, formas: [...d.formas, nuevaForma(t.valor)] })}>+ {t.etiqueta}</button>
          ))}
        </div>
        {d.formas.length > 0 && (
          <div className="fila">
            <label className="campo"><span>Gastos de compra (escritura y comisión, %)</span><input type="number" min="0" max="50" step="0.5" value={d.gastosPct} onChange={poner("gastosPct")} /></label>
            <label className="campo"><span>Dólar en pesos (para montos y cuotas en $)</span><input type="number" min="0" value={d.dolar} onChange={poner("dolar")} /></label>
          </div>
        )}
        {sinDolar && <p className="error" style={{ margin: 0 }}>Cargá el valor del dólar para usar los montos en pesos.</p>}
        {plan.formas.length > 0 && !sinDolar && (
          <p className="aviso-ok" style={{ margin: 0 }}>Juntando todo, la compra llega hasta unos <strong>{usd(compraMaxima(plan))}</strong>, con los gastos incluidos en la cuenta.</p>
        )}
      </section>

      <section className="panel" style={{ display: "grid", gap: 12 }}>
        <h2>{lista.length} {lista.length === 1 ? "unidad" : "unidades"}, en orden de prioridad</h2>
        <ol className="informe-unidades">
          {lista.map((p, i) => {
            const extra = d.unidades[p.id] || {};
            const e = sinDolar ? null : evaluar(aDolares(p.precio, p.moneda, plan.dolar), creditoDe(p, extra.credito), plan);
            const segunAviso = creditoDe(p);
            return (
              <li key={p.id}>
                <span className="informe-orden">
                  <strong>{i + 1}</strong>
                  <button type="button" className="btn btn-chico" disabled={i === 0} onClick={() => mover(i, i - 1)} aria-label={`Subir ${p.titulo}`}>↑</button>
                  <button type="button" className="btn btn-chico" disabled={i === lista.length - 1} onClick={() => mover(i, i + 1)} aria-label={`Bajar ${p.titulo}`}>↓</button>
                </span>
                {p.foto_principal ? <img src={p.foto_principal} alt="" loading="lazy" /> : <span className="sin-foto" />}
                <div style={{ display: "grid", gap: 4, minWidth: 0 }}>
                  <strong>{p.titulo}</strong>
                  <span className="datos">{[precio(p.precio, p.moneda), p.dormitorios, p.superficie_total && `${Math.round(p.superficie_total)} m²`, p.barrio].filter(Boolean).join(" · ")}</span>
                  {p.estado === "dado_de_baja" && <span className="suba" style={{ fontSize: 14 }}>El aviso ya no está publicado</span>}
                  <span style={{ fontSize: 14 }}><Resultado e={e} /></span>
                  {e?.aporte >= 0 && <span className="datos">El comprador pone {pct(e.aportePct)} ({usd(e.aporte)}) y ya cubre {pct(e.tienePct)}</span>}
                </div>
                <div className="informe-extra">
                  <label className="campo"><span>Nombre en el informe (opcional)</span>
                    <input type="text" maxLength={80} value={extra.nombre || ""} onChange={unidad(p.id, "nombre")} placeholder="Si no, va el título del aviso" />
                  </label>
                  <label className="campo"><span>Apto crédito</span>
                    <select value={extra.credito || ""} onChange={unidad(p.id, "credito")}>
                      <option value="">{segunAviso === "Preguntar" ? "El aviso no lo dice" : `${segunAviso}, según el aviso`}</option>
                      <option value="Sí">Sí, confirmado</option>
                      <option value="No">No, confirmado</option>
                    </select>
                  </label>
                  <label className="campo"><span>Comentario para el informe (opcional)</span>
                    <textarea rows={2} maxLength={600} value={extra.nota || ""} onChange={unidad(p.id, "nota")} />
                  </label>
                  <button type="button" className="btn btn-chico btn-texto" style={{ justifySelf: "start" }} onClick={() => cambiarLista(lista.filter((x) => x.id !== p.id))}>Quitar del informe</button>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <button type="button" className="btn btn-principal" disabled={estado.armando || sinDolar} onClick={descargar}>{estado.armando ? "Armando el PDF…" : "Descargar PDF"}</button>
        <button type="button" className="btn btn-texto" onClick={() => setD(VACIO)}>Borrar los datos del cliente</button>
        <span role="status">
          {estado.armando && <span className="muted">Baja las fotos y el mapa: puede tardar unos segundos.</span>}
          {estado.error && <span className="error">{estado.error}</span>}
          {estado.ok && <span className="baja">Listo, el informe se descargó.</span>}
        </span>
      </div>
    </>
  );
}
