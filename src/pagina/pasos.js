// @atlas página.pasos: dónde se nota un cambio, paso a paso, y de qué depende lo que se quiere cambiar
// @atlas: no dibuja nada; tests/pasos.test.mjs lo prueba con Node

// Ocupa el lugar de una marca cuando se pasa por código que no lleva ninguna. Un nombre no lleva espacios.
const FUERA_DEL_MAPA = T.mapa.fuera;
// Una IA no necesita leer más nombres que estos: con ellos ya encuentra los demás en el código.
const EN_UN_ENCARGO = 30;

// ── Dónde se nota y de qué depende ──

/**
 * Dónde se nota: en `pasos`, los lugares de cada paso, cada uno en el primero en que aparece; en `porDonde`,
 * aquello por lo que le llega el cambio: el origen, lugares del paso anterior o código sin marca.
 */
function pasosDesde(origen, marcas) {
  const llamadas = (nombre) => (nombre === null ? [FUERA_DEL_MAPA] : conNombre(marcas, [nombre]));
  const porDonde = new Map(origen.sueltos.length ? [[FUERA_DEL_MAPA, [origen]]] : []);
  const pasos = [[]];
  for (const { nombre, paso, por } of origen.afecta) {
    for (const lugar of llamadas(nombre)) {
      (pasos[paso - 1] ??= []).push(lugar);
      porDonde.set(lugar, paso === 1 ? [origen] : por.flatMap(llamadas));
    }
  }
  return { pasos, porDonde };
}

/** De qué depende: las marcas que, si cambian, llegan hasta aquí en un paso o por código sin marca. */
function apoyosDe(suyas, marcas) {
  const llegaAqui = ({ nombre, paso, por }) => (paso === 1 || por.includes(null))
    && suyas.some((una) => una.nombre === nombre);
  return marcas.filter((otra) => !suyas.includes(otra) && otra.afecta.some(llegaAqui));
}

/** Lo que une unos lugares con el origen: por dónde les llega el cambio y lo que arrastran detrás. */
function tramoDe(lugares, porDonde) {
  const antes = new Set(lugares);
  const despues = new Set(lugares);
  // Lo que se añade a un Set mientras se recorre también se recorre: así se llega hasta el origen.
  for (const lugar of antes) porDonde.get(lugar)?.forEach((una) => antes.add(una));
  // Van en orden de pasos: lo de antes ya está visto.
  for (const [lugar, por] of porDonde) if (por.some((una) => despues.has(una))) despues.add(lugar);
  return new Set([...antes, ...despues]);
}

// ── Cómo se coloca ──

/** Cada paso, en su columna. Si no caben tantas, la última junta todo lo que queda más lejos. */
function enColumnas(pasos, caben) {
  if (pasos.length <= caben) return pasos;
  return [...pasos.slice(0, caben - 1), pasos.slice(caben - 1).flat()];
}

/**
 * Junta por temas los lugares de una columna. Cada uno va a la altura media de aquello por lo que se nota,
 * que suele estar en la columna anterior: así las líneas se cruzan menos. Si empatan, antes el tema mayor.
 */
function enBloques(columna, porDonde, anteriores) {
  const alturas = new Map(anteriores.map((una, i) => [una, i]));
  const altura = (cosas) => cosas.reduce((suma, una) => suma + alturas.get(una), 0) / cosas.length;
  for (const lugar of columna) alturas.set(lugar, altura(porDonde.get(lugar)));
  const enOrden = [...columna].sort((uno, otro) => alturas.get(uno) - alturas.get(otro));
  return [...new Set(columna.map(({ area }) => area))]
    .map((area) => ({ area, lugares: enOrden.filter((lugar) => lugar.area === area) }))
    .sort((uno, otro) => altura(uno.lugares) - altura(otro.lugares)
      || otro.lugares.length - uno.lugares.length);
}

/** Una línea del borde de una tarjeta al de otra, con la punta al final. */
function trazoDe([x, y], [x2, y2]) {
  const medio = (x + x2) / 2;
  const punta = `M${x2 - 6},${y2 - 4}L${x2},${y2}L${x2 - 6},${y2 + 4}`;
  return `M${x},${y}C${medio},${y} ${medio},${y2} ${x2},${y2}${punta}`;
}

// ── Cómo se cuenta ──

/** Por qué sale un lugar en el dibujo: el camino por el que le llega el cambio y a dónde pasa después. */
function porQueSale(lugar, { origen, porDonde, apoyos }) {
  const nombrar = (una) => (una === FUERA_DEL_MAPA ? una : T.cita(una.titulo));
  const por = porDonde.get(lugar) ?? [];
  const siguientes = [...porDonde.keys()].filter((uno) => porDonde.get(uno).includes(lugar));
  // El camino más corto desde el origen; si hay varios iguales, el primero.
  const camino = [lugar];
  while (porDonde.has(camino[0])) camino.unshift(porDonde.get(camino[0])[0]);
  return [
    apoyos.includes(lugar) && T.impacto.siEstoCambia(nombrar(origen)),
    camino.length === 2 && T.impacto.llegaAqui(nombrar(origen)),
    camino.length > 2 && camino.map(nombrar).join(' → '),
    por.length > 1 && T.impacto.tambienPor(juntar(por.slice(1).map(nombrar))),
    siguientes.length > 0 && T.impacto.pasaA(juntar(siguientes.map(nombrar))),
  ].filter(Boolean);
}

/**
 * En una frase, qué pasaría. En el mapa nombra los primeros lugares; en «Conexiones» los cuenta todos juntos,
 * porque el dibujo de debajo ya los separa.
 */
function fraseDeImpacto({ titulo, sueltos, pruebas, seSabe }, pasos, { sinLeer, conNombres, esEjemplo }) {
  const { impacto: di } = T;
  const [directos, ...resto] = conNombres ? pasos : [pasos.flat()];
  const cerca = [
    directos.length && (conNombres ? juntar(directos.map((lugar) => T.cita(lugar.titulo)))
      : contar(directos.length, T.lugares)),
    sueltos.length && contar(sueltos.length, T.trozosFuera),
  ].filter(Boolean);
  if (!cerca.length) return nadaQueEnsenar({ seSabe, pruebas }, sinLeer);
  const lejos = resto.length
    ? di.masLejos(directos.length + sueltos.length === 1, contar(resto.flat().length, T.lugaresMas)) : '';
  const donde = cerca.join(lejos ? di.unionSiSigue : di.union) + lejos;
  const frase = conNombres ? di.seNota(donde) : (esEjemplo ? di.porEjemplo : di.siCambias)(titulo, donde);
  return frase + (seSabe && !sinLeer ? '' : di.quizaMas);
}

/** No haber encontrado nada no es lo mismo que no haber podido mirar, ni que solo lo usen las pruebas. */
function nadaQueEnsenar({ seSabe, pruebas }, sinLeer) {
  if (!seSabe) return T.impacto.noSeSabe;
  const pero = sinLeer > 0 ? T.impacto.sinLeer(contar(sinLeer, T.archivos)) : '';
  return pruebas.length ? T.impacto.soloPruebas(pero) : T.impacto.nada(pero);
}

/** Lo que se copia para la IA: qué se quiere cambiar, qué se decidió y qué hay que revisar en el código. */
function encargoPara({ origen, suyas, pasos: [directos, ...resto], porDonde }, marcas) {
  const { encargo: di } = T;
  const { clase, titulo, descripcion, juntas, sueltos, pruebas, seSabe } = origen;
  const decidido = new Set([origen, ...suyas].flatMap(loDecidido));
  const conJuntas = conNombre(marcas, juntas);
  const usan = sueltos.map(({ elemento, donde }) => (
    elemento ? { nombre: elemento, sitio: donde } : { nombre: donde }));
  return [
    (clase === 'area' ? di.quieroElTema : di.quiero)(titulo, enSuSitio([origen])),
    ...descripcion.slice(0, 1).map(di.queEs),
    clase === 'area' && di.dentro(enSuSitio(suyas)),
    ...[...decidido].map(di.yaDecidi),
    conJuntas.length && di.revisa(enSuSitio(conJuntas)),
    directos.length && di.seNota(enSuSitio(directos)),
    usan.length && di.loUsa(enSuSitio(usan)),
    resto.length && di.masLejos(enSuSitio(resto.flat())),
    pruebas.length && di.pruebas(losPrimeros(pruebas, EN_UN_ENCARGO)),
    porDonde.size ? di.revisaTu : (seSabe ? di.noEncontro : di.noSabe),
    di.final,
  ].filter(Boolean).join('\n');
}

/** Varias cosas con el nombre que tienen para la IA y dónde abrirlas. */
function enSuSitio(cosas) {
  const textos = cosas.map(({ nombre, sitio }) => (sitio ? `${nombre} (${sitio})` : nombre));
  return losPrimeros(textos, EN_UN_ENCARGO);
}
