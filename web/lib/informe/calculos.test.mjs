// npm test · Cuentas de las formas de pago, con números hechos a mano.
import { test } from "node:test";
import assert from "node:assert/strict";
import { limpiarPlan, evaluar, compraMaxima, efectivoDisponible, creditoDe, faltaDolar, idsDe } from "./calculos.js";

const cerca = (a, b, margen = 0.5) => assert.ok(Math.abs(a - b) <= margen, `${a} no es ${b}`);
const plan = (formas, extra = {}) => limpiarPlan({ formas, gastosPct: 10, ...extra });
const credito = { tipo: "credito", monto: 60000, prestaPct: 75 };

test("efectivo solo: precio más gastos", () => {
  const p = plan([{ tipo: "efectivo", monto: 55000 }]);
  assert.equal(evaluar(50000, "Preguntar", p).estado, "entra");
  const e = evaluar(60000, "Preguntar", p);
  assert.equal(e.estado, "falta");
  cerca(e.diferencia, -11000);
  cerca(compraMaxima(p), 50000);
});

test("crédito: respeta el porcentaje y el tope, y no cuenta si no es apta", () => {
  const p = plan([credito, { tipo: "efectivo", monto: 30000 }]);
  const e = evaluar(40000, "Sí", p);
  cerca(e.prestamo, 30000); cerca(e.efectivo, 14000);
  cerca(evaluar(100000, "Sí", p).prestamo, 60000);
  assert.equal(evaluar(80000, "Sí", p).estado, "entra"); // presta 60.000; pide 20.000 + 8.000
  assert.equal(evaluar(80000, "No", p).estado, "falta");
  const duda = evaluar(80000, "Preguntar", p);
  assert.equal(duda.estado, "condicion");
  assert.deepEqual(duda.condiciones, ["que sea apto crédito"]);
  assert.equal(evaluar(20000, "Preguntar", p).estado, "entra"); // alcanza sin crédito
});

test("permuta y financiación entran solo si el vendedor acepta", () => {
  const p = plan([{ tipo: "permuta", monto: 20000 }, { tipo: "efectivo", monto: 35000 }]);
  const e = evaluar(50000, "No", p);
  cerca(e.efectivo, 35000);
  assert.deepEqual(e.condiciones, ["que acepten la permuta"]);
  cerca(evaluar(10000, "No", p).entrega, 10000); // nunca más que el precio
});

test("ventas descuentan gastos y los pesos se pasan con el dólar", () => {
  const p = plan([{ tipo: "venta_inmueble", monto: 20000, gastosPct: 5 }, { tipo: "venta_vehiculo", monto: 10000000, moneda: "ARS" }], { dolar: 1000 });
  cerca(efectivoDisponible(p), 29000);
  assert.equal(faltaDolar(plan([{ tipo: "efectivo", monto: 5, moneda: "ARS" }])), true);
});

test("aporte propio: qué porcentaje del inmueble pone, tiene y le falta", () => {
  // 80.000: el banco presta 60.000 (75 %), quedan 20.000 (25 %) y 8.000 de gastos.
  const con = (monto) => evaluar(80000, "Sí", plan([credito, { tipo: "efectivo", monto }]));
  const e = con(20000); // aparta 8.000 de gastos y le quedan 12.000 para el aporte
  cerca(e.aportePct, 25, 0.01); cerca(e.aporte, 20000);
  cerca(e.tienePct, 15, 0.01); cerca(e.faltaPct, 10, 0.01); cerca(e.falta, 8000);
  const sobra = con(50000);
  cerca(sobra.tienePct, 25, 0.01); assert.equal(sobra.falta, 0);
  const nada = con(4000); // no llega ni a los gastos
  assert.equal(nada.tiene, 0); cerca(nada.falta, 24000);
  cerca(evaluar(120000, "Sí", plan([credito])).aportePct, 50, 0.01); // el tope del crédito obliga a poner más
  cerca(evaluar(80000, "No", plan([credito])).aportePct, 100, 0.01);
});

test("cuota: 10.000 a 10 años al 12 % anual son 143,47 por mes", () => {
  const p = plan([{ ...credito, prestaPct: 100, monto: 10000, plazo: 10, tasa: 12 }]);
  cerca(evaluar(10000, "Sí", p).cuota, 143.47, 0.01);
});

test("lo que llega del navegador se limpia", () => {
  const p = limpiarPlan({ formas: [null, { tipo: "x", monto: 1 }, { tipo: "efectivo", monto: "-5" }, { tipo: "efectivo", monto: "abc" }], gastosPct: "" });
  assert.deepEqual(p, { formas: [], dolar: 0, gastosPct: 9 });
  assert.equal(evaluar(100, "Sí", p), null);
  assert.equal(evaluar(null, "Sí", plan([credito])).estado, "sin_precio");
  assert.deepEqual(idsDe("3,3,x,-1,7"), [3, 7]);
  assert.equal(creditoDe({ apto_credito: "Si" }), "Sí");
  assert.equal(creditoDe({ apto_credito: null }), "Preguntar");
  assert.equal(creditoDe({ apto_credito: "No" }, "Sí"), "Sí");
});
