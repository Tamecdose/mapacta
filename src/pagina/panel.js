// @atlas página.panel: el detalle de lo que se está viendo; es el mismo en las dos pestañas
// @atlas: primero lo que la persona reconoce, qué es y qué decidió, y al final lo técnico

const ENTRADAS_A_LA_VISTA = 3;

const panel = document.getElementById('panel');
const paneles = new Map();

/** Cada vista se escribe una vez: al volver a ella, lo que se dejó abierto sigue abierto. */
function pintarPanel() {
  const clave = direccion(vista);
  if (!paneles.has(clave)) paneles.set(clave, vista.ver ? panelDeConexiones() : panelDelMapa());
  // En el teléfono sube desde abajo al abrir algo. El punto de partida ya se ve: su detalle va debajo.
  const sube = vista.ver ? vista.mira || vista.buscar : clave !== direccion({});
  document.body.classList.toggle('con-panel', Boolean(sube));
  panel.replaceChildren(...paneles.get(clave).filter(Boolean));
  panel.scrollTop = 0;
}

/** En el mapa: lo que está abierto, lo que se busca, una lista de arriba o, si no hay nada, el inicio. */
function panelDelMapa() {
  const clase = ['marca', 'area', 'tarea'].find((una) => vista[una]);
  if (clase) return fichas(clase, vista[clase]);
  if (vista.buscar) return resultados();
  return LISTAS[vista.lista] ? listaEntera(vista.lista) : inicio();
}

/** En «Conexiones»: lo que se busca, lo que se mira del dibujo o, si no, el punto de partida. */
function panelDeConexiones() {
  const { origen } = partida;
  const { buscar: escrito, marca, area, mira } = vista;
  if (escrito) return resultados();
  if ((marca || area) && !loElegido()) return fichas('marca', marca || area);
  if (!origen) return inicio();
  if (mira && mira !== FUERA_DEL_MAPA) return panelDeLoMirado(dibujadosDe(mira));
  if (!mira || !origen.sueltos.length) return fichas(origen.clase, origen.nombre);
  return [cabecera(conMayuscula(FUERA_DEL_MAPA)),
    crear('p.tenue', T.conexiones.queEsFuera(origen.titulo)),
    ...origen.sueltos.map(({ donde, elemento }) => dibujarSitio(donde, elemento))];
}

/** Un tema del dibujo: qué revisar de él y, aparte, de qué depende el origen; o un solo lugar, entero. */
function panelDeLoMirado(mirados) {
  const tema = areaLlamada(vista.mira);
  if (!tema || !mirados.length) return fichas(tema ? 'area' : 'marca', vista.mira);
  const { origen, pasos, apoyos } = partida;
  const los = (lugares) => [
    crearLista(mirados.filter((uno) => lugares.includes(uno)).map((uno) => abrible(uno)))];
  return [cabecera(tema.titulo),
    apartado(T.conexiones.siCambiasRevisa(origen.titulo), los(pasos.flat()), 'conexiones'),
    apartado(T.conexiones.deQueDepende(origen.titulo), los(apoyos))];
}

// ── Sin nada abierto: el inicio, las listas y lo que se busca ──

/** Lo primero que se ve: cómo se usa, lo que espera una respuesta, lo que cambió y lo que pide cuidado. */
function inicio() {
  const comoSeUsa = tareas.length ? T.panel.comoSeUsaConTareas : T.panel.comoSeUsa;
  return [
    cabecera(T.panel.inicio),
    crear('p.tenue', marcas.length ? comoSeUsa : T.panel.sinMarcas),
    ...['dudas', 'cambios', 'avisos'].map(resumenDeLista),
    apartado(T.panel.deLaCarpeta, [
      crearLista(indice.protegidas.map(({ de, decision, rutas }) =>
        crear('li', nombreConEnlace(cosaEscrita(de)), ' ', crear('span.ruta.tenue', rutas.join(', ')),
          ...parrafos([decision]))))], 'decisiones'),
    crear('p.apartado.tenue', `${T.panel.deDondeSale} ${T.firma}.`),
  ];
}

/** Las primeras entradas de una lista y, si hay más, un enlace para verlas todas. */
function resumenDeLista(clave) {
  const { titulo, entradas } = LISTAS[clave];
  return apartado(titulo, [
    crearLista(entradas.slice(0, ENTRADAS_A_LA_VISTA).map(dibujarEntrada)),
    entradas.length > ENTRADAS_A_LA_VISTA
      && crearEnlace('ver-todas', { ver: '', lista: clave }, T.panel.verTodo(totalDe(clave)))], clave);
}

function listaEntera(clave) {
  const { titulo, ayuda, vacia, entradas } = LISTAS[clave];
  const dibujarUna = clave !== 'decisiones' ? dibujarEntrada
    : (cosa) => crear('li', nombreConEnlace(cosa), ...parrafos(cosa.decisiones));
  return [cabecera(titulo), crear('p.tenue', entradas.length ? ayuda : vacia),
    crearLista(entradas.map(dibujarUna))];
}

/** Algo pendiente o que cambió. Abierto, dice qué pasó y, si espera una respuesta, qué contestar. */
function dibujarEntrada(entrada) {
  const { titulo, nombre, donde, frase } = entrada;
  const cosa = nombre && cosaEscrita(nombre);
  return plegable([cosa?.titulo ?? nombre ?? titulo], cosa && notaDe(cosa),
    [crear('span.frase', legible(frase))],
    () => [...explicar(entrada), ...donde.map((lugar) => dibujarSitio(lugar)),
      cosa && crear('p', T.panel.enElMapa, nombreConEnlace(cosa))]);
}

/** Qué dice una entrada, sin repetir lo que ya se leyó más arriba, y qué contestarle a la IA. */
function explicar(entrada, yaLeidas = []) {
  const { cuando, pedir } = entrada;
  return [
    ...sinRepetir(entrada, yaLeidas).flatMap(([rotulo, frases]) =>
      [rotulo && crear('p.tenue', rotulo), ...parrafos(frases)]),
    ...(pedir ? [crear('p.tenue', T.entradas.dile(cuando)), fraseParaCopiar(pedir)] : []),
  ];
}

/** Lo que encontró la búsqueda: arriba, la tarea que quizá se buscaba; debajo, los lugares. */
function resultados() {
  const { halladas, relacionadas } = vista.busqueda;
  return [
    cabecera(T.panel.resultados),
    crear('p.tenue', halladas.length ? T.panel.loMejor : T.panel.nadaCoincide(vista.buscar)),
    ...relacionadas.map((tarea) => crear('p', T.panel.tareaRelacionada, enlaceA(tarea))),
    crearLista(halladas.map(dibujarResultado)),
  ];
}

/**
 * Un resultado, con la frase que más se parece a lo buscado: así se entiende por qué salió. En el mapa se
 * abre ahí mismo; en «Conexiones», pasa a ser el punto de partida.
 */
function dibujarResultado(cosa) {
  const cuanto = (frase) => vista.busqueda.aciertos(normalizar(frase));
  const [frase = enCorto(cosa)] = frasesDe(cosa).sort((una, otra) => cuanto(otra) - cuanto(una));
  if (!vista.ver) return abrible(cosa, frase);
  return crear('li', crearEnlace('resultado', { [cosa.clase]: cosa.nombre }, cosa.titulo), ' ',
    crear('span.tenue', notaDe(cosa)), crear('p.frase', legible(frase)));
}

// ── Algo abierto ──

/** Todo lo que se llama así. Un nombre repetido enseña todos sus lugares: Mapacta no elige. */
function fichas(clase, nombre) {
  const cosas = todo.filter((cosa) => cosa.clase === clase && cosa.nombre === nombre);
  if (!cosas.length) return [cabecera(T.panel.noEsta), crear('p', T.panel.nadaSeLlama(nombre))];
  return cosas.flatMap((cosa) => [
    cabecera(cosa.titulo),
    clase === 'marca' && crear('p.tenue', T.panel.en, nombreConEnlace(areaLlamada(cosa.area))),
    ...detalleDe(cosa),
  ]);
}

/** Todo lo que se sabe de algo, de lo que más importa a lo más técnico. */
function detalleDe(cosa) {
  const { clase, descripcion, lugares = [] } = cosa;
  const siCambia = cosa.afecta && siSeCambia(cosa);
  return [
    ...parrafos(descripcion.filter((frase) => !soloEnumera(frase, lugares))),
    clase === 'marca' && !frasesDe(cosa).length && crear('p', T.panel.sinExplicar),
    // Lo primero que se pregunta de un paso es por qué sale ahí.
    ...(vista.mira ? [siCambia, ...loAnotadoDe(cosa)] : [...loAnotadoDe(cosa), siCambia]),
    apartado(T.panel.pasosDeTarea, [lugares.length > 0
      && crear('ol.entradas.pasos', ...lugares.map(dibujarPaso))]),
    apartado(T.panel.revisaTambien, [crearLista(juntasSinUnir(cosa).map((una) =>
      crear('li', nombreConEnlace(una), crear('p.frase', enCorto(una)))))]),
    clase === 'tarea' ? apartado(T.panel.paraPedirla,
      [fraseParaCopiar(T.panel.quieroLaTarea(cosa.nombre))]) : dondeSeAbre(cosa),
    apartado(T.panel.dentro, [clase === 'area'
      && crearLista(marcasDe(cosa).map((una) => abrible(una)))]),
  ];
}

/** Lo que se decidió sobre algo y lo que sale de ello en las listas de arriba. */
function loAnotadoDe(cosa) {
  const { descripcion, decisiones, heredadas } = cosa;
  const deSuCarpeta = heredadas.flatMap(({ de, decision }) => (
    [...parrafos([decision]), crear('p.tenue', T.panel.vieneDe, nombreConEnlace(cosaEscrita(de)))]));
  const enLaLista = (clave) => LISTAS[clave].entradas.filter((entrada) => hablaDe(entrada, cosa))
    .flatMap((entrada) => explicar(entrada, [...descripcion, ...decisiones]));
  return [
    apartado(LISTAS.decisiones.titulo, parrafos(decisiones), 'decisiones'),
    apartado(T.panel.deSuCarpeta, deSuCarpeta, 'decisiones'),
    ...['dudas', 'cambios', 'avisos'].map((clave) => apartado(LISTAS[clave].titulo, enLaLista(clave), clave)),
  ];
}

/** Qué pasaría si se cambia. En «Conexiones» ya está dibujado: ahí se dice por qué sale en el dibujo. */
function siSeCambia(cosa) {
  const { clase, nombre, pruebas } = cosa;
  if (vista.ver && cosa === partida.origen) {
    return apartado(T.panel.pruebas, pruebas.map((ruta) => dibujarSitio(ruta)));
  }
  const suya = partidaDe(cosa);
  const seguir = (rotulo) => suya.porDonde.size + suya.apoyos.length > 0
    && crearEnlace('boton.seguir', { ver: 'conexiones', [clase]: nombre }, rotulo);
  const porQue = vista.ver ? porQueSale(cosa, partida) : [];
  if (porQue.length) {
    return apartado(T.panel.porQueSale, [...parrafos(porQue), seguir(T.panel.partirDeAqui)], 'conexiones');
  }
  const frase = fraseDeImpacto(cosa, suya.pasos, { sinLeer, conNombres: true });
  // En «Conexiones», lo que se copia está arriba, al lado de la respuesta.
  return apartado(T.panel.siLoCambias, [...parrafos([frase]), seguir(T.panel.verConexiones),
    ...(vista.ver ? [] : dibujarEncargo(suya))], 'conexiones');
}

/** Un paso de una tarea: lo que hay que abrir y, a la vista, lo que se decidió sobre ello. */
function dibujarPaso(lugar) {
  const cosas = cosasDelPaso(lugar).map((cosa) => {
    const decidido = loDecidido(cosa);
    return abrible(cosa, cosa.descripcion[0] ?? '', decidido.length > 0 && crear('span.cuidado',
      crear('strong', LISTAS.decisiones.titulo),
      ...decidido.map((frase) => crear('span', legible(frase)))));
  });
  return crear('li', cosas.length ? crearLista(cosas) : dibujarSitio(lugar.ruta));
}

/** Lo que cambia junto con algo sin que el código los una: lo demás ya lo dice «Si lo cambias». */
function juntasSinUnir({ juntas, afecta = [] }) {
  const yaDichas = afecta.filter(({ paso }) => paso === 1).map(({ nombre }) => nombre);
  return conNombre(marcas, juntas.filter((nombre) => !yaDichas.includes(nombre)));
}

/** Dónde está algo, dónde se explica, si es en otro archivo, y cómo se llama, para nombrárselo a la IA. */
function dondeSeAbre({ clase, nombre, archivo, linea, sitio, elemento, tipo, automatica, rutas, donde }) {
  const enOtroArchivo = donde && !linea && !donde.startsWith(`${archivo}:`);
  // Lo que habla de todo su archivo se abre por la línea en la que está escrito.
  const suyo = linea || enOtroArchivo ? sitio : donde;
  const que = elemento ? `${T.tipos[tipo]} ${elemento}` : T.tipos[tipo];
  return apartado(T.panel.dondeEsta, [
    ...(clase === 'marca' ? [dibujarSitio(suyo, que)] : rutas.map((ruta) => dibujarSitio(ruta))),
    enOtroArchivo && dibujarSitio(donde, T.panel.explicadoAqui),
    donde && !automatica && crear('p.tenue', T.panel.seLlama, crear('span.ruta', nombre))]);
}

// ── Las piezas del panel ──

/** Las entradas de una lista. Sin ninguna, no hay lista. */
const crearLista = (entradas) => (entradas.length ? crear('ul.entradas', ...entradas) : '');

function cabecera(titulo) {
  const encabezado = crear('h2', titulo);
  encabezado.tabIndex = -1;
  const atras = vistaDeAtras(vista);
  const cierra = direccion(atras) === direccion({ ver: '' }) ? T.panel.cerrar : T.panel.volver;
  const alMapa = vista.ver && !atras.ver;
  return crear('div.cabecera', encabezado,
    direccion(vista) !== direccion(atras) && crearEnlace('', atras, alMapa ? T.panel.verEnElMapa : cierra));
}

/** Una parte del panel con su título y, si lo tiene, su signo. Si no hay nada que decir, no sale. */
function apartado(titulo, contenido, icono) {
  const lleno = contenido.filter(Boolean);
  if (!lleno.length) return '';
  return crear('section.apartado', crear('h3', icono && dibujarIcono(icono), titulo), ...lleno);
}

/** Un título que se abre ahí mismo. Lo de dentro se escribe al abrirlo: una lista puede tener cientos. */
function plegable(titulo, nota, cerrado, detalle) {
  const hoja = crear('details.entrada', crear('summary', crear('strong', ...titulo),
    nota && crear('span.tenue', nota), ...cerrado));
  hoja.addEventListener('toggle', () => hoja.append(...detalle().filter(Boolean)), { once: true });
  return crear('li', hoja);
}

function abrible(cosa, frase = enCorto(cosa), cuidado = '') {
  return plegable([cosa.titulo, ...senalesDe(cosa)], notaDe(cosa),
    [frase && crear('span.frase', legible(frase)), cuidado], () => detalleDe(cosa));
}

/** De qué área es una marca, si no se está viendo ya esa área. */
function notaDe({ clase, area }) {
  return clase === 'marca' && ![vista.area, vista.mira].includes(area) ? areaLlamada(area).titulo : '';
}

/**
 * Un enlace a algo. Conserva la tarea, la búsqueda o la lista desde la que se abre; en «Conexiones», si ya
 * sale en el dibujo, se mira ahí mismo.
 */
function enlaceA({ clase, nombre, titulo }) {
  if (vista.ver && dibujadosDe(nombre).length) return crearEnlace('', sinDejarElOrigen(nombre), titulo);
  const enElMapa = clase === 'tarea' ? { ver: '' } : contextoDe(vista);
  return crearEnlace('', { ...enElMapa, [clase]: nombre }, titulo);
}

function nombreConEnlace(cosa) {
  if (cosa.clase === 'proyecto') return crear('strong', cosa.titulo);
  return crear('span', enlaceA(cosa), ' ', crear('span.tenue', notaDe(cosa)));
}

/** «src/ajustes.ts:3» se lee mejor como archivo y línea. */
function dibujarSitio(lugar, nota) {
  const [, archivo, linea] = /^(.*):(\d+)$/.exec(lugar) ?? [lugar, lugar];
  return crear('p', crear('span.ruta', archivo), linea && T.panel.linea(linea),
    nota && crear('span.tenue', ` (${nota})`));
}

/** Una frase para la IA, a la vista y con su botón. */
function fraseParaCopiar(frase) {
  return crear('p.para-copiar', crear('span', frase),
    ...dibujarBotonDeCopiar(frase, T.panel.copiar, T.panel.copiado));
}

const parrafos = (frases) => frases.map((frase) => crear('p', legible(frase)));
