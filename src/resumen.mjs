// @atlas salidas.resumen: convierte el índice en MAPACTA.md, lo primero que lee otra IA; no lee el código

import { fichasDe } from './indice.mjs';
import { papelDelNombre, PROYECTO, sinPrefijo } from './marcas.mjs';
import { enUnaLinea, leerTexto, recortar, T } from './textos.mjs';

const LARGO_DE_FRASE_EN_EL_MAPA = 160;
const LUGARES_A_LA_VISTA = 8;

// ── Lo que usan los demás archivos ──

/** Devuelve el texto Markdown de MAPACTA.md para un índice. */
export function escribirResumen(indice) {
  const { protegidas, zonas } = indice;
  const { resumen: di } = T;
  const fichas = fichasDe(indice).map((ficha) => sinLoProtegido(ficha, protegidas));
  const { proyecto = [], zona = [], lugar = [] } = Object.groupBy(fichas, deQueHabla);
  const partes = [
    ...encabezado(indice),
    seccion(di.comoSeguir, [leerTexto(`idiomas/${T.idioma}/regla.md`).trim()]),
    seccion(di.avisos, indice.avisos.map(lineaDeAviso), di.comoSeCorrige),
    seccion(di.cambios, cambios(indice.cambios)),
    seccion(di.delProyecto, proyecto.flatMap(reglaDelProyecto)),
    seccion(di.deUnaZona, zona.flatMap((ficha) => reglaDeZona(ficha, zonas))),
    seccion(di.protegidas, protegidas.map(rutaProtegida)),
    seccion(di.decisiones, lugar.flatMap((ficha) => (
      conFrases(enSuLugar(ficha.nombre, ubicacionDe(ficha)), ficha.decisiones)))),
    seccion(di.dudas, fichas.flatMap((ficha) => (
      conFrases(enSuLugar(ficha.nombre, ficha.donde), ficha.dudas))), di.comoSeConfirma),
    seccion(di.tareas, tareas(indice)),
    seccion(di.mapa, mapa(indice), comoSeLee(indice.sinAnalizar), '\n\n'),
  ];
  return `${partes.filter(Boolean).join('\n\n')}\n`;
}

// ── Lo primero que se lee ──

/** Qué es el proyecto y qué hacer con este archivo, para una IA que no tiene Mapacta instalado. */
function encabezado({ proyecto, revision }) {
  return [
    `# ${escapar(proyecto.nombre)}`,
    // Va antes de la descripción: guardar.mjs busca la firma al principio.
    T.resumen.encabezado(T.firma, codigo(revision)),
    citas(proyecto.descripcion),
  ];
}

/** Un apartado con su explicación, o nada si no tiene ninguna línea. */
function seccion(titulo, lineas, explicacion, union = '\n') {
  if (!lineas.length) return '';
  return [`## ${titulo}`, explicacion, lineas.join(union)].filter(Boolean).join('\n\n');
}

function lineaDeAviso({ texto, lugares, cita: marca }) {
  return enFila('-', escapar(texto), `(${codigos(lugares)})`, marca && T.resumen.marca(cita(marca)));
}

/** Lo que cambió desde la última vez: las decisiones, una a una, y el código, en una sola línea. */
function cambios(lista) {
  const deDecisiones = lista.filter(({ antes }) => antes.length).map(({ marca, donde, antes, ahora }) => (
    `- ${enSuLugar(marca, donde)}: ${T.resumen.antesYAhora(citas(antes), citas(ahora))}`));
  const deCodigo = codigos(lista.filter(({ antes }) => !antes.length).map(({ marca }) => marca));
  return [...deDecisiones, deCodigo && `- ${T.resumen.cambioElCodigo(deCodigo)}`].filter(Boolean);
}

// ── Reglas, decisiones y dudas ──

/** Cada decisión se escribe una sola vez: las que protegen una ruta salen en «Rutas protegidas». */
function sinLoProtegido(ficha, protegidas) {
  const { nombre, decisiones } = ficha;
  const sale = (frase) => protegidas.some(({ de, decision }) => de === nombre && decision === frase);
  return { ...ficha, decisiones: decisiones.filter((frase) => !sale(frase)) };
}

/** De qué habla una ficha: de todo el proyecto, de una zona o de un lugar. */
function deQueHabla({ tipo, nombre }) {
  if (tipo !== PROYECTO) return 'lugar';
  return papelDelNombre(nombre) === 'zona' ? 'zona' : PROYECTO;
}

function reglaDelProyecto({ nombre, donde, decisiones }) {
  if (papelDelNombre(nombre) !== PROYECTO) return conFrases(enSuLugar(nombre, donde), decisiones);
  return decisiones.map((decision) => `- ${cita(decision)}`);
}

/** Las decisiones de una zona, con las áreas de las que hablan. */
function reglaDeZona(ficha, zonas) {
  const nombre = sinPrefijo(ficha);
  const zona = zonas.find((una) => una.nombre === nombre);
  const cuales = zona ? ` (${codigos(zona.areas)})` : '';
  return conFrases(`${T.resumen.zona(codigo(nombre))}${cuales}`, ficha.decisiones);
}

function rutaProtegida({ de, decision, rutas }) {
  return `- ${codigos(rutas)}: ${cita(decision)} (${codigo(de)})`;
}

// ── Tareas ──

function tareas({ tareas: lista, marcas }) {
  return lista.flatMap(({ nombre, descripcion, lugares }) => [
    [`- **${escapar(nombre)}**`, citas(descripcion)].filter(Boolean).join(': '),
    ...lugares.map((lugar, i) => `    ${i + 1}. ${pasoDeTarea(lugar, marcas)}`),
  ]);
}

function pasoDeTarea({ marca, ruta }, marcas) {
  if (ruta) return codigo(ruta);
  const suyas = marcas.filter(({ nombre }) => nombre === marca);
  return T.resumen.paso(codigo(marca), suyas.map((una) => codigo(ubicacionDe(una))).join(` ${T.y('')} `));
}

// ── Mapa ──

/** Todas las marcas por zona y área, en una línea cada una. */
function mapa({ zonas, areas, marcas }) {
  const hayZonas = zonas.some(({ nombre }) => nombre);
  const escribirArea = (nombre) => [
    tituloDeArea(areas.find((una) => una.nombre === nombre)),
    ...marcas.filter(({ area }) => area === nombre).map(lineaDeMarca),
  ].join('\n');
  return zonas.flatMap((zona) => (
    [hayZonas && `### ${escapar(zona.nombre ?? T.resumen.sinZona)}`, ...zona.areas.map(escribirArea)]))
    .filter(Boolean);
}

/** Qué dice la flecha y qué no dice: que falte no es lo mismo que «nadie lo usa». */
function comoSeLee(sinAnalizar) {
  return T.resumen.comoSeLee + (sinAnalizar.length ? T.resumen.sinLeer(primeros(sinAnalizar)) : '');
}

function tituloDeArea(area) {
  const { nombre, rutas, descripcion } = area;
  return enFila(`**${escapar(nombre ?? T.resumen.sinArea)}**`, codigos(rutas), enBreve(descripcion), senales(area));
}

/** Una marca automática ya lleva el archivo en el nombre: solo se escribe su lugar. */
function lineaDeMarca(marca) {
  const { nombre, automatica, descripcion, tipo, elemento } = marca;
  return enFila(
    '-',
    !automatica && codigo(nombre),
    `${codigo(ubicacionDe(marca))}:`,
    enBreve(descripcion) || enFila(T.tipos[tipo], elemento && codigo(elemento)),
    senales(marca),
    dondeSeNota(marca),
  );
}

/** Dice qué más hay de este lugar en los apartados de arriba, sin repetir el texto. */
function senales({ decisiones, dudas, heredadas }) {
  const hay = [
    decisiones.length && T.resumen.decision,
    dudas.length && T.resumen.porConfirmar,
    heredadas?.length && T.resumen.rutaProtegida,
  ].filter(Boolean);
  return hay.length && `[${hay.join(', ')}]`;
}

/** Lo que está cerca: las marcas, por su nombre, y el código sin marca que lo usa, por su lugar. */
function dondeSeNota({ afecta, sueltos }) {
  const marcas = afecta.filter(({ paso }) => paso === 1).map(({ nombre }) => nombre);
  const lugares = [...marcas, ...sueltos.map(({ donde }) => donde)];
  return lugares.length && T.resumen.seNota(primeros(lugares));
}

/** Los primeros de una lista y cuántos quedan: nunca se calla que hay más. */
function primeros(lugares) {
  const resto = lugares.length - LUGARES_A_LA_VISTA;
  const visibles = codigos(lugares.slice(0, LUGARES_A_LA_VISTA));
  return resto > 0 ? `${visibles} ${T.yMas(resto)}` : visibles;
}

// ── Piezas de una línea ──

/** Junta con espacios las partes que haya. */
const enFila = (...partes) => partes.filter(Boolean).join(' ');

const enSuLugar = (nombre, lugar) => `${codigo(nombre)} (${codigo(lugar)})`;

/** Una línea con todas las frases, o ninguna línea si no las hay. */
const conFrases = (quien, frases) => (frases.length ? [`- ${quien}: ${citas(frases)}`] : []);

/** La línea del elemento o el archivo del que habla una marca; lo que no es de ninguno, donde se escribió. */
function ubicacionDe({ archivo, linea, donde, tipo }) {
  if (!archivo || tipo === PROYECTO) return donde;
  return linea ? `${archivo}:${linea}` : archivo;
}

// ── Texto que viene del proyecto ──

/** La primera frase de una descripción, cortada si es muy larga. */
function enBreve([texto]) {
  if (!texto) return '';
  const [frase] = enUnaLinea(texto).split(/(?<=\.) (?=\p{Lu})/u);
  return cita(recortar(frase, LARGO_DE_FRASE_EN_EL_MAPA));
}

/** Frases del proyecto, entre comillas. */
const citas = (frases) => frases.map(cita).join(' ');
const cita = (texto) => T.cita(escapar(texto));

/** Deja un texto ajeno en una línea y sin nada que Markdown o HTML interpreten. */
function escapar(texto) {
  return enUnaLinea(texto)
    .replace(/[\\`*[\]<>#|~]|&(?=#?\w+;)/g, '\\$&')
    .replace(/(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu, '\\_');
}

/** Nombres o rutas, como código. */
const codigos = (textos) => textos.map(codigo).join(', ');
const codigo = (texto) => `\`${enUnaLinea(texto).replaceAll('`', "'")}\``;
