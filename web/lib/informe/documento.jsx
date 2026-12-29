// Diseño del informe en PDF (A4), con la marca Flip PropUp.
import fs from "node:fs";
import path from "node:path";
import { Document, Page, View, Text, Image, Link, Font, Svg, Line, Circle, Defs, LinearGradient, Stop, Rect } from "@react-pdf/renderer";
import { usd, pesos, importe, lugarDe, metros, porciento } from "./textos";
import { nombrePago, valorForma, efectivoDisponible, creditoMaximo, compraMaxima } from "./calculos";

const RECURSOS = path.join(process.cwd(), "lib", "informe", "recursos");
for (const peso of [500, 600, 700, 800]) Font.register({ family: "Jakarta", fontWeight: peso, src: path.join(RECURSOS, `jakarta-${peso}.ttf`) });
Font.registerHyphenationCallback((palabra) => [palabra]);
const LOGO = { data: fs.readFileSync(path.join(RECURSOS, "logo.png")), format: "png" };
const FONDO = { data: fs.readFileSync(path.join(process.cwd(), "public", "fondo-app.jpg")), format: "jpg" };

const C = { base: "#334155", panel: "#1E293B", hondo: "#0F172A", linea: "#475569", texto: "#F1F5F9", suave: "#A9B6C8", acento: "#00F5A0", acentoSuave: "#0E4A43", rojo: "#FDA4AF", amarillo: "#FBBF24" };
const ANCHO = 527; // A4 menos los márgenes
const caja = { backgroundColor: C.panel, borderWidth: 0.75, borderColor: C.linea, borderRadius: 7, padding: 10 };
const s = {
  pagina: { fontFamily: "Jakarta", fontWeight: 500, fontSize: 9, lineHeight: 1.45, color: C.texto, backgroundColor: C.base, paddingTop: 44, paddingBottom: 44, paddingHorizontal: 34 },
  h1: { fontSize: 18, fontWeight: 700, lineHeight: 1.25 },
  h2: { fontSize: 11.5, fontWeight: 700, marginTop: 12, marginBottom: 6 },
  h3: { fontSize: 10, fontWeight: 700, marginBottom: 4 },
  suave: { color: C.suave },
  nota: { color: C.suave, fontSize: 7.5, marginTop: 5 },
  fila: { flexDirection: "row", gap: 7 },
};

const Fondo = () => <Image fixed src={FONDO} style={{ position: "absolute", top: 0, left: 0, width: 595.28, height: 841.89, objectFit: "cover" }} />;

function Pagina({ titulo, pie, children, id }) {
  return (
    <Page size="A4" style={s.pagina} id={id}>
      <Fondo />
      <View fixed style={{ position: "absolute", top: 0, left: 0, right: 0, height: 32, backgroundColor: C.hondo, borderBottomWidth: 0.75, borderBottomColor: C.linea, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 34 }}>
        <Image src={LOGO} style={{ width: 58 }} />
        <Text style={{ color: C.suave, fontSize: 8.5, fontWeight: 600 }}>{titulo}</Text>
      </View>
      {children}
      <Pie texto={pie} />
    </Page>
  );
}
const Pie = ({ texto }) => (
  <View fixed style={{ position: "absolute", bottom: 16, left: 34, right: 34, flexDirection: "row", justifyContent: "space-between" }}>
    <Text style={{ color: C.suave, fontSize: 7 }}>{texto}</Text>
    <Text style={{ color: C.suave, fontSize: 7 }} render={({ pageNumber }) => String(pageNumber)} />
  </View>
);

const Dato = ({ valor, texto }) => (
  <View style={{ ...caja, flex: 1 }}>
    <Text style={{ color: C.acento, fontSize: 14.5, fontWeight: 800, lineHeight: 1.25 }}>{valor}</Text>
    <Text style={{ fontSize: 8.5 }}>{texto}</Text>
  </View>
);
const Puntos = ({ valor }) => valor === null || valor === undefined ? null : (
  <Text style={{ backgroundColor: C.acentoSuave, color: C.acento, fontWeight: 700, fontSize: 8, borderRadius: 8, paddingTop: 3, paddingBottom: 1.5, paddingHorizontal: 7 }}>{valor} pts</Text>
);
const Lista = ({ items, color = C.texto }) => items.map((t, i) => (
  <View key={i} style={{ flexDirection: "row", marginBottom: 2 }}>
    <Text style={{ color, width: 10 }}>•</Text><Text style={{ flex: 1 }}>{t}</Text>
  </View>
));
const Renglon = ({ k, v }) => (
  <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8, marginBottom: 2 }}>
    <Text style={s.suave}>{k}</Text><Text style={{ fontWeight: 600, textAlign: "right", flex: 1 }}>{v}</Text>
  </View>
);

// columnas: [{ t: título, w: ancho relativo, d: alineado a la derecha }]
function Tabla({ columnas, filas }) {
  const celda = (c) => ({ flexGrow: c.w, flexShrink: 1, flexBasis: 0, textAlign: c.d ? "right" : "left" });
  return (
    <View style={{ borderWidth: 0.75, borderColor: C.linea, backgroundColor: C.panel }}>
      <View fixed style={{ flexDirection: "row", gap: 6, backgroundColor: C.hondo, paddingVertical: 6, paddingHorizontal: 5, alignItems: "center" }}>
        {columnas.map((c, i) => <Text key={i} style={{ ...celda(c), color: C.suave, fontSize: 7, fontWeight: 600, lineHeight: 1.3 }}>{c.t}</Text>)}
      </View>
      {filas.map((f, i) => (
        <View key={i} wrap={false} style={{ flexDirection: "row", gap: 6, paddingVertical: 6, paddingHorizontal: 5, alignItems: "center", borderTopWidth: 0.75, borderTopColor: C.linea }}>
          {f.map((v, j) => (
            <View key={j} style={celda(columnas[j])}>
              {typeof v === "string" || typeof v === "number" ? <Text style={{ fontSize: 8.5, textAlign: columnas[j].d ? "right" : "left" }}>{v}</Text> : v}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}
const Celda = ({ children, color = C.texto, peso = 500, d = false, src, tam = 8.5 }) => {
  const estilo = { fontSize: tam, color, fontWeight: peso, textAlign: d ? "right" : "left", textDecoration: src ? "underline" : "none" };
  return src ? <Link src={src} style={estilo}>{children}</Link> : <Text style={estilo}>{children}</Text>;
};
const colorCredito = { "Sí": C.acento, No: C.rojo, Preguntar: C.amarillo };
const pct = (v) => `${v > 0 ? "+" : "-"}${Math.abs(Math.round(v))} %`;

function estadoPago(e) {
  if (!e || e.estado === "sin_precio") return { texto: "Sin precio en dólares", color: C.suave };
  if (e.estado === "falta") return { texto: `Faltan ${usd(-e.diferencia)}`, color: C.rojo };
  if (e.estado === "condicion") return { texto: "Entra, a confirmar", color: C.amarillo };
  return { texto: e.diferencia >= 1 ? `Entra, sobran ${usd(e.diferencia)}` : "Entra justo", color: C.acento };
}

const enumerar = (l) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} y ${l.at(-1)}` : l[0] || "");

function Portada({ inf }) {
  const { unidades, plan, titulo, cliente, fecha } = inf;
  const conPlan = plan.formas.length > 0;
  const precios = unidades.map((u) => u.precioUsd).filter((v) => v > 0);
  const m2 = unidades.filter((u) => u.p.moneda === "USD" && u.p.precio_m2).map((u) => Number(u.p.precio_m2)).sort((a, b) => a - b);
  const mejor = unidades.filter((u) => u.d.ref).sort((a, b) => a.d.ref.desvio - b.d.ref.desvio)[0];
  const por = (e) => unidades.filter((u) => u.pago?.estado === e);
  const datos = conPlan
    ? [
        [usd(compraMaxima(plan)), "compra máxima juntando todo"],
        [usd(efectivoDisponible(plan)), "efectivo disponible"],
        creditoMaximo(plan) > 0 && [usd(creditoMaximo(plan)), "crédito máximo"],
        [`${por("entra").length + por("condicion").length} de ${unidades.length}`, por("condicion").length ? "unidades que entran o pueden entrar" : "unidades que entran"],
      ]
    : [
        [String(unidades.length), unidades.length === 1 ? "unidad seleccionada" : "unidades seleccionadas"],
        precios.length && [usd(Math.min(...precios)), "la más económica"],
        m2.length && [usd(m2[Math.floor(m2.length / 2)]), "por m², valor del medio"],
        mejor && mejor.d.ref.desvio <= -5 && [`${Math.round(-mejor.d.ref.desvio)} %`, "la mayor diferencia por debajo de su zona"],
      ];
  const nombres = (l) => enumerar(l.map((u) => u.corto));
  return (
    <Page size="A4" style={{ ...s.pagina, paddingTop: 58 }}>
      <Fondo />
      <Image src={LOGO} style={{ width: 172, marginBottom: 14 }} />
      <Text style={{ fontSize: 27, fontWeight: 700, lineHeight: 1.22, maxWidth: 470 }}>{titulo}</Text>
      <Text style={{ ...s.suave, fontSize: 10, marginTop: 8, marginBottom: 14 }}>
        {[cliente && `Preparado para ${cliente}`, `${unidades.length} ${unidades.length === 1 ? "publicación" : "publicaciones"}`, fecha.larga].filter(Boolean).join(" · ")}
      </Text>
      <View style={{ ...s.fila, marginBottom: 14 }}>{datos.filter(Boolean).map(([v, t], i) => <Dato key={i} valor={v} texto={t} />)}</View>
      {conPlan && (
        <View style={{ ...caja, marginBottom: 14 }}>
          <Text>
            <Text style={{ fontWeight: 700 }}>Con las formas de pago cargadas, la compra llega hasta unos {usd(compraMaxima(plan))}. </Text>
            {por("entra").length ? `Entran: ${nombres(por("entra"))}. ` : ""}
            {por("condicion").length ? `Entran si se confirman las condiciones: ${nombres(por("condicion"))}. ` : ""}
            {por("falta").length ? `No alcanza para: ${nombres(por("falta"))}. ` : ""}
            <Link src="#pagos" style={{ color: C.acento }}>Ver el detalle</Link>
          </Text>
        </View>
      )}
      <Text style={{ ...s.h2, marginTop: 0 }}>Las unidades, en orden de prioridad</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
        {unidades.slice(0, 8).map((u, i) => (
          <Link key={u.p.id} src={`#u${u.p.id}`} style={{ textDecoration: "none", color: C.texto, width: (ANCHO - 21) / 4 }}>
            <View style={{ backgroundColor: C.panel, borderWidth: 0.75, borderColor: C.linea, borderRadius: 7, width: (ANCHO - 21) / 4, height: 188 }}>
              {u.fotos[0]
                ? <Image src={u.fotos[0]} style={{ height: 98, objectFit: "cover", borderTopLeftRadius: 6, borderTopRightRadius: 6 }} />
                : <View style={{ height: 98, backgroundColor: C.hondo, borderTopLeftRadius: 6, borderTopRightRadius: 6, justifyContent: "center" }}><Text style={{ ...s.suave, fontSize: 7.5, textAlign: "center" }}>Fotos en el aviso</Text></View>}
              <View style={{ position: "absolute", right: 6, top: 78 }}><Puntos valor={u.p.puntaje} /></View>
              <View style={{ padding: 7 }}>
                <Text style={{ color: C.acento, fontWeight: 800, fontSize: 11.5 }}>{importe(u.p.precio, u.p.moneda)}</Text>
                <Text style={{ fontWeight: 700, fontSize: 8, lineHeight: 1.35, maxLines: 3, textOverflow: "ellipsis" }}>{i + 1}. {u.corto}</Text>
                <Text style={{ ...s.suave, fontSize: 7.5, marginTop: 2, maxLines: 2, textOverflow: "ellipsis" }}>{[u.p.dormitorios, metros(u.p)].filter(Boolean).join(" · ")}</Text>
              </View>
            </View>
          </Link>
        ))}
      </View>
      {unidades.length > 8 && <Text style={s.nota}>Las otras {unidades.length - 8} están en la comparativa y tienen su ficha.</Text>}
      <Pie texto={inf.pie} />
    </Page>
  );
}

function Pagos({ inf }) {
  const { plan, unidades } = inf;
  const efectivo = efectivoDisponible(plan);
  const hayCuota = unidades.some((u) => u.pago?.cuota > 0);
  const tipos = new Set(plan.formas.map((f) => f.tipo));
  const antes = [
    tipos.has("credito") && "Tener la aprobación definitiva del banco, que verifica ingresos y tasa la propiedad.",
    (tipos.has("venta_inmueble") || tipos.has("venta_vehiculo")) && "Tener vendido, o con venta firme, lo que se va a vender: el efectivo se necesita al escriturar.",
    tipos.has("permuta") && "Acordar por escrito qué se entrega en permuta y a qué valor lo toma el vendedor.",
    tipos.has("financiacion") && "Dejar por escrito plazos, cuotas, interés y garantía de lo que financia el vendedor.",
    unidades.some((u) => u.p.estado_obra === "a reciclar") && "Sumar la obra en las unidades a reciclar: no está incluida en estas cuentas.",
    "Pedir informe de dominio e inhibición, y confirmar los gastos con la escribanía.",
  ].filter(Boolean);
  return (
    <Pagina titulo="Formas de pago" pie={inf.pie} id="pagos">
      <Text style={s.h1}>Qué se puede comprar</Text>
      <Text style={{ ...s.suave, marginBottom: 8 }}>
        Con las formas de pago cargadas al {inf.fecha.corta}{plan.dolar > 0 ? `, dólar a ${pesos(plan.dolar)}` : ""}.
      </Text>
      <Tabla
        columnas={[{ t: "Forma de pago", w: 3 }, { t: "Detalle", w: 3.4 }, { t: "Monto", w: 1.7, d: true }, { t: "Cuenta como (USD)", w: 1.5, d: true }]}
        filas={plan.formas.map((f) => [
          nombrePago(f.tipo),
          [f.detalle, f.tipo === "credito" && `hasta ${f.prestaPct.toLocaleString("es-AR")} % del precio${f.plazo ? `, a ${f.plazo} años` : ""}${f.tasa ? `, ${f.tasa.toLocaleString("es-AR")} % anual` : ""}`,
            f.gastosPct > 0 && `menos ${f.gastosPct.toLocaleString("es-AR")} % de gastos de venta`].filter(Boolean).join(" · ") || "-",
          importe(f.monto, f.moneda),
          <Celda key="v" d peso={800} color={C.acento} tam={10}>{Math.round(valorForma(f, plan.dolar)).toLocaleString("es-AR")}</Celda>,
        ])}
      />
      <Text style={s.h2}>Cuánto pide cada unidad</Text>
      <Tabla
        columnas={[{ t: "Unidad", w: 3.4 }, { t: "Precio USD", w: 1.2, d: true },
          ...(tipos.has("credito") ? [{ t: "Presta el banco", w: 1.2, d: true }] : []),
          ...(tipos.has("permuta") ? [{ t: "Permuta", w: 1.2, d: true }] : []),
          ...(tipos.has("financiacion") ? [{ t: "Financia el vendedor", w: 1.2, d: true }] : []),
          { t: "Pone el comprador", w: 1.3, d: true },
          { t: "Efectivo con gastos", w: 1.2, d: true },
          ...(hayCuota ? [{ t: `Cuota aprox.${plan.dolar > 0 ? "" : " (USD)"}`, w: 1.4, d: true }] : []),
          { t: "Resultado", w: 2.6 }]}
        filas={unidades.map((u) => {
          const e = u.pago;
          const n = (v) => (e && e.estado !== "sin_precio" ? Math.round(v).toLocaleString("es-AR") : "-");
          const r = estadoPago(e);
          return [
            <Celda key="n" src={`#u${u.p.id}`} peso={600}>{u.corto}</Celda>,
            <Celda key="p" d peso={800} color={C.acento} tam={10}>{u.precioUsd ? Math.round(u.precioUsd).toLocaleString("es-AR") : "-"}</Celda>,
            ...(tipos.has("credito") ? [n(e?.prestamo)] : []),
            ...(tipos.has("permuta") ? [n(e?.entrega)] : []),
            ...(tipos.has("financiacion") ? [n(e?.financiado)] : []),
            <View key="a">
              <Celda d peso={700}>{e?.aporte >= 0 ? porciento(e.aportePct) : "-"}</Celda>
              {e?.aporte >= 0 ? <Text style={{ fontSize: 7, color: C.suave, textAlign: "right" }}>{n(e.aporte)}</Text> : null}
            </View>,
            n(e?.efectivo),
            ...(hayCuota ? [e?.cuota > 0 ? (plan.dolar > 0 ? pesos(e.cuota * plan.dolar) : n(e.cuota)) : "-"] : []),
            <View key="r">
              <Celda peso={700} color={r.color}>{r.texto}</Celda>
              {e?.falta > 0 ? <Text style={{ fontSize: 7, color: C.suave }}>{porciento(e.faltaPct)} del inmueble</Text> : null}
              {e?.condiciones?.length ? <Text style={{ fontSize: 7, color: C.suave }}>Falta {enumerar(e.condiciones)}</Text> : null}
            </View>,
          ];
        })}
      />
      <Text style={s.nota}>
        Pone el comprador: la parte del precio que no presta el banco. Efectivo con gastos: lo que no cubren las otras formas de pago, más {plan.gastosPct.toLocaleString("es-AR")} % estimado de gastos de compra. Se compara con los {usd(efectivo)} disponibles en efectivo, ventas y otros.
        {tipos.has("credito") ? " El crédito se calcula al máximo posible y supone que el banco tasa la propiedad al precio publicado; en las unidades que no son aptas no se cuenta." : ""}
        {hayCuota ? " La cuota es la primera, en sistema francés con la tasa cargada; si el crédito es en UVA, se actualiza por inflación." : ""}
      </Text>
      <View wrap={false} style={{ ...caja, marginTop: 10 }}><Text style={s.h3}>Antes de señar</Text><Lista items={antes} color={C.acento} /></View>
    </Pagina>
  );
}

function Comparativa({ inf }) {
  const { unidades, plan } = inf;
  const conPlan = plan.formas.length > 0;
  return (
    <Pagina titulo="Comparativa" pie={inf.pie}>
      <Text style={s.h1}>Todas en una mirada</Text>
      <Text style={{ ...s.suave, marginBottom: 8 }}>Siguen el orden de prioridad elegido. El nombre abre la ficha y «Ver», el aviso.</Text>
      <Tabla
        columnas={[{ t: "#", w: 0.4 }, { t: "Unidad", w: 3.3 }, { t: "Precio", w: 1.9, d: true }, { t: "Dorm.", w: 0.9 }, { t: "m²", w: 0.8, d: true }, { t: "USD/m²", w: 0.95, d: true },
          { t: "vs. zona", w: 0.9, d: true }, { t: "Crédito", w: 1.3 }, ...(conPlan ? [{ t: "Pago", w: 1.5 }] : []), { t: "Pts", w: 0.5, d: true }, { t: "Aviso", w: 0.6 }]}
        filas={unidades.map((u, i) => {
          const r = estadoPago(u.pago);
          const desvio = u.d.ref?.desvio;
          return [
            String(i + 1),
            <Celda key="n" src={`#u${u.p.id}`} peso={600}>{u.corto}</Celda>,
            <Celda key="p" d peso={800} color={C.acento} tam={9.5}>{importe(u.p.precio, u.p.moneda)}</Celda>,
            String(u.p.dormitorios || "-").replace(/ Dormitorios?/, ""),
            u.p.superficie_total ? Math.round(u.p.superficie_total).toLocaleString("es-AR") : "-",
            u.p.moneda === "USD" && u.p.precio_m2 ? Math.round(u.p.precio_m2).toLocaleString("es-AR") : "-",
            <Celda key="d" d peso={700} color={desvio <= -5 ? C.acento : C.texto}>{desvio === undefined ? "-" : pct(desvio)}</Celda>,
            <Celda key="c" color={colorCredito[u.credito]} peso={600}>{u.credito}</Celda>,
            ...(conPlan ? [<Celda key="e" color={r.color} peso={600} tam={7.5}>{r.texto}</Celda>] : []),
            <Celda key="s" d peso={700}>{u.p.puntaje ?? "-"}</Celda>,
            <Celda key="a" src={u.p.url} color={C.acento} peso={700}>Ver</Celda>,
          ];
        })}
      />
      <Text style={s.nota}>«vs. zona» compara el precio por m² con la mediana de los avisos de Zonaprop del mismo tipo y barrio; si no hay suficientes, con la zona o la ciudad. Son precios publicados, no de cierre.</Text>
      <View wrap={false}>
        <Text style={s.h2}>Cómo se arma el puntaje (0 a 100)</Text>
        <View style={s.fila}>
          <Dato valor="50" texto="Precio por m² frente a su zona" />
          <Dato valor="20" texto="Bajas de precio que ya tuvo" />
          <Dato valor="15" texto="Días publicado" />
          <Dato valor="15" texto="Palabras del aviso: a reciclar, urgente, dueño vende" />
        </View>
        <Text style={s.nota}>Es una guía para ordenar las visitas. Un precio bajo por m² suma puntos, aunque puede deberse a la antigüedad, a los papeles o a la obra que necesita.</Text>
      </View>
    </Pagina>
  );
}

function Mapa({ inf }) {
  const { mapa, unidades } = inf;
  const conPunto = unidades.map((u, i) => ({ ...u, n: i + 1 })).filter((u) => u.ubicada);
  const sinPunto = unidades.length - conPunto.length;
  const k = mapa ? ANCHO / mapa.ancho : 1;
  return (
    <Pagina titulo="Mapa" pie={inf.pie}>
      <Text style={s.h1}>Dónde está cada una</Text>
      <Text style={{ ...s.suave, marginBottom: 8 }}>Los números siguen el orden de prioridad. Verde: apto crédito. Amarillo: hay que preguntar. Rojo: no apto.</Text>
      {mapa && (
        <View style={{ width: ANCHO, height: mapa.alto * k, borderRadius: 7, overflow: "hidden" }}>
          <Image src={{ data: mapa.data, format: mapa.format }} style={{ width: ANCHO, height: mapa.alto * k }} />
          <Svg viewBox={`0 0 ${mapa.ancho} ${mapa.alto}`} style={{ position: "absolute", top: 0, left: 0, width: ANCHO, height: mapa.alto * k }}>
            {mapa.puntos.map((q, i) => <Line key={`l${i}`} x1={q.x} y1={q.y} x2={q.gx} y2={q.gy} stroke={C.hondo} strokeWidth={4} />)}
            {mapa.puntos.map((q, i) => <Circle key={`p${i}`} cx={q.x} cy={q.y} r={5} fill={C.hondo} />)}
            {mapa.puntos.map((q, i) => <Circle key={`g${i}`} cx={q.gx} cy={q.gy} r={21} fill={colorCredito[conPunto[i].credito]} stroke={C.hondo} strokeWidth={3} />)}
          </Svg>
          {mapa.puntos.map((q, i) => (
            <View key={i} style={{ position: "absolute", left: q.gx * k - 11, top: q.gy * k - 6, width: 22, height: 12 }}>
              <Text style={{ textAlign: "center", color: C.hondo, fontWeight: 800, fontSize: 9, lineHeight: 1.3 }}>{conPunto[i].n}</Text>
            </View>
          ))}
        </View>
      )}
      <Text style={s.nota}>
        {mapa ? "Mapa: © colaboradores de OpenStreetMap. " : "No se pudo cargar la imagen del mapa: cada nombre abre su ubicación. "}
        Las ubicaciones son aproximadas: la mayoría de los portales no publica la altura exacta.
        {sinPunto > 0 ? ` ${sinPunto === 1 ? "Una unidad no tiene" : `${sinPunto} unidades no tienen`} ubicación en el aviso.` : ""}
      </Text>
      <View style={{ ...caja, marginTop: 8, flexDirection: "row", flexWrap: "wrap" }}>
        {conPunto.map((u) => (
          <View key={u.p.id} wrap={false} style={{ width: "50%", flexDirection: "row", gap: 6, marginBottom: 3, paddingRight: 10 }}>
            <Text style={{ fontWeight: 800, width: 14 }}>{u.n}</Text>
            <Link src={`https://www.google.com/maps?q=${Number(u.p.lat)},${Number(u.p.lng)}`} style={{ flex: 1, color: C.texto, fontSize: 8.5 }}>{u.corto}</Link>
          </View>
        ))}
      </View>
    </Pagina>
  );
}

function Termometro({ d }) {
  const w = 236;
  const x = ((Math.max(-50, Math.min(50, -d.desvio)) + 50) / 100) * (w - 12) + 6;
  return (
    <View>
      <Svg viewBox={`0 0 ${w} 14`} style={{ width: w, height: 14 }}>
        <Defs>
          <LinearGradient id="g" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor="#64748B" /><Stop offset="40%" stopColor="#94A3B8" /><Stop offset="60%" stopColor={C.amarillo} /><Stop offset="80%" stopColor="#FB7185" /><Stop offset="100%" stopColor="#E11D48" />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={4} width={w} height={6} rx={3} fill="url(#g)" />
        <Line x1={w / 2} y1={3} x2={w / 2} y2={11} stroke={C.hondo} strokeWidth={1.2} />
        <Circle cx={x} cy={7} r={5} fill={C.texto} stroke={C.hondo} strokeWidth={2} />
      </Svg>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
        {["50 % más caro", "igual", "50 % más barato"].map((t) => <Text key={t} style={{ ...s.suave, fontSize: 6.5 }}>{t}</Text>)}
      </View>
    </View>
  );
}

function Ficha({ u, n, inf }) {
  const { p, d, pago, credito } = u;
  const desvio = d.ref?.desvio;
  const resultado = estadoPago(pago);
  const chips = [
    [credito === "Sí" ? "Apto crédito" : credito === "No" ? "No apto crédito" : "Crédito: preguntar", colorCredito[credito]],
    p.apto_escritura === "Sí" && ["Con escritura"],
    p.estado_obra && [p.estado_obra === "listo" ? "Buen estado, según el aviso" : "A reciclar"],
    p.vendedor_tipo === "Particular" && ["Dueño directo"],
    p.grupo_n > 1 && [`Publicada ${p.grupo_n} veces`],
  ].filter(Boolean);
  return (
    <Pagina titulo={`Ficha ${n} de ${inf.unidades.length}`} pie={inf.pie} id={`u${p.id}`}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12, alignItems: "flex-start" }}>
        <Text style={{ ...s.h1, flex: 1, maxLines: 2, textOverflow: "ellipsis" }}>{u.nombre}</Text><Puntos valor={p.puntaje} />
      </View>
      <Text style={{ ...s.suave, marginBottom: 7 }}>{[lugarDe(p), d.origen, d.anunciante !== d.origen && d.anunciante].filter(Boolean).join(" · ")}</Text>
      <View style={{ backgroundColor: C.acento, borderRadius: 7, paddingVertical: 8, paddingHorizontal: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <View>
          <Text style={{ color: C.hondo, fontWeight: 600, fontSize: 9 }}>Precio publicado</Text>
          <Text style={{ color: C.hondo, fontWeight: 800, fontSize: 26, lineHeight: 1.15 }}>{importe(p.precio, p.moneda)}</Text>
        </View>
        <View>
          {[p.dormitorios, metros(p)].filter(Boolean).map((t) => <Text key={t} style={{ color: C.hondo, fontWeight: 700, fontSize: 10.5, textAlign: "right" }}>{t}</Text>)}
        </View>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 5, marginVertical: 7 }}>
        {chips.map(([t, color]) => <Text key={t} style={{ fontSize: 7.5, fontWeight: 600, color: color || C.texto, backgroundColor: C.hondo, borderWidth: 0.75, borderColor: color || C.linea, borderRadius: 9, paddingTop: 3.5, paddingBottom: 1.5, paddingHorizontal: 8 }}>{t}</Text>)}
      </View>
      {u.fotos.length > 0 && (
        <View style={{ ...s.fila, marginBottom: 7 }}>
          {u.fotos.map((f, i) => <Image key={i} src={f} style={{ flex: 1, height: (u.fotos.length > 1 ? 132 : 180) - (u.nota ? 34 : 0), objectFit: "cover", borderRadius: 7 }} />)}
        </View>
      )}
      {u.nota ? <View wrap={false} style={{ ...caja, borderColor: C.acento, marginBottom: 7 }}><Text style={s.h3}>Comentario</Text><Text>{u.nota}</Text></View> : null}
      <View wrap={false} style={{ ...s.fila, marginBottom: 7 }}>
        <View style={{ ...caja, flex: 1 }}>
          <Text style={s.h3}>Datos del aviso</Text>
          {p.tipo !== "terreno" && <Renglon k="Dormitorios" v={p.dormitorios || "No informa"} />}
          {p.tipo !== "terreno" && <Renglon k="Baños" v={p.banos || "No informa"} />}
          <Renglon k="Superficie" v={metros(p) || "No informa"} />
          <Renglon k="Precio por m²" v={p.precio_m2 ? importe(p.precio_m2, p.moneda) : "-"} />
          <Renglon k="Publicado" v={d.dias === null ? "-" : `hace ${d.dias} ${d.dias === 1 ? "día" : "días"}`} />
          <Renglon k="Crédito" v={u.confirmado ? `${credito}, según quien armó el informe` : credito === "Preguntar" ? "El aviso no lo dice" : `${credito}, según el aviso`} />
        </View>
        <View style={{ ...caja, flex: 1 }}>
          <Text style={s.h3}>{d.ref ? `Precio frente a ${d.ref.nombre}` : "Precio frente a la zona"}</Text>
          {d.ref ? (
            <>
              <Termometro d={d.ref} />
              <Text>
                <Text style={{ fontWeight: 700, color: desvio <= -5 ? C.acento : C.texto }}>{Math.abs(desvio) < 5 ? "En línea" : `${Math.round(Math.abs(desvio))} % más ${desvio < 0 ? "barato" : "caro"}`}</Text>
                : {usd(p.precio_m2)} por m², contra {usd(d.ref.valor)}{d.ref.lugar ? ` ${d.ref.lugar}` : ""}.
              </Text>
            </>
          ) : <Text style={s.suave}>No hay datos suficientes para comparar el precio por m².</Text>}
          {p.grupo_n > 1 && p.grupo_min > 0 && Number(p.grupo_max) > Number(p.grupo_min) && (
            <Text style={{ marginTop: 4 }}>La misma propiedad se publica entre {importe(p.grupo_min, p.moneda)} y {importe(p.grupo_max, p.moneda)}.</Text>
          )}
        </View>
      </View>
      <View wrap={false} style={{ ...s.fila, marginBottom: 7 }}>
        <View style={{ ...caja, flex: 1 }}><Text style={s.h3}>A favor</Text>{d.favor.length ? <Lista items={d.favor} color={C.acento} /> : <Text style={s.suave}>Nada para destacar con los datos del aviso.</Text>}</View>
        <View style={{ ...caja, flex: 1 }}><Text style={s.h3}>En contra</Text>{d.contra.length ? <Lista items={d.contra} color={C.rojo} /> : <Text style={s.suave}>Nada para marcar con los datos del aviso.</Text>}</View>
      </View>
      <View wrap={false} style={{ ...s.fila, marginBottom: 7 }}>
        {pago && (
          <View style={{ ...caja, flex: 1 }}>
            <Text style={s.h3}>Números para comprarla</Text>
            {pago.estado !== "sin_precio" && (
              <>
                {pago.prestamo > 0 && <Renglon k="Presta el banco" v={`${porciento(100 - pago.aportePct)} · ${usd(pago.prestamo)}`} />}
                {pago.entrega > 0 && <Renglon k="Permuta" v={usd(pago.entrega)} />}
                {pago.financiado > 0 && <Renglon k="Financia el vendedor" v={usd(pago.financiado)} />}
                <Renglon k="Efectivo con gastos" v={usd(pago.efectivo)} />
                <Renglon k="Pone el comprador" v={`${porciento(pago.aportePct)} · ${usd(pago.aporte)}`} />
                {pago.falta > 0 && <Renglon k="Ya cubre" v={`${porciento(pago.tienePct)} · ${usd(pago.tiene)}`} />}
                {pago.cuota > 0 && <Renglon k="Primera cuota aprox." v={inf.plan.dolar > 0 ? pesos(pago.cuota * inf.plan.dolar) : usd(pago.cuota)} />}
              </>
            )}
            <Text style={{ fontWeight: 700, color: resultado.color, marginTop: 2 }}>{resultado.texto}{pago.falta > 0 ? ` (${porciento(pago.faltaPct)} del inmueble)` : ""}{pago.condiciones.length ? `: falta ${enumerar(pago.condiciones)}` : ""}</Text>
          </View>
        )}
        <View style={{ ...caja, flex: 1 }}><Text style={s.h3}>Preguntar antes de visitar</Text><Lista items={d.preguntas} /></View>
      </View>
      <Link src={p.url} style={{ textDecoration: "none" }}>
        <View wrap={false} style={{ width: ANCHO, backgroundColor: C.acento, borderRadius: 6, paddingVertical: 7 }}>
          <Text style={{ color: C.hondo, fontWeight: 700, textAlign: "center" }}>Ver la publicación en {d.origen}</Text>
        </View>
      </Link>
    </Pagina>
  );
}

function Cierre({ inf }) {
  const chequeo = ["Ir un día de semana y volver un domingo a la tarde", "Presión de agua, humedad en techos y paredes", "Tablero eléctrico, gas y ventilaciones", "Luz natural, señal y ruidos a distintas horas",
    "Última liquidación de expensas y deudas", "Escritura, planos y reglamento del consorcio", "Impuestos y servicios al día", "Matrícula del corredor inmobiliario"];
  const casilla = (t) => (
    <View key={t} style={{ flexDirection: "row", gap: 6, marginBottom: 4, alignItems: "center" }}>
      <View style={{ width: 7, height: 7, borderWidth: 0.75, borderColor: C.texto }} /><Text style={{ flex: 1 }}>{t}</Text>
    </View>
  );
  const conPlan = inf.plan.formas.length > 0;
  return (
    <Pagina titulo="Visitas y fuentes" pie={inf.pie}>
      <Text style={s.h1}>Para las visitas y cómo se hizo</Text>
      <Text style={s.h2}>Qué mirar en cada visita</Text>
      <View style={s.fila}>
        <View style={{ ...caja, flex: 1 }}>{chequeo.slice(0, 4).map(casilla)}</View>
        <View style={{ ...caja, flex: 1 }}>{chequeo.slice(4).map(casilla)}</View>
      </View>
      <Text style={s.h2}>Fuentes y supuestos</Text>
      <Lista items={[
        `Avisos: datos guardados en Flip PropUp, consultados el ${inf.fecha.corta}. ${inf.lectura ? `La última lectura de estos avisos en los portales ${inf.lectura[0] === inf.lectura[1] ? `es del ${inf.lectura[0]}` : `va del ${inf.lectura[0]} al ${inf.lectura[1]}`}. ` : ""}Conviene confirmar precio y disponibilidad.`,
        "Referencia de precio: mediana del precio por m² publicado en Zonaprop para el mismo tipo de propiedad. En terrenos sin ese dato se usa IDECOR. Son precios de publicación, no de cierre.",
        "A favor, en contra y preguntas: salen de los datos del aviso. Nadie visitó las propiedades para este informe.",
        ...(conPlan ? [`Cuentas: usan los montos, tasas y porcentajes cargados al armar el informe, con ${inf.plan.gastosPct.toLocaleString("es-AR")} % de gastos de compra. Son estimaciones y no equivalen a una preaprobación.`] : []),
        "No es una tasación ni una oferta.",
      ]} color={C.acento} />
    </Pagina>
  );
}

export function Informe({ inf }) {
  return (
    <Document title={inf.titulo} author="Flip PropUp" language="es-AR">
      <Portada inf={inf} />
      {inf.plan.formas.length > 0 && <Pagos inf={inf} />}
      <Comparativa inf={inf} />
      {inf.unidades.some((u) => u.ubicada) && <Mapa inf={inf} />}
      {inf.unidades.map((u, i) => <Ficha key={u.p.id} u={u} n={i + 1} inf={inf} />)}
      <Cierre inf={inf} />
    </Document>
  );
}
