// @atlas página.conexiones: la pestaña «Conexiones»: de qué depende algo, el propio algo y dónde se nota
// @atlas: el punto de partida no se va nunca; cada columna es un paso, y en ella solo sale lo nuevo
// @atlas!: va en su propia pestaña, no se solapa aunque haya muchas conexiones y se ve entera

// Una columna por título, y la última junta todo lo que queda más lejos.
const { pasos: TITULOS_DE_PASO } = T.conexiones;
// Más estrecha, una columna parte los nombres. Cuenta también el hueco que le deja estilos.css a sus líneas.
const ANCHO_DE_PASO = 184;
// Cuántos lugares enseña cada tema y con cuánto aire: vale lo primero con lo que todo cabe, así que se quita
// aire antes de esconder un nombre. En el teléfono se baja, y no hace falta apretar.
const TAMANOS = [
  [Infinity, 'amplio'],
  ...[Infinity, 6, 4, 3, 2, 1].flatMap((tope) => [[tope, ''], [tope, 'juntos']]),
  [0, 'juntos'],
  [0, 'renglones'],
];
const TAMANOS_EN_EL_TELEFONO = [[5, '']];

const conexiones = document.getElementById('conexiones');
const resumen = document.getElementById('resumen');
const hilos = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
hilos.setAttribute('aria-hidden', 'true');
// La misma medida con la que cambia estilos.css.
const enElTelefono = matchMedia('(max-width: 1099.98px), print');
// Dónde quedó dibujado cada lugar: a la izquierda, de lo que depende; en `tarjetas`, todo lo demás, porque
// un lugar puede estar en los dos lados. Los que no caben están en la línea que los cuenta.
const tarjetas = new Map();
const aLaIzquierda = new Map();
// Lo que se quiere cambiar, sus marcas, dónde se nota y de qué depende. Se conserva al pasar por el mapa.
let partida = {};
// De qué se partió antes, para poder volver.
const anteriores = [];

/** Dibuja la pestaña entera. */
function pintarConexiones() {
  const origen = loElegido() ?? unEjemplo();
  resumen.hidden = !origen;
  if (!origen) {
    conexiones.replaceChildren(crear('p.tenue', T.conexiones.nada));
    return;
  }
  recordarDeDondeSeViene(origen);
  partida = partidaDe(origen);
  // La respuesta va antes: según lo que ocupe, queda más o menos sitio para el dibujo.
  pintarResumen();
  dibujarConAire();
  iluminarLoMirado();
  // Las líneas van al final: miden dónde quedó cada tarjeta y siguen a las encendidas.
  tenderHilos();
}

/** Coloca las columnas con el mayor aire con el que quepan. */
function dibujarConAire() {
  const cabe = (enElTelefono.matches ? TAMANOS_EN_EL_TELEFONO : TAMANOS).some(([tope, aire]) => {
    tarjetas.clear();
    aLaIzquierda.clear();
    conexiones.dataset.aire = aire;
    conexiones.replaceChildren(hilos, ...dibujarColumnas(tope));
    return conexiones.scrollHeight <= conexiones.clientHeight;
  });
  // Si ni así cabe hay que bajar: se empieza por arriba, donde queda el punto de partida.
  if (!cabe) conexiones.dataset.aire = 'renglones desde-arriba';
}

// ── El punto de partida ──

/** Todo lo que hace falta para dibujar un punto de partida. Si nadie lo eligió, es un ejemplo. */
function partidaDe(origen) {
  const suyas = marcasDe(origen);
  return { origen, suyas, esEjemplo: origen !== loElegido(), ...pasosDesde(origen, marcas),
    apoyos: apoyosDe(suyas, marcas) };
}

/** De qué partir si no se eligió nada: lo que mejor coincide con lo escrito o, si no, lo que más se nota. */
function unEjemplo() {
  return vista.busqueda.halladas[0]
    ?? [...marcas].sort((una, otra) => otra.afecta.length - una.afecta.length)[0];
}

/** Al partir de otro sitio se guarda el de antes; si es justo ese al que se vuelve, se olvida. */
function recordarDeDondeSeViene(origen) {
  const { origen: previo, esEjemplo } = partida;
  if (!previo || esEjemplo || previo === origen) return;
  if (anteriores.at(-1) === origen) anteriores.pop();
  else anteriores.push(previo);
}

/** Mirar algo sin dejar el punto de partida. */
function sinDejarElOrigen(mira) {
  const { clase, nombre } = partida.origen;
  return { [clase]: nombre, mira, actual: mira && mira === vista.mira };
}

/** Lo que sale en el dibujo con ese nombre: un lugar, los de un tema o nada. */
function dibujadosDe(buscado) {
  const { pasos = [], apoyos = [] } = partida;
  const dibujados = new Set([...pasos.flat(), ...apoyos]);
  return [...dibujados].filter(({ nombre, area }) => [nombre, area].includes(buscado));
}

/** La respuesta en una frase, entre la vuelta atrás y lo que se le pide a la IA. Un ejemplo no pide nada. */
function pintarResumen() {
  const { origen, pasos, esEjemplo } = partida;
  const previo = anteriores.at(-1);
  resumen.replaceChildren(...[
    previo && crearEnlace('boton.volver', { [previo.clase]: previo.nombre },
      crear('span.oculto', T.conexiones.volverA), crear('span.nombre', previo.titulo)),
    crear('p', fraseDeImpacto(origen, pasos, { sinLeer, esEjemplo })),
    ...(esEjemplo ? [] : dibujarEncargo(partida)),
  ].filter(Boolean));
}

/** El botón que copia todo lo que la IA necesita saber para cambiar algo. */
function dibujarEncargo(una) {
  return dibujarBotonDeCopiar(encargoPara(una, marcas), T.conexiones.copiar, T.conexiones.copiado);
}

// ── Las columnas ──

/** De izquierda a derecha. En el teléfono, primero lo que se quiere cambiar y al final de qué depende. */
function dibujarColumnas(tope) {
  const dependeDe = dibujarApoyos(tope);
  const loDemas = [dibujarOrigen(), ...dibujarPasos(tope)];
  const columnas = (enElTelefono.matches ? [...loDemas, dependeDe] : [dependeDe, ...loDemas]).filter(Boolean);
  // Con menos columnas, las líneas tienen más sitio.
  conexiones.style.setProperty('--huecos', Math.max(1, columnas.length - 1));
  return columnas;
}

/** De qué depende, en una sola columna. */
function dibujarApoyos(tope) {
  const { origen, apoyos } = partida;
  const porDonde = new Map(apoyos.map((lugar) => [lugar, [origen]]));
  const bloques = enBloques(apoyos, porDonde, [origen])
    .map((bloque) => dibujarTema(bloque, tope, porDonde, aLaIzquierda));
  return dibujarColumna('', T.conexiones.dependeDe, bloques, apoyos.length);
}

/** La tarjeta de lo que se quiere cambiar. */
function dibujarOrigen() {
  const { origen, suyas, esEjemplo } = partida;
  const esTema = origen.clase === 'area';
  const tema = esTema ? contar(suyas.length, T.lugares) : areaLlamada(origen.area).titulo;
  const tarjeta = crearEnlace('origen', sinDejarElOrigen(''),
    crear('span.tema', dibujarSello(esTema ? origen.nombre : origen.area), tema),
    crear('strong', origen.titulo, ...senalesDe(origen)), crear('span.frase', enCorto(origen)));
  tarjetas.set(origen, tarjeta);
  return dibujarColumna('partida', esEjemplo ? T.conexiones.porEjemplo : T.conexiones.quieresCambiar, [tarjeta]);
}

/** Dónde se nota, un paso por columna. El código sin marca va en la primera, aunque no haya nada más. */
function dibujarPasos(tope) {
  const { origen, pasos, porDonde } = partida;
  const columnas = enColumnas(pasos, cuantosPasosCaben());
  let anterior = [origen];
  return columnas.map((columna, i) => {
    const temas = enBloques(columna, porDonde, anterior);
    anterior = [...temas.flatMap(({ lugares }) => lugares), FUERA_DEL_MAPA];
    const bloques = temas.map((tema) => dibujarTema(tema, tope, porDonde, tarjetas));
    const sueltos = i === 0 ? origen.sueltos : [];
    if (sueltos.length) bloques.push(dibujarFueraDelMapa(sueltos, tope));
    const juntaVarios = i === columnas.length - 1 && columnas.length < pasos.length;
    return dibujarColumna('se-nota', TITULOS_DE_PASO.at(juntaVarios ? -1 : i), bloques,
      columna.length + sueltos.length);
  });
}

/** Cuántos pasos caben al lado del punto de partida: al menos dos, para separar lo directo de lo demás. */
function cuantosPasosCaben() {
  if (enElTelefono.matches) return TITULOS_DE_PASO.length;
  const libres = Math.floor(conexiones.clientWidth / ANCHO_DE_PASO) - (partida.apoyos.length ? 2 : 1);
  return Math.min(Math.max(libres, 2), TITULOS_DE_PASO.length);
}

/** Una columna con su título y, si se cuentan, cuántos lugares tiene. Sin nada dentro, no sale. */
function dibujarColumna(clase, titulo, bloques, cuantos) {
  return bloques.length > 0 && crear(`section.columna.${clase}`,
    crear('h2', titulo, cuantos && crear('span.cuantos', String(cuantos))), crear('div.bloques', ...bloques));
}

/** Un tema con sus lugares. En `dibujados` apunta dónde quedó cada uno. */
function dibujarTema({ area, lugares }, tope, porDonde, dibujados) {
  const tema = areaLlamada(area);
  const total = marcasDe(tema).length;
  const cuantos = dibujarCuantos(T.conexiones.cuantosDe(lugares.length, total),
    T.conexiones.cuantosDelTema(lugares.length, total, tema.titulo));
  const bloque = dibujarBloque(tonoDe(area), area, tope,
    [dibujarSello(area), crear('span.nombre', tema.titulo), cuantos],
    lugares.map((lugar) => dibujarLugar(lugar, porDonde.get(lugar))), lugares.map(({ titulo }) => titulo));
  // Su fila va detrás del título. El que no cabe está en lo último: la línea que los cuenta o el título.
  lugares.forEach((lugar, i) => dibujados.set(lugar, bloque.children[i + 1] ?? bloque.lastChild));
  return bloque;
}

/** Un lugar y por dónde le llega el cambio. Como ya lo dicen las líneas, solo se ve donde no las hay. */
function dibujarLugar(lugar, por) {
  const porDonde = !por.includes(partida.origen)
    && crear('span.por.oculto', T.conexiones.por(juntar(por.map((una) => una.titulo ?? una))));
  return crearEnlace('lugar', sinDejarElOrigen(lugar.nombre),
    crear('span.nombre', lugar.titulo, ...senalesDe(lugar), porDonde));
}

/** El código que lo usa y que no lleva ninguna marca: es lo más fácil de olvidar. */
function dibujarFueraDelMapa(sueltos, tope) {
  const nombres = sueltos.map(comoSeLlama);
  const bloque = dibujarBloque('fuera', FUERA_DEL_MAPA, tope,
    [crear('span.nombre', conMayuscula(FUERA_DEL_MAPA)), crear('span.cuantos', String(sueltos.length))],
    nombres.map((nombre) => crearEnlace('lugar', sinDejarElOrigen(FUERA_DEL_MAPA), nombre)), nombres);
  tarjetas.set(FUERA_DEL_MAPA, bloque.firstChild);
  return bloque;
}

/**
 * Un bloque: su título, las filas que caben y una línea que cuenta las demás; si no cabe ninguna, los nombres
 * van seguidos debajo del título. `mira` es lo que enseña entero el panel al pulsarlo.
 */
function dibujarBloque(clase, mira, tope, titulo, filas, nombres) {
  // Una sola no se esconde: contarla ocuparía lo mismo.
  const visibles = tope > 0 && filas.length === tope + 1 ? filas : filas.slice(0, tope);
  const faltan = filas.length - visibles.length;
  return crear(`article.bloque.${clase}`,
    crearEnlace(`tema.${clase}`, sinDejarElOrigen(mira), ...titulo,
      !tope && crear('span.frase', nombres.join(', '))),
    ...visibles,
    tope > 0 && faltan > 0 && crearEnlace('faltan', sinDejarElOrigen(mira), T.yMas(faltan)));
}

// ── Lo que se mira y las líneas ──

/** Enciende lo que se mira, por dónde le llega el cambio y a dónde pasa. Lo demás queda apagado. */
function iluminarLoMirado() {
  // El código sin marca no es ningún lugar: en `tarjetas` está con el mismo nombre que en la dirección.
  const mirados = tarjetas.has(vista.mira) ? [vista.mira] : dibujadosDe(vista.mira);
  const tramo = mirados.length ? [partida.origen, ...tramoDe(mirados, partida.porDonde)] : [];
  conexiones.classList.toggle('con-eleccion', tramo.length > 0);
  const encender = (dibujados, lugares) => lugares.forEach((lugar) => (
    dibujados.get(lugar)?.classList.add('encendida')));
  encender(tarjetas, tramo);
  encender(aLaIzquierda, mirados);
}

/** Una línea por cada «puede notarse en» que pasa de una columna a la siguiente; las encendidas, encima. */
function tenderHilos() {
  const { origen, porDonde, apoyos } = partida;
  const uniones = [
    ...apoyos.map((lugar) => [aLaIzquierda.get(lugar), tarjetas.get(origen), '']),
    ...[...porDonde].flatMap(([lugar, por]) => (
      por.map((una) => [tarjetas.get(una), tarjetas.get(lugar), 'se-nota']))),
  ].filter(([desde, hasta]) => desde.closest('.columna') !== hasta.closest('.columna'));
  // Varios lugares de una misma línea «y 5 más» darían el mismo trazo.
  const trazos = new Map(uniones.map(([desde, hasta, clase]) => {
    const encendida = desde.matches('.encendida') && hasta.matches('.encendida');
    return [trazoDe(borde(desde, 'right'), borde(hasta, 'left')), encendida ? 'encendida' : clase];
  }));
  const encima = ([, clase]) => Number(clase === 'encendida');
  hilos.replaceChildren(...[...trazos].sort((uno, otro) => encima(uno) - encima(otro)).map(dibujarHilo));
}

function dibujarHilo([trazo, clase]) {
  const hilo = document.createElementNS(hilos.namespaceURI, 'path');
  hilo.setAttribute('d', trazo);
  hilo.setAttribute('class', clase);
  return hilo;
}

/**
 * El punto del que sale o al que llega una línea: en el borde del bloque, a la altura del lugar. Si el bloque
 * solo tiene uno, en su centro: así va más recta. La punta se queda un poco antes, para que se vea.
 */
function borde(tarjeta, lado) {
  const { left, top } = hilos.getBoundingClientRect();
  const bloque = tarjeta.closest('.bloque') ?? tarjeta;
  const altura = bloque.querySelectorAll('.lugar').length === 1 ? bloque : tarjeta;
  const { [lado]: orilla } = bloque.getBoundingClientRect();
  const { top: arriba, bottom: abajo } = altura.getBoundingClientRect();
  return [Math.round(orilla - left) - (lado === 'left' ? 3 : 0), Math.round((arriba + abajo) / 2 - top)];
}
