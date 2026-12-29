// Cuentas del informe: formas de pago del cliente y qué unidades le entran.
// Sin dependencias: lo usan la pantalla (vista previa) y el PDF, así los dos dicen lo mismo.
// Todo se calcula en dólares; lo cargado en pesos se pasa con el dólar que indica quien arma el informe.

export const TIPOS_PAGO = [
  { valor: "efectivo", etiqueta: "Efectivo o ahorros" },
  { valor: "credito", etiqueta: "Crédito hipotecario" },
  { valor: "venta_inmueble", etiqueta: "Venta de un inmueble o terreno", gastos: 5 },
  { valor: "venta_vehiculo", etiqueta: "Venta de un vehículo", gastos: 0 },
  { valor: "permuta", etiqueta: "Permuta (entrega algo como parte de pago)" },
  { valor: "financiacion", etiqueta: "Financiación del vendedor" },
  { valor: "otro", etiqueta: "Otra forma de pago" },
];
export const nombrePago = (t) => TIPOS_PAGO.find((x) => x.valor === t)?.etiqueta || t;
export const MAX_UNIDADES = 20;
const MAX_FORMAS = 10;

// Acepta una lista o un texto "1,2,3" y deja solo ids válidos, sin repetir.
export function idsDe(v) {
  const lista = Array.isArray(v) ? v : String(v ?? "").split(",");
  return [...new Set(lista.map(Number).filter((n) => Number.isSafeInteger(n) && n > 0))];
}

const numero = (v, min, max, defecto = 0) => {
  if (v === "" || v === null || v === undefined) return defecto;
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : defecto;
};
const texto = (v, largo) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, largo);

// Deja el pedido en un formato conocido (llega del navegador, así que no se da nada por bueno).
export function limpiarPlan(e = {}) {
  const formas = (Array.isArray(e?.formas) ? e.formas : [])
    .slice(0, MAX_FORMAS)
    .filter((f) => TIPOS_PAGO.some((t) => t.valor === f?.tipo))
    .map((f) => ({
      tipo: f.tipo,
      detalle: texto(f.detalle, 60),
      moneda: f.moneda === "ARS" ? "ARS" : "USD",
      monto: numero(f.monto, 0, 1e12),
      gastosPct: ["venta_inmueble", "venta_vehiculo"].includes(f.tipo) ? numero(f.gastosPct, 0, 100) : 0,
      ...(f.tipo === "credito" && {
        prestaPct: numero(f.prestaPct, 0, 100, 75),
        plazo: numero(f.plazo, 0, 50),
        tasa: numero(f.tasa, 0, 300),
      }),
    }))
    .filter((f) => f.monto > 0);
  return { formas, dolar: numero(e?.dolar, 0, 1e7), gastosPct: numero(e?.gastosPct, 0, 50, 9) };
}

export function aDolares(monto, moneda, dolar) {
  if (monto === null || monto === undefined || !Number.isFinite(Number(monto))) return null;
  if (moneda !== "ARS") return Number(monto);
  return dolar > 0 ? Number(monto) / dolar : null;
}

// Valor de cada forma en dólares, ya descontados los gastos de vender.
export const valorForma = (f, dolar) => (aDolares(f.monto, f.moneda, dolar) ?? 0) * (1 - (f.gastosPct || 0) / 100);
export const faltaDolar = (plan) => !(plan.dolar > 0) && plan.formas.some((f) => f.moneda === "ARS");

const deTipo = (plan, ...tipos) => plan.formas.filter((f) => tipos.includes(f.tipo));
const suma = (plan, ...tipos) => deTipo(plan, ...tipos).reduce((s, f) => s + valorForma(f, plan.dolar), 0);

export const efectivoDisponible = (plan) => suma(plan, "efectivo", "venta_inmueble", "venta_vehiculo", "otro");
export const creditoMaximo = (plan) => suma(plan, "credito");

function reparto(precio, plan, { credito = true, permuta = true, financiacion = true } = {}) {
  const gastos = precio * (plan.gastosPct / 100);
  const entrega = permuta ? Math.min(precio, suma(plan, "permuta")) : 0;
  let resto = precio - entrega;
  let prestamo = 0;
  let cuota = 0;
  if (credito) {
    for (const f of deTipo(plan, "credito")) {
      const parte = Math.min(resto, valorForma(f, plan.dolar), precio * (f.prestaPct / 100));
      prestamo += parte;
      resto -= parte;
      const meses = f.plazo * 12;
      const i = f.tasa / 1200;
      if (meses > 0) cuota += i > 0 ? (parte * i) / (1 - Math.pow(1 + i, -meses)) : parte / meses;
    }
  }
  const financiado = financiacion ? Math.min(resto, suma(plan, "financiacion")) : 0;
  const efectivo = resto - financiado + gastos;
  return { gastos, entrega, prestamo, cuota, financiado, efectivo, diferencia: efectivoDisponible(plan) - efectivo };
}

// Cuánto del inmueble pone el comprador: lo que no presta el banco. "Tiene" es la parte que ya cubre,
// después de apartar los gastos de compra; "falta" es lo que le queda por juntar, con esos gastos incluidos.
function conAporte(precio, r) {
  const aporte = precio - r.prestamo;
  const falta = Math.max(0, -r.diferencia);
  const tiene = Math.max(0, aporte - falta);
  const pct = (v) => (v / precio) * 100;
  return { ...r, aporte, tiene, falta, aportePct: pct(aporte), tienePct: pct(tiene), faltaPct: pct(falta) };
}

// credito: "Sí" | "No" | "Preguntar"
// Devuelve el reparto y si entra, si entra con condiciones o cuánto falta.
export function evaluar(precio, credito, plan) {
  if (!plan.formas.length) return null;
  if (!(precio > 0)) return { estado: "sin_precio", condiciones: [] };
  const presta = credito !== "No";
  const todo = conAporte(precio, reparto(precio, plan, { credito: presta }));
  // Un centavo de diferencia por redondeo no cambia el resultado.
  if (todo.diferencia < -0.01) return { ...todo, estado: "falta", condiciones: [] };
  const alcanza = (sin) => reparto(precio, plan, { credito: presta, ...sin }).diferencia >= -0.01;
  const dudas = [];
  if (credito === "Preguntar" && todo.prestamo > 0) dudas.push(["credito", "que sea apto crédito"]);
  if (todo.entrega > 0) dudas.push(["permuta", "que acepten la permuta"]);
  if (todo.financiado > 0) dudas.push(["financiacion", "que el vendedor financie"]);
  if (!dudas.length || alcanza(Object.fromEntries(dudas.map(([k]) => [k, false])))) return { ...todo, estado: "entra", condiciones: [] };
  const imprescindibles = dudas.filter(([k]) => !alcanza({ [k]: false }));
  return { ...todo, estado: "condicion", condiciones: (imprescindibles.length ? imprescindibles : dudas).map(([, t]) => t) };
}

// El precio más alto que se puede pagar juntando todo, en un inmueble apto crédito.
export function compraMaxima(plan) {
  if (!plan.formas.length) return 0;
  let bajo = 0;
  let alto = 1e9;
  for (let i = 0; i < 60; i++) {
    const medio = (bajo + alto) / 2;
    if (reparto(medio, plan).diferencia >= 0) bajo = medio;
    else alto = medio;
  }
  return bajo;
}

// Lo que dice el aviso ("Sí", "No", vacío…) salvo que quien arma el informe lo haya confirmado.
export function creditoDe(p, confirmado) {
  if (["Sí", "No", "Preguntar"].includes(confirmado)) return confirmado;
  const v = String(p.apto_credito ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
  if (["si", "true", "1"].includes(v)) return "Sí";
  if (["no", "false", "0"].includes(v)) return "No";
  return "Preguntar";
}
