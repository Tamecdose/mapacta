// @atlas salidas.guardar: lee el índice guardado y escribe los archivos de Mapacta
// @atlas: es lo único que escribe, y no pisa un MAPACTA.md ni un MAPACTA.html que no creó

import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { FORMATO } from './indice.mjs';
import { IDIOMAS, T } from './textos.mjs';

export const RESUMEN = 'MAPACTA.md';
export const MAPA = 'MAPACTA.html';
const INDICE = '.mapacta/indice.json';
// La ponen resumen.mjs y pagina/pagina.html al principio de su archivo, cada vez en el idioma del proyecto.
const FIRMAS = Object.values(IDIOMAS).map(({ firma }) => firma);

// ── Lo que usan los demás archivos ──

/** El índice de la vez anterior, si sirve, y si se perdió: está roto, es de otro formato o falta solo él. */
export function leerIndiceGuardado(raiz) {
  const texto = leerSiExiste(join(raiz, INDICE));
  let guardado;
  try {
    guardado = JSON.parse(texto);
  } catch {
    // Dañado no sirve, igual que uno de otro formato.
  }
  if (guardado?.formato === FORMATO) return { guardado, seOlvido: false };
  return { guardado: null, seOlvido: texto !== null || existsSync(join(raiz, RESUMEN)) };
}

/** Escribe el resumen, el mapa y el índice. Si uno de los dos primeros es ajeno, no escribe ninguno. */
export function guardar(raiz, { resumen, mapa, indice }) {
  const ajeno = [RESUMEN, MAPA].find((ruta) => {
    const previo = leerSiExiste(join(raiz, ruta));
    return previo !== null && !FIRMAS.some((firma) => previo.slice(0, 1000).includes(firma));
  });
  if (ajeno) throw new Error(T.comando.ajeno(ajeno));
  // Una carpeta que en realidad es un enlace llevaría la memoria de Mapacta a otro sitio de la computadora.
  if (lstatSync(join(raiz, dirname(INDICE)), { throwIfNoEntry: false })?.isSymbolicLink()) {
    throw new Error(T.comando.enlace(dirname(INDICE)));
  }
  escribir(join(raiz, RESUMEN), resumen);
  escribir(join(raiz, MAPA), mapa);
  // El índice es la memoria de Mapacta: va el último, cuando lo demás ya salió bien.
  escribir(join(raiz, INDICE), indice);
}

// ── Piezas internas ──

/**
 * Escribe aparte y luego cambia el nombre: así un archivo nunca queda a medias. El que ya dice eso no se
 * toca: si no, Git lo daría por cambiado.
 */
function escribir(destino, texto) {
  if (leerSiExiste(destino) === texto) return;
  mkdirSync(dirname(destino), { recursive: true });
  const temporal = `${destino}.tmp`;
  // Si alguien dejó ahí un enlace, se quita el enlace: escribir en él cambiaría un archivo de fuera.
  rmSync(temporal, { force: true });
  writeFileSync(temporal, texto, { flag: 'wx' });
  renameSync(temporal, destino);
}

/** El mismo texto en todos los sistemas: en Windows, Git le cambia los fines de línea. */
function leerSiExiste(ruta) {
  return existsSync(ruta) ? readFileSync(ruta, 'utf8').replaceAll('\r\n', '\n') : null;
}
