// @atlas salidas.página: convierte el índice en MAPACTA.html, la página para la persona; no lee el código
// @atlas: une las partes de src/pagina/ con los textos de su idioma y les da el índice tal cual

import { leerTexto, T } from './textos.mjs';

// El código de la página, en el orden en que se carga: cada parte solo usa, al cargarse, las de antes.
const CODIGO = ['reglas', 'pasos', 'datos', 'direccion', 'piezas', 'mapa', 'conexiones', 'panel', 'arranque'];
/** Todo lo que hay en src/pagina/. */
export const PARTES = ['pagina.html', 'estilos.css', ...CODIGO.map((parte) => `${parte}.js`)];

// Lo que hay al principio de cada parte es para quien lee el código de Mapacta: no va en la página de nadie.
const NOTAS = /^(?:(?:\/\/|\/\*|<!--) ?@atlas.*\n)+\n?/;
// En el armazón, los huecos de estilos y de código van como comentarios: así es una página bien escrita.
const HUECO = /(?:\/\*)?\{\{(.+?)\}\}(?:\*\/)?/g;

// ── Lo que usan los demás archivos ──

/** Devuelve MAPACTA.html: un solo archivo, con el índice dentro y sin nada externo. */
export function escribirPagina(indice) {
  const [armazon, estilos, ...codigo] = PARTES.map((parte) => leerParte(`pagina/${parte}`));
  // Sin ningún «<», un texto del proyecto no puede cerrar el bloque de datos ni abrir una etiqueta.
  const datos = JSON.stringify(indice).replaceAll('<', '\\u003c');
  const huecos = { ...T.pagina, idioma: T.idioma, firma: T.firma,
    estilos, datos, codigo: [textosDeLaPagina(), ...codigo].join('\n\n') };
  // Con una función, los «$&» que traiga el proyecto no significan nada para replace.
  return `${armazon.replace(HUECO, (_, hueco) => huecos[hueco])}\n`;
}

/** Los textos de la página en su idioma, como código: dentro de ella no se puede importar nada. */
export const textosDeLaPagina = () => (
  leerParte(`idiomas/${T.idioma}/pagina.js`).replace('export const', 'const'));

// ── Piezas internas ──

const leerParte = (ruta) => leerTexto(ruta).replace(NOTAS, '').trimEnd();
