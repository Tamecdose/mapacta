// @atlas salidas.textos: elige el idioma, limpia lo que Mapacta muestra y lee los textos que viajan con él

import { readFileSync } from 'node:fs';

import { PARA_LA_IA as enIa } from './idiomas/en/ia.mjs';
import { T as enPagina } from './idiomas/en/pagina.js';
import { PARA_LA_IA as esIa } from './idiomas/es/ia.mjs';
import { T as esPagina } from './idiomas/es/pagina.js';

// Un idioma nuevo es una carpeta más en src/idiomas/ y su parte aquí.
export const IDIOMAS = { es: { ...esPagina, ...esIa }, en: { ...enPagina, ...enIa } };
/** Todo lo que se escribe, en el idioma elegido. */
export let T = IDIOMAS.es;

// Espacios, saltos de línea, caracteres de control y marcas que invierten el orden del texto.
const INVISIBLES = /[\s\p{Cc}\u202a-\u202e\u2066-\u2069]+/gu;

// ── Lo que usan los demás archivos ──

/** Elige en qué idioma se escribe todo a partir de aquí, y dice si lo hay. */
export function usarIdioma(idioma) {
  const loHay = Object.hasOwn(IDIOMAS, idioma);
  if (loHay) T = IDIOMAS[idioma];
  return loHay;
}

/** Deja un texto en una sola línea, para que nada de lo que trae finja líneas ni borre otras. */
export function enUnaLinea(texto) {
  return String(texto).replace(INVISIBLES, ' ').trim();
}

/** Un texto en una línea y, si no cabe en ese número de letras, cortado con «…». */
export function recortar(texto, largo) {
  const letras = [...enUnaLinea(texto)];
  return letras.length > largo ? `${letras.slice(0, largo - 1).join('').trimEnd()}…` : letras.join('');
}

/** Devuelve un texto de los que viajan con Mapacta: del disco o, ya empaquetado, del propio programa. */
export function leerTexto(nombre) {
  // `TEXTOS_DEL_PAQUETE` lo define herramientas/empaquetar.mjs.
  return typeof TEXTOS_DEL_PAQUETE === 'object'
    ? TEXTOS_DEL_PAQUETE[nombre]
    : readFileSync(new URL(`./${nombre}`, import.meta.url), 'utf8');
}
