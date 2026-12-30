// @atlas lector.javascript: los elementos y los textos de JavaScript y TypeScript, también en una página
// @atlas: aquí vive la única forma de reconocer una función, una clase o un ajuste
// @atlas: el día que Mapacta entienda otro lenguaje, será otro archivo como este

import ts from 'typescript';

import { recortar } from './textos.mjs';

const EXTENSIONES = /\.(?:[cm]?[jt]sx?|html?)$/i;
const LARGO_DE_UN_NOMBRE = 60;

// Un atributo como onclick="…", hasta su comilla.
const ATRIBUTO = String.raw`\son[a-z]{3,}[ \t]*=[ \t]*`;
// Lo que se busca en una página: un comentario, para saltarlo, un <script> o uno de esos atributos.
const TROZOS = new RegExp([
  '<!--[^]*?-->',
  String.raw`(?<etiqueta><script\b(?:"[^"]*"|'[^']*'|[^'">])*>)(?<guion>[^]*?)(?=</script\b|$)`,
  String.raw`(?<atributo>${ATRIBUTO}(?<comilla>["']))(?<uso>[^]*?)\k<comilla>`,
].join('|'), 'gi');
// En un texto de JavaScript puede quedar a medias: '<button onclick="borrar(' + id + ')">'.
const EN_UN_TEXTO = new RegExp(String.raw`${ATRIBUTO}\\?(["'])(?:(?!\1)[^])*`, 'gi');
const LLAMADA = /(?<![\p{L}\p{N}_$.])[\p{L}_$][\p{L}\p{N}_$.]*(?=\()/gu;
// Con `src`, el código está en otro archivo; con otro tipo, son datos o plantillas.
const SIN_CODIGO = /\ssrc\s*=|\stype\s*=\s*["']?(?!["'\s>]|module\b|text\/(?:javascript|babel)\b)/i;

// Una llamada se reconoce por su última palabra: app.get, cron.schedule, bot.on.
const RUTAS = new Set(['get', 'post', 'put', 'patch', 'delete', 'all', 'use']);
const TAREAS = new Set(['setInterval', 'schedule', 'scheduleJob']);
const EVENTOS = new Set(['on', 'once', 'addEventListener']);

// ── Lo que usan los demás archivos ──

/** Dice, por su extensión, si un archivo se analiza aquí. */
export const seAnaliza = (ruta) => EXTENSIONES.test(ruta);

/** Una página lleva el código entre otras cosas, y puede usar el de los `.js` que carga. */
export const esPagina = (ruta) => /\.html?$/i.test(ruta);

/** El archivo tal como lo entiende TypeScript, que es lo que piden las demás funciones. */
export function analizar(ruta, texto) {
  // Una página se lee como si fuera el `.js` que lleva dentro.
  const [nombre, codigo] = esPagina(ruta) ? [`${ruta}.js`, codigoDePagina(texto)] : [ruta, texto];
  return ts.createSourceFile(nombre, codigo, ts.ScriptTarget.Latest, true);
}

/** Con un error de sintaxis puede faltar alguna marca. */
export function tieneErrores(archivoTs) {
  return archivoTs.parseDiagnostics.length > 0;
}

/** Dónde están los textos entre comillas, las expresiones regulares y lo que se escribe en la pantalla. */
export const textosDe = (archivoTs) => nodosDe(archivoTs)
  .filter((nodo) => esTexto(nodo) || ts.isRegularExpressionLiteral(nodo) || ts.isJsxText(nodo))
  .map((nodo) => ({ desde: nodo.getStart(archivoTs), hasta: nodo.end }));

/** Todo lo que se puede marcar, por la línea donde empieza. Si dos empiezan juntos, vale el de fuera. */
export function elementosPorLinea(archivoTs) {
  const elementos = new Map();
  const veces = new Map();
  for (const nodo of nodosDe(archivoTs)) {
    const elemento = reconocer(nodo);
    if (!elemento) continue;
    const desde = inicioDe(nodo);
    const linea = lineaDe(archivoTs, desde);
    if (elementos.has(linea)) continue;
    const escrito = comoNombre(conDuenos(nodo, elemento.nombre));
    const vez = (veces.get(escrito) ?? 0) + 1;
    veces.set(escrito, vez);
    // Dos `app.use()` son dos cosas: la segunda es `app.use() (2)`. Lo que se declara ya tiene nombre propio.
    const nombre = nodo.name || vez === 1 ? escrito : `${escrito} (${vez})`;
    // Sin el punto y coma: en una página, el que cierra el último de un <script> puede ser el del siguiente.
    const hasta = (nodo.expression ?? nodo).end;
    elementos.set(linea, { ...elemento, nombre, nodo, funcion: funcionDe(nodo), linea, desde, hasta });
  }
  return elementos;
}

/** Las funciones que llama un botón escrito en un texto, como '<button onclick="borrar(3)">', y dónde. */
export function llamadasEnTexto(nodo) {
  if (!esTexto(nodo)) return [];
  return [...nodo.getText().matchAll(EN_UN_TEXTO)].flatMap(({ 0: atributo, index }) => (
    [...atributo.matchAll(LLAMADA)].map((llamada) => (
      { nombre: llamada[0], posicion: nodo.getStart() + index + llamada.index }))));
}

export function lineaDe(archivoTs, posicion) {
  return archivoTs.getLineAndCharacterOfPosition(posicion).line + 1;
}

/** El mismo texto sin nada escrito: los saltos de línea se quedan, y así nada se mueve de su sitio. */
export const enBlanco = (texto, blanco = ' ') => texto.replace(/[^\n]/g, blanco);

/** El nombre de un elemento cabe en una línea y en 60 letras. */
export const comoNombre = (texto) => recortar(texto, LARGO_DE_UN_NOMBRE);

/** Lo que hay justo dentro de un nodo. */
export function hijosDe(nodo) {
  const hijos = [];
  ts.forEachChild(nodo, (hijo) => { hijos.push(hijo); });
  return hijos;
}

/** Dice si es una parte de una clase, de un objeto o de un tipo. */
export const esMiembro = (nodo) => ts.isClassElement(nodo) || ts.isObjectLiteralElementLike(nodo)
  || ts.isTypeElement(nodo) || ts.isEnumMember(nodo);

/** Dice si un nodo es `algo = valor`. */
export const seAsigna = (nodo) => ts.isBinaryExpression(nodo)
  && nodo.operatorToken.kind === ts.SyntaxKind.EqualsToken;

// ── El código de una página ──

/**
 * El código de todos los <script> y de los atributos, con lo demás en blanco. El de un atributo va dentro de
 * una función, que es como lo trata el navegador: ese uso es de la página.
 */
function codigoDePagina(texto) {
  let codigo = '';
  for (const { index, groups: { etiqueta, guion, atributo, uso } } of texto.matchAll(TROZOS)) {
    codigo += enBlanco(texto.slice(codigo.length, index));
    // El punto y coma separa cada trozo del anterior. Lo añadido ocupa el sitio de las últimas letras.
    if (etiqueta && !SIN_CODIGO.test(etiqueta)) codigo += `${enBlanco(etiqueta).slice(0, -1)};${guion}`;
    if (atributo && seEntiende(uso)) codigo += `${enBlanco(atributo).slice(0, -6)};()=>{${uso}}`;
  }
  return codigo + enBlanco(texto.slice(codigo.length));
}

/** Un atributo como `borrar({{ id }})` se salta: no deja sin leer toda la página. */
const seEntiende = (uso) => !tieneErrores(analizar('uso.js', `()=>{${uso}}`));

// ── Recorrer el archivo ──

/** Un nodo y todo lo que tiene dentro, en el orden en que está escrito. */
const nodosDe = (nodo) => [nodo, ...hijosDe(nodo).flatMap(nodosDe)];

/** Un texto entre comillas, o un trozo si es una plantilla. */
const esTexto = (nodo) => ts.isStringLiteral(nodo) || ts.isTemplateLiteralToken(nodo);

// ── Reconocer elementos ──

/** La función más cercana que contiene a un nodo, si hay alguna. */
const funcionDe = (nodo) => ts.findAncestor(nodo.parent, ts.isFunctionLike);

/** Dónde empieza un elemento: la marca de `const cupo = 12` va encima de `const`, no del nombre. */
function inicioDe(nodo) {
  const esLaPrimera = ts.isVariableDeclaration(nodo) && nodo.parent.declarations[0] === nodo;
  return (esLaPrimera ? nodo.parent.parent : nodo).getStart();
}

/** Qué es un nodo para quien lee el mapa: { nombre, tipo }, o nada si encima no se ponen marcas. */
function reconocer(nodo) {
  if (ts.isExpressionStatement(nodo)) return asignacion(nodo.expression) ?? llamada(nodo.expression);
  if (ts.isInterfaceDeclaration(nodo) || ts.isTypeAliasDeclaration(nodo) || ts.isEnumDeclaration(nodo)) {
    return { nombre: nodo.name.text, tipo: 'tipo' };
  }
  if (esMiembro(nodo)) {
    const nombre = ts.isConstructorDeclaration(nodo) ? 'constructor' : nombrePropio(nodo);
    return nombre && { nombre, tipo: ts.isFunctionLike(nodo.initializer ?? nodo) ? 'método' : 'ajuste' };
  }
  const esVariable = ts.isVariableDeclaration(nodo) && ts.isVariableStatement(nodo.parent.parent);
  const declaraAlgo = esVariable || ts.isFunctionDeclaration(nodo) || ts.isClassDeclaration(nodo)
    || ts.isExportAssignment(nodo);
  if (!declaraAlgo) return null;
  const nombre = nodo.name ? sinValores(nodo.name) : 'default';
  return { nombre, tipo: tipoDe(nodo.initializer ?? nodo.expression ?? nodo, nombre) };
}

/**
 * Lo que vive dentro de otra cosa lleva delante el nombre de sus dueños: `Caja.abrir`, `App.LIMITE`. Así no
 * se confunde con otro que se llame igual en el mismo archivo. Lo que no tiene nombre propio va detrás de dos
 * puntos: `iniciar: app.get /hoy` está en `iniciar`, y a `app` solo lo llama.
 */
function conDuenos(nodo, propio) {
  const duenos = esMiembro(nodo) || funcionDe(nodo) ? nombresDeFuera(nodo) : [];
  const union = esMiembro(nodo) || nombrePropio(nodo) ? '.' : ': ';
  return duenos.length ? duenos.join('.') + union + propio : propio;
}

/**
 * Los nombres de todo lo que contiene a un nodo, de fuera adentro. Una expresión no es dueña de nada: en
 * `crear({ … }).montar()`, lo de dentro no es de `montar`.
 */
function nombresDeFuera({ parent }) {
  if (!parent) return [];
  return [...nombresDeFuera(parent), ts.isExpression(parent) ? '' : nombrePropio(parent)].filter(Boolean);
}

function nombrePropio({ name }) {
  if (!name || !ts.isPropertyName(name)) return '';
  // `{ 'sk_9Z': 'ana' }`: un nombre entre comillas y con cifras puede ser una clave.
  return ts.isStringLiteral(name) && /\d/.test(name.text) ? '…' : name.getText().replace(/^['"]|['"]$/g, '');
}

/** Lo escrito en un nodo, sin lo que lleva entre paréntesis o entre comillas: puede ser una clave. */
const sinValores = (nodo) => (
  nodo.getText().replace(/\(.+\)/s, '(…)').replace(/(["'`]).*?\1/gs, '$1…$1'));

/** `exports.cobrar = …` y todo lo que se guarda dentro de otra cosa. */
function asignacion(expresion) {
  if (!seAsigna(expresion) || !ts.isPropertyAccessExpression(expresion.left)) return null;
  return { nombre: sinValores(expresion.left), tipo: tipoDe(expresion.right, expresion.left.name.text) };
}

/**
 * Una llamada: una ruta del servidor, una tarea programada, un evento o cualquier otra. `iniciar()` y
 * `(() => …)()` son `suelta`: no dicen qué son. De lo que recibe solo se guarda la dirección de una ruta o el
 * nombre de un evento. Las demás llevan paréntesis: `iniciar()` no se llama igual que lo que llama, y
 * `app.listen()` no es una parte de `app`.
 */
function llamada(expresion) {
  if (!ts.isCallExpression(expresion)) return null;
  const { expression: llamado, arguments: [dato] } = expresion;
  const nombre = sinValores(llamado);
  const palabra = nombre.split('.').at(-1);
  const detalle = dato && ts.isStringLiteralLike(dato) ? dato.text : '';
  const suelta = !detalle && !ts.isPropertyAccessExpression(llamado);
  if (TAREAS.has(palabra)) return { nombre: `${nombre}()`, tipo: 'tarea programada', suelta };
  if (RUTAS.has(palabra) && detalle.startsWith('/')) {
    return { nombre: `${nombre} ${detalle.split('?')[0]}`, tipo: 'ruta' };
  }
  if (EVENTOS.has(palabra) && detalle) return { nombre: `${nombre} ${detalle}`, tipo: 'evento' };
  return { nombre: `${nombre}()`, tipo: EVENTOS.has(palabra) ? 'evento' : 'llamada', suelta };
}

/** Lo que guarda una función es una función; si además dibuja la pantalla, es un componente. */
function tipoDe(valor, nombre) {
  if (/^(?:\p{Lu}|default$)/u.test(nombre) && dibuja(valor)) return 'componente';
  if (ts.isFunctionLike(valor)) return 'función';
  return ts.isClassLike(valor) ? 'clase' : 'constante';
}

/** Dice si dentro hay algo de JSX. */
function dibuja(nodo) {
  return ts.isJsxElement(nodo) || ts.isJsxSelfClosingElement(nodo) || ts.isJsxFragment(nodo)
    || Boolean(ts.forEachChild(nodo, dibuja));
}
