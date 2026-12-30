// @atlas lector.código: recorre el proyecto y dice de qué lugar habla cada marca
// @atlas: un archivo que no se puede leer no detiene a los demás, y se dice cuál fue

import { isUtf8 } from 'node:buffer';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

import { conexionesDe } from './conexiones.mjs';
import { MAPA, RESUMEN } from './guardar.mjs';
import { huellaDe, huellaDeCodigo } from './huella.mjs';
import {
  analizar, comoNombre, elementosPorLinea, enBlanco, esPagina, seAnaliza, textosDe, tieneErrores,
} from './javascript.mjs';
import { marcasEnComentario, NOMBRA_ATLAS, PARECE_MARCA } from './marcas.mjs';
import { T } from './textos.mjs';

// Lo generado, lo que es de otros y los datos de las pruebas.
const CARPETAS_QUE_NO_SE_LEEN = new Set(['dist', 'build', 'out', 'coverage', 'vendor', 'fixtures']);
const ARCHIVOS_DE_MAPACTA = new Set([MAPA, RESUMEN]);
const PESO_MAXIMO = 1_000_000;
// Un archivo más pesado no se analiza; hasta este peso se mira si lleva alguna marca, para avisar.
const PESO_QUE_SE_MIRA = 20_000_000;
// Donde JavaScript y TypeScript guardan sus alias, como `@/lib/x`. Si están los dos, vale el segundo.
const CONFIGURACION = /^[jt]sconfig\.json$/;

// Llevan dentro código que usa lo de otros archivos, pero TypeScript no los entiende: irán a `sinAnalizar`.
const CON_CODIGO_DENTRO = /\.(?:vue|svelte|astro)$/i;

// Un documento está lleno de ejemplos: ahí solo cuentan los comentarios que no se ven.
const ES_DOCUMENTO = /\.(?:md|markdown|mdx)$/i;
const EJEMPLO = /^[ \t]*(```|~~~)[^]*?^[ \t]*\1.*$/gm;

// Detrás de estas líneas sigue siendo el principio del archivo.
const PREAMBULO = /^(?:<\?|<!doctype\b|#pragma\b|['"]use \w+['"];?$)/i;
// Una marca del principio pegada a una de estas líneas habla de todo el archivo.
const IMPORTA = /^(?:import|from|package|namespace|using|require|#\s*include)\b|^\w+ .*= *require\(/;
// Ocupa el sitio de cada letra de un comentario. La huella lo salta, como a todo espacio, y en un texto no
// aparece nunca.
const COMENTADO = '\v';
// De una línea sin analizar solo se guardan sus primeras palabras y la ruta que las siga: lo demás puede ser
// una clave. De `TOKEN = "…"` queda `TOKEN`; de `"clave": "…"`, `clave`; y de `@app.get("/pagos")`,
// `app.get /pagos`.
// La última palabra, si lleva cifras, puede ser la clave: `- sk_9Z` o `ENV CLAVE sk_9Z`.
const NO_ES_CLAVE = String.raw`(?![^\s=:(<>]*\d[^\s=:(<>]*$)`;
const PRINCIPIO_DE_LINEA = new RegExp([
  String.raw`^(?!- +[^\s:=]+$)[^\p{L}\p{N}_$"'\x60]*(?:(["'])(?=[^"'\d]*\1\s*(?::|=>)))?`,
  String.raw`(?<palabras>${NO_ES_CLAVE}[\p{L}_$](?:[\p{L}\p{N}_$.-]|::| (?=[\p{L}_$])${NO_ES_CLAVE})*)`,
  String.raw`(?:\(["'](?<ruta>\/[^"'?]*))?`,
].join(''), 'u');

// ── Lo que usan los demás archivos ──

/** Lee el proyecto entero. No ejecuta nada suyo, no usa la red y no sigue enlaces. */
export function leerProyecto(raiz) {
  const todo = listar(raiz).sort((uno, otro) => (uno.ruta < otro.ruta ? -1 : 1));
  const leidos = todo.filter(({ huella }) => huella);
  const configuracion = leidos.findLast(({ ruta }) => CONFIGURACION.test(ruta));
  return {
    nombre: basename(resolve(raiz)).normalize('NFC'),
    archivos: leidos.map(({ ruta, huella }) => ({ ruta, huella })),
    carpetas: todo.filter(({ esCarpeta }) => esCarpeta).map(({ ruta }) => ruta),
    sinLeer: todo.filter(({ esCarpeta, huella }) => !esCarpeta && !huella).map(({ ruta }) => ruta),
    omitidos: todo.filter(({ motivo }) => motivo).map(({ ruta, motivo }) => ({ ruta, motivo })),
    grupos: leidos.flatMap(({ grupos }) => grupos),
    ...conexionesDe(leidos.filter(({ ruta }) => llevaCodigo(ruta)), configuracion?.texto),
  };
}

// ── Recorrer las carpetas ──

/** Todo lo que hay, con lo que se leyó de cada archivo. De lo que no se lee solo se sabe que existe. */
function listar(raiz, dentro = '') {
  return readdirSync(join(raiz, dentro), { withFileTypes: true }).flatMap((entrada) => {
    const camino = dentro + entrada.name;
    const ruta = camino.normalize('NFC');
    // Con `pyvenv.cfg` dentro, es lo que instala Python para un proyecto, se llame como se llame.
    if (!seLee(entrada, dentro) || existsSync(join(raiz, camino, 'pyvenv.cfg'))) return [{ ruta }];
    if (entrada.isFile()) return [{ ruta, ...intentar(() => leerUno(ruta, join(raiz, camino))) }];
    const { motivo, contenido = [] } = intentar(() => ({ contenido: listar(raiz, `${camino}/`) }));
    return [{ ruta, motivo, esCarpeta: !motivo }, ...contenido];
  });
}

/** Dice si se entra en una carpeta o se abre un archivo. */
function seLee(entrada, dentro) {
  const { name: nombre } = entrada;
  if (nombre === 'node_modules' || nombre.startsWith('.')) return false;
  // En `src/vendor` están los proveedores de alguien; en `vendor`, código de otros.
  const esDeAqui = !CARPETAS_QUE_NO_SE_LEEN.has(nombre) || dentro.split('/').includes('src');
  if (entrada.isDirectory()) return esDeAqui;
  return entrada.isFile() && !ARCHIVOS_DE_MAPACTA.has(nombre);
}

/** Lo que devuelve la acción o, si no se pudo, el motivo. */
function intentar(accion) {
  try {
    return accion();
  } catch (error) {
    if (error.syscall) return { motivo: T.motivos.noSeAbre };
    // Un archivo generado puede tener miles de niveles, y el analizador no llega al fondo.
    if (error instanceof RangeError) return { motivo: T.motivos.enredado };
    throw error;
  }
}

// ── Leer un archivo ──

/** El texto de un archivo, su huella y sus marcas, si se leyó. Con `motivo`, puede faltar alguna marca. */
function leerUno(ruta, enDisco) {
  const { size: peso } = statSync(enDisco);
  if (peso > PESO_QUE_SE_MIRA) return {};
  const bytes = readFileSync(enDisco);
  // Igual que Git: un archivo con un byte cero al principio no es texto.
  if (bytes.subarray(0, 8000).includes(0)) return {};
  const texto = textoDe(bytes);
  const tieneMarcas = NOMBRA_ATLAS.test(texto);
  if (peso > PESO_MAXIMO) return tieneMarcas ? { motivo: T.motivos.pesado } : {};
  return {
    huella: huellaDe(texto),
    // Solo el que hará falta después: un proyecto puede tener miles de archivos de datos.
    texto: llevaCodigo(ruta) || CONFIGURACION.test(ruta) ? texto : null,
    ...(tieneMarcas ? leerMarcas(ruta, texto) : { grupos: [] }),
  };
}

const llevaCodigo = (ruta) => seAnaliza(ruta) || CON_CODIGO_DENTRO.test(ruta);

/** El mismo texto en todos los sistemas: en Windows cambian los fines de línea y a veces no es UTF-8. */
function textoDe(bytes) {
  return bytes.toString(isUtf8(bytes) ? 'utf8' : 'latin1').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}

/** Las marcas de un archivo y, si puede faltar alguna, por qué. */
function leerMarcas(ruta, texto) {
  const analizado = seAnaliza(ruta) ? analizar(ruta, texto) : null;
  // Una página que no se entiende, como una plantilla con `{{ }}`, se lee como un texto y sin avisar.
  const archivoTs = esPagina(ruta) && tieneErrores(analizado) ? null : analizado;
  const grupos = gruposDe(ruta, texto, archivoTs);
  if (archivoTs && tieneErrores(archivoTs)) return { grupos, motivo: T.motivos.sintaxis };
  const leidas = grupos.flatMap(({ lineas }) => lineas).length;
  const seEscapaAlguna = !ES_DOCUMENTO.test(ruta) && texto.match(PARECE_MARCA)?.length > leidas;
  return seEscapaAlguna ? { grupos, motivo: T.motivos.noLoEntendi } : { grupos };
}

/** Los grupos de marcas de un archivo, en orden. Con analizador o sin él, se sitúan de la misma forma. */
function gruposDe(ruta, texto, archivoTs) {
  const esDocumento = ES_DOCUMENTO.test(ruta);
  // Una página tiene marcas dentro del código y fuera de él; los demás archivos, solo de una clase.
  const fuera = (esDocumento ? comentariosDeDocumento(texto) : comentariosDeTexto(texto))
    .filter(({ desde }) => archivoTs?.text[desde] !== texto[desde]);
  const dentro = archivoTs ? situar(texto, comentariosDeCodigo(archivoTs), elementosDe(ruta, archivoTs)) : [];
  return [...situar(texto, fuera, lineaComoElemento), ...dentro]
    .sort((uno, otro) => uno.lineas[0].linea - otro.lineas[0].linea)
    .map((grupo) => ({ archivo: ruta, ...grupo, ...(esDocumento && { sitio: 'readme', elemento: null }) }));
}

// ── Encontrar los comentarios ──

/** En JavaScript y TypeScript. Dentro de un texto entre comillas, «//» no empieza ninguno. */
const comentariosDeCodigo = (archivoTs) => (
  hallar(/\/\/.*|\/\*[^]*?\*\//g, tapar(archivoTs.text, textosDe(archivoTs))));

/** En un documento, los que no se ven, salvo los de un ejemplo. */
const comentariosDeDocumento = (texto) => (
  hallar(/(?<=^[ \t]*)<!--[^]*?-->/gm, tapar(texto, hallar(EJEMPLO, texto))));

/** En lo demás, los que empiezan una línea y los que llevan una marca detrás del código. */
function comentariosDeTexto(texto) {
  // En C++ o en CSS, «#» y «--» también empiezan código: solo son comentarios si aquí alguna marca los usa.
  const signos = new Set(texto.match(/(?:\/\/|#|(?<!<!)--)(?=[ \t]*@atlas)/g));
  const deLinea = ['//', ...signos].join('|');
  return hallar(new RegExp(String.raw`(?<=^[ \t]*)(?:/\*[^]*?\*/|<!--[^]*?-->|(?:${deLinea}).*)`
    + String.raw`|/\*[ \t]*@atlas[^]*?\*/|<!--[ \t]*@atlas[^]*?-->|(?://|#|--|/\*|<!--)[ \t]*@atlas.*`, 'gm'), texto);
}

/** Dónde empieza y acaba cada trozo de un texto que cumple una expresión. */
const hallar = (expresion, texto) => [...texto.matchAll(expresion)].map(({ 0: trozo, index: desde }) => (
  { desde, hasta: desde + trozo.length }));

/** El mismo texto, con unos trozos en blanco. */
function tapar(texto, trozos, blanco) {
  let tapado = '';
  for (const { desde, hasta } of trozos) {
    tapado += texto.slice(tapado.length, desde) + enBlanco(texto.slice(desde, hasta), blanco);
  }
  return tapado + texto.slice(tapado.length);
}

// ── Situar las marcas ──

/** Junta las marcas seguidas y dice de qué hablan: de la primera línea que tienen debajo. */
function situar(texto, comentarios, elementoEn) {
  const limpio = tapar(texto, comentarios, COMENTADO);
  // Con una vacía en cada punta: la línea 1 es `lineas[1]`, y debajo de la última siempre hay otra.
  const lineas = ['', ...limpio.split('\n').map(soloCodigo), ''];
  const grupos = [];
  let anterior;
  for (const { desde, hasta } of comentarios) {
    const marcas = marcasEnComentario(texto, desde, hasta);
    if (!marcas.length) continue;
    const trasCodigo = soloCodigo(limpio.slice(0, desde).split('\n').at(-1));
    const debajo = lineas.findIndex((codigo, i) => i >= marcas.at(-1).linea && codigo !== null);
    // Dos seguidas tienen debajo la misma línea. La que va detrás de código no se junta con ninguna.
    if (debajo !== anterior || trasCodigo) {
      const elemento = elementoEn(lineas[debajo], debajo, limpio);
      const sitio = trasCodigo ? 'no-reconocida' : sitioDe(lineas, marcas[0].linea, debajo, elemento);
      grupos.push({ sitio, elemento: sitio === 'elemento' ? elemento : null, lineas: [] });
    }
    grupos.at(-1).lineas.push(...marcas);
    anterior = debajo;
  }
  return grupos;
}

/** Lo que queda de una línea sin comentarios: '' si estaba vacía y null si solo tenía un comentario. */
function soloCodigo(linea) {
  return linea.replaceAll(COMENTADO, ' ').trim() || (linea.includes(COMENTADO) ? null : '');
}

/** Un archivo, un elemento o nada: eso puede haber debajo de una marca. */
function sitioDe(lineas, primera, debajo, elemento) {
  const codigo = lineas[debajo];
  const esElPrincipio = lineas.slice(0, primera).every((linea) => !linea || PREAMBULO.test(linea));
  if (esElPrincipio && (!codigo || IMPORTA.test(codigo))) return 'archivo';
  if (!codigo) return 'huerfana';
  return elemento ? 'elemento' : 'no-reconocida';
}

/** Con analizador, lo que empieza en una línea. En una página, si no se reconoce nada, la línea entera. */
function elementosDe(ruta, archivoTs) {
  const elementos = elementosPorLinea(archivoTs);
  return (codigo, linea, limpio) => {
    const elemento = elementos.get(linea);
    if (!elemento) return esPagina(ruta) ? lineaComoElemento(codigo, linea) : null;
    const { nombre, tipo, desde, hasta } = elemento;
    return { nombre, tipo, linea, huella: huellaDeCodigo(limpio.slice(desde, hasta)) };
  };
}

/** Sin analizador, el elemento es la línea. Una que solo cierra algo, como «}», no lo es. */
function lineaComoElemento(codigo, linea) {
  if (!/[\p{L}\p{N}]/u.test(codigo)) return null;
  const { palabras = '…', ruta = '' } = PRINCIPIO_DE_LINEA.exec(codigo)?.groups ?? {};
  return { nombre: comoNombre(`${palabras} ${ruta}`), tipo: 'línea', linea, huella: null };
}
