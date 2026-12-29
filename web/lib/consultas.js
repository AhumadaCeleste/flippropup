import { cajaDeArea, puntoEnArea } from "./area";
import { DORMITORIOS, PORTALES, CORDOBA_CAPITAL } from "./filtros";

export async function barriosOficiales(supabase) {
  const { data } = await supabase.from("barrios").select("id,bonito,zona").order("bonito").range(0, 999);
  return data || [];
}

export async function ubicacionesLaVoz(supabase) {
  const { data } = await supabase
    .from("ubicaciones")
    .select("tid,nombre,tipo,padre_tid")
    .eq("portal", "lavoz")
    .order("nombre")
    .range(0, 9999);
  return data || [];
}

// Solo las columnas que usan la tarjeta y el mapa (sin descripción ni fotos: antes viajaba todo el aviso).
const COLUMNAS = "id,portal,url,titulo,tipo,precio,moneda,precio_m2,superficie_total,dormitorios,barrio,ciudad,lat,lng," +
  "foto_principal,puntaje,vendedor_tipo,vendedor_nombre,telefono,publicado_desde,fecha_publicacion,primera_vez," +
  "grupo_id,grupo_n,grupo_min,grupo_max,ref_m2,idecor_m2,zp_m2,zp_nivel";

// Arma la consulta de un portal con todos los filtros.
function consultaPortal(supabase, f, ubicaciones, portal, descartados) {
  const nombre = (tid) => ubicaciones.find((u) => u.tid === Number(tid))?.nombre;
  let q = supabase
    .from("publicaciones")
    // "estimated": cuenta exacto si son pocos y estima si son miles (contar 20.000 filas era lo más lento)
    .select(COLUMNAS, { count: "estimated" })
    .eq("estado", "activo")
    .eq("portal", portal);

  if (f.tipos?.length) q = q.in("tipo", f.tipos);
  // Barrio oficial por ubicación o barrio tal como lo anuncia el portal (La Voz llama "Centro" a parte de Alberdi).
  if (f.barrios_id?.length) q = q.or(`barrio_id.in.(${f.barrios_id.join(",")}),barrio_anuncio_id.in.(${f.barrios_id.join(",")})`);
  else if (f.barrios_tid?.length) q = q.in("barrio", f.barrios_tid.map(nombre).filter(Boolean));
  else if (f.area) { /* el cuadrante ya dice dónde: la ciudad del formulario no lo recorta */ }
  else if (f.ciudad_tid === CORDOBA_CAPITAL) q = q.or("barrio_id.not.is.null,ciudad.ilike.c_rdoba*,ciudad.ilike.capital");
  else if (f.ciudad_tid && nombre(f.ciudad_tid)) q = q.ilike("ciudad", nombre(f.ciudad_tid));
  if (f.area) {
    // La base recorta por el rectángulo que encierra al cuadrante; el borde exacto se controla después.
    const c = cajaDeArea(f.area);
    q = q.gte("lat", c.sur).lte("lat", c.norte).gte("lng", c.oeste).lte("lng", c.este);
  }
  if (f.zonas?.length) q = q.in("zona", f.zonas);
  if (f.descuento_min) q = q.lte("desvio_ref", -f.descuento_min / 100);
  if (f.repetidos === "solo") q = q.gt("grupo_n", 1);
  if (f.antiguedad) {
    const hasta = new Date(Date.now() - f.antiguedad * 86400000).toISOString().slice(0, 10);
    q = q.lte("publicado_desde", hasta);
  }
  if (f.dormitorios?.length)
    q = q.in("dormitorios", f.dormitorios.map((d) => DORMITORIOS.find((x) => x.valor === d)?.texto).filter(Boolean));
  if (f.precio_desde || f.precio_hasta) {
    q = q.eq("moneda", f.moneda === "pesos" ? "ARS" : "USD");
    if (f.precio_desde) q = q.gte("precio", f.precio_desde);
    if (f.precio_hasta) q = q.lte("precio", f.precio_hasta);
  }
  if (f.superficie_desde) q = q.gte("superficie_total", f.superficie_desde);
  if (f.superficie_hasta) q = q.lte("superficie_total", f.superficie_hasta);
  if (f.vendedor === "particular") q = q.eq("vendedor_tipo", "Particular");
  if (f.vendedor === "inmobiliaria") q = q.eq("vendedor_tipo", "Inmobiliaria");
  if (f.apto_escritura) q = q.eq("apto_escritura", "Sí");
  if (f.palabras?.length) {
    const limpio = (w) => w.replace(/[%,()]/g, " ").trim();
    q = q.or(f.palabras.flatMap((w) => [`titulo.ilike.%${limpio(w)}%`, `descripcion.ilike.%${limpio(w)}%`]).join(","));
  }
  if (descartados.length) q = q.not("id", "in", `(${descartados.join(",")})`);

  if (f.orden === "precio") q = q.order("precio", { ascending: true, nullsFirst: false });
  else if (f.orden === "precio_m2") q = q.order("precio_m2", { ascending: true, nullsFirst: false });
  else if (f.orden === "puntaje") q = q.order("puntaje", { ascending: false, nullsFirst: false });
  else if (f.orden === "antiguos") q = q.order("publicado_desde", { ascending: true, nullsFirst: false });
  else q = q.order("primera_vez", { ascending: false });
  return q;
}

export const MAXIMO_MAPA = 2000; // puntos que se dibujan en el mapa
const MAXIMO_CUADRANTE = 6000; // avisos por portal que se revisan dentro del rectángulo del cuadrante
const PAGINA = 1000; // Supabase entrega hasta 1000 filas por pedido

// Trae hasta "maximo" filas de un portal, de a páginas. "crear" arma la consulta de nuevo en cada página.
async function traerPaginas(crear, maximo) {
  const filas = [];
  let count = null;
  while (filas.length < maximo) {
    const pedir = Math.min(PAGINA, maximo - filas.length);
    const r = await crear().order("id").range(filas.length, filas.length + pedir - 1);
    if (r.error) return r;
    count ??= r.count;
    filas.push(...r.data);
    if (r.data.length < pedir) return { data: filas, count: filas.length };
  }
  return { data: filas, count: Math.max(count ?? 0, filas.length) };
}

// Consulta cada portal por separado y los mezcla, para que un portal con muchos
// avisos recién cargados no tape a los demás. Devuelve también el total por portal.
export async function buscarPublicaciones(supabase, f, ubicaciones, limite = 90, { conCoordenadas = false } = {}) {
  const portales = f.portales?.length ? f.portales : PORTALES.map((x) => x.valor);
  const { data: descartes } = await supabase.from("descartes").select("publicacion_id");
  const descartados = (descartes || []).map((d) => d.publicacion_id);

  let incompleto = false; // hay más avisos de los que se trajeron
  const respuestas = await Promise.all(
    portales.map(async (portal) => {
      if (!conCoordenadas && !f.area) return consultaPortal(supabase, f, ubicaciones, portal, descartados).limit(limite);
      const r = await traerPaginas(
        () => consultaPortal(supabase, f, ubicaciones, portal, descartados).not("lat", "is", null),
        f.area ? MAXIMO_CUADRANTE : limite
      );
      if (r.error || !f.area) return r;
      if (r.count > r.data.length) incompleto = true;
      const data = r.data.filter((p) => puntoEnArea(Number(p.lat), Number(p.lng), f.area));
      return { data, count: data.length };
    })
  );
  const totales = {};
  const listas = respuestas.map((r, i) => {
    if (r.error) throw new Error(r.error.message);
    totales[portales[i]] = r.count ?? (r.data || []).length;
    if (totales[portales[i]] > (r.data || []).length) incompleto = true;
    return r.data || [];
  });

  let lista;
  if (["precio", "precio_m2", "puntaje", "antiguos"].includes(f.orden)) {
    const valor = {
      precio: (p) => (p.precio == null ? Infinity : Number(p.precio)),
      precio_m2: (p) => (p.precio_m2 == null ? Infinity : Number(p.precio_m2)),
      puntaje: (p) => -(p.puntaje ?? -1),
      antiguos: (p) => (p.publicado_desde ? new Date(p.publicado_desde).getTime() : Infinity),
    }[f.orden];
    lista = listas.flat().sort((a, b) => valor(a) - valor(b));
  } else {
    // "Más nuevos": se intercalan los portales (uno de cada uno).
    lista = [];
    for (let i = 0; listas.some((l) => i < l.length); i++)
      listas.forEach((l) => { if (i < l.length) lista.push(l[i]); });
  }
  // La misma propiedad publicada varias veces aparece una sola vez (la primera según el orden elegido);
  // la tarjeta avisa cuántas veces está publicada y la ficha las compara.
  if (f.repetidos !== "todos") {
    const vistos = new Set();
    lista = lista.filter((p) => {
      if (!p.grupo_id) return true;
      if (vistos.has(p.grupo_id)) return false;
      vistos.add(p.grupo_id);
      return true;
    });
  }
  if (lista.length > limite) incompleto = true;
  return { lista: lista.slice(0, limite), incompleto, totales, total: Object.values(totales).reduce((a, b) => a + b, 0) };
}

export async function idsSeguidos(supabase) {
  const { data } = await supabase.from("seguimientos").select("publicacion_id");
  return new Set((data || []).map((s) => s.publicacion_id));
}
