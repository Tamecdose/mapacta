// @atlas lector.marcas: entiende lo que dice una línea @atlas; no abre archivos
// @atlas: cómo se escribe una marca se sabe solo aquí; los signos de comentario, también en lector.código
// @atlas: sus palabras valen en todos los idiomas a la vez; las trae cada uno en src/idiomas/

import { IDIOMAS } from './textos.mjs';

// Un nombre son palabras unidas por puntos. La primera lleva alguna letra: «3.5» no es un nombre.
const PALABRA = String.raw`[\p{L}\p{M}\p{N}_]+(?:-[\p{L}\p{M}\p{N}_]+)*`;
const NOMBRE = String.raw`(?=[\p{N}_-]*\p{L})${PALABRA}(?:\.${PALABRA})*`;
const NOMBRE_CON_AREA = new RegExp(String.raw`^${NOMBRE}$`, 'u');

// Si la palabra sigue, no es una marca: @atlasito, @atlas/x, @atlas-kit.
const MARCA = /^@atlas(?![\p{L}\p{N}_/.-])\s*([!?]?)\s*(.*)/iu;
// La misma regla, en una línea que parece una marca aunque empiece por un signo que Mapacta no conoce.
export const PARECE_MARCA = /^(?:"""|'''|[^\p{L}\p{N}_'"`\n])*@atlas(?![\p{L}\p{N}_/.-])/gimu;
// Un archivo que no nombra a Mapacta ni se analiza. Con un punto detrás también lo nombra: «mira @atlas.».
export const NOMBRA_ATLAS = /@atlas(?![\p{L}\p{N}_/-])/iu;

const BIEN_ESCRITA = new RegExp(String.raw`^@atlas[!?]?(?:\s+(?:id=)?${NOMBRE})?(?::|$)`, 'u');
// Detrás del nombre van dos puntos. Un guion, un igual o un espacio también se entienden, y se corrigen.
const CON_NOMBRE = new RegExp(
  String.raw`^(?:id=)?(${NOMBRE})([!?]?)(?:\s*(:)|\s*[–—=-]+(?=\s)|\s|$)\s*(.*)`, 'u');

// Los cinco signos de comentario que se entienden y el asterisco que llevan dentro los comentarios largos.
const ABRE = /^(?:\/\/+|\/\*+|\*+(?!\/)|<!--|#+|--)!?\s*/;
const CIERRA = /\s*(?:\*\/|-->)$/;

const DIRECCION_WEB = /\w+:\/\/\S+/g;
const PIEZA = /[\p{L}\p{M}\p{N}_./@$+[\]-]+/gu;

// Lo que habla de todo el proyecto: es un papel, como `tarea` y `zona`, y también el tipo de sus fichas.
export const PROYECTO = 'proyecto';
const enTodos = (palabra) => `(?:${Object.values(IDIOMAS).map(({ palabras }) => palabras[palabra]).join('|')})`;
// Lo que nombra una marca de un .md cuando no es un lugar.
const PAPELES = {
  [PROYECTO]: new RegExp(`^${enTodos('proyecto')}$`),
  tarea: new RegExp(String.raw`^${enTodos('tarea')}\..`),
  zona: new RegExp(String.raw`^${enTodos('zona')}\..`),
};
// Separa «reservas, avisos y pagos», y también «src/a, src/b, and src/c».
const ENTRE_LUGARES = new RegExp(String.raw`\s*[,;]\s*(?:${enTodos('y')}\s+)?|\s+${enTodos('y')}\s+`);

// ── Lo que usan los demás archivos ──

/** Las marcas que hay en un comentario de un texto, cada una con la línea en la que está. */
export function marcasEnComentario(texto, desde, hasta) {
  return texto.slice(desde, hasta).split('\n').flatMap((parte, i) => {
    const cruda = parte.trim();
    const marca = leerMarca(cruda.replace(ABRE, '').replace(CIERRA, ''));
    return marca ? [{ linea: texto.slice(0, desde).split('\n').length + i, cruda, ...marca }] : [];
  });
}

/** Una marca ya sin signos de comentario, o null si no lo es. Si está mal escrita, trae su corrección. */
export function leerMarca(texto) {
  const limpio = texto.normalize('NFC').trim();
  const partes = limpio.match(MARCA);
  if (!partes) return null;
  const marca = separarNombre(partes[1], partes[2]);
  const problema = problemaDe(marca, limpio);
  return { ...marca, problema, correccion: problema === 'mal-escrita' ? escribirMarca(marca) : null };
}

/** Las piezas de una frase que podrían nombrar otra marca, una carpeta o un archivo, en orden. */
export function piezasDe(texto) {
  const piezas = texto.replace(DIRECCION_WEB, ' ').match(PIEZA) ?? [];
  return piezas
    .map((pieza) => pieza.replace(/[.-]+$/, '').replace(/^\.\//, ''))
    .filter((pieza) => /[./]/.test(pieza) && /[\p{L}\p{N}]/u.test(pieza));
}

/** Dice si una pieza tiene la forma del nombre de una marca: `reservas.cupo`. */
export function esNombreDeMarca(pieza) {
  return NOMBRE_CON_AREA.test(pieza);
}

/** Separa una frase de las rutas de su paréntesis final: «no se toca (src/pagos/)». */
export function separarRutas(texto, esRuta) {
  const [, frase, dentro] = texto.match(/^(.*\S)\s*\(([^()]+)\)\.?$/s) ?? [];
  const rutas = dentro?.split(ENTRE_LUGARES) ?? [];
  return rutas.length && rutas.every(esRuta) ? { frase, rutas } : { frase: texto, rutas: [] };
}

/** En un .md, `tarea.x` y `zona.x` son otra cosa, y `proyecto` habla siempre de todo el proyecto. */
export const papelDelNombre = (nombre) => Object.keys(PAPELES).find((papel) => PAPELES[papel].test(nombre));

/** El nombre de una tarea o de una zona, sin lo que dice que lo es. */
export const sinPrefijo = ({ nombre }) => nombre.slice(nombre.indexOf('.') + 1);

/** Una zona enumera sus áreas en su primera línea; debajo van sus decisiones. */
export function areasNombradas({ lineas: [{ frase }] }) {
  return [...new Set(frase.replace(/\.$/, '').split(ENTRE_LUGARES).filter(Boolean))];
}

// ── Piezas internas ──

/** Lo que va detrás del signo: un nombre con su texto, o solo un texto si continúa la línea de arriba. */
function separarNombre(signo, resto) {
  if (resto.startsWith(':')) return { signo, nombre: null, texto: resto.slice(1).trim(), sigue: true };
  const [, nombre, signoDetras, dosPuntos, texto] = resto.match(CON_NOMBRE) ?? [];
  // Sin dos puntos, una palabra suelta es el principio de una frase y no un nombre.
  const seEntiende = dosPuntos || nombre?.includes('.') || (nombre && !signoDetras && !texto);
  if (!seEntiende) return { signo, nombre: null, texto: resto, sigue: false };
  return { signo: signo || signoDetras, nombre, texto, sigue: false };
}

/** Le falta algo, se entiende aunque está mal escrita, o ninguna de las dos cosas. */
function problemaDe({ signo, nombre, texto, sigue }, limpio) {
  const completa = texto ? nombre || sigue : !signo && !sigue;
  if (!completa) return 'incompleta';
  return BIEN_ESCRITA.test(limpio) ? null : 'mal-escrita';
}

function escribirMarca({ signo, nombre, texto }) {
  return `@atlas${signo}${nombre ? ` ${nombre}` : ''}${texto ? `: ${texto}` : ''}`;
}
