// @atlas lector.conexiones: dice quién usa a quién en JavaScript y TypeScript, también dentro de una página
// @atlas: le pregunta a TypeScript a qué apunta cada nombre; no abre archivos ni ejecuta nada
// @atlas: lo que TypeScript no resuelve no se dice, porque una conexión falsa es peor que una que falta

import ts from 'typescript';

import {
  analizar, elementosPorLinea, esMiembro, esPagina, hijosDe, lineaDe, llamadasEnTexto, seAsigna, tieneErrores,
} from './javascript.mjs';

// Los archivos están en la memoria; para TypeScript, el proyecto entero cuelga de aquí.
const RAIZ = '/';
// Lo demás, como viene de fábrica: así TypeScript busca los archivos igual que las herramientas de hoy.
const OPCIONES = { allowJs: true, noLib: true };
// `const { a } = …` y `exports.a = …` declaran `a` más adentro que el elemento que se marca.
const DENTRO_DEL_ELEMENTO = new Set([
  ts.SyntaxKind.BindingElement, ts.SyntaxKind.ObjectBindingPattern, ts.SyntaxKind.ArrayBindingPattern,
  ts.SyntaxKind.PropertyAccessExpression, ts.SyntaxKind.BinaryExpression,
]);
const ES_LO_QUE_EXPORTA = /^(?:module\.)?exports\b/;
// `window.borrar = …` deja `borrar` a la vista de toda la página, también desde un módulo.
const EN_WINDOW = /(?:^|: )window\.([^\s.]+)$/;
// Los pasos de una función: `lista.append(fila)` o `titulo.textContent = nombre`.
const PASOS = new Set(['llamada', 'constante']);

// ── Lo que usan los demás archivos ──

/**
 * «A usa B», una vez por pareja. Recibe los archivos con código, ya leídos, y el texto de tsconfig.json, por
 * sus alias. En `analizados` van los lugares de los que se sabe algo; de los archivos de `sinAnalizar` no se
 * sabe nada, que no es lo mismo que «nadie los usa».
 */
export function conexionesDe(archivos, configuracion) {
  const todos = archivos.map(abrir);
  const abiertos = todos.filter(({ archivo }) => archivo);
  const sinAnalizar = todos.filter(({ archivo }) => !archivo).map(({ ruta }) => ruta);
  try {
    const proyecto = entender(abiertos, configuracion);
    const conexiones = abiertos.flatMap((abierto) => usosEn(abierto, proyecto));
    return { conexiones, analizados: losQueSeSaben(abiertos, proyecto), sinAnalizar };
  } catch {
    // Con un código muy raro TypeScript puede fallar: vale más un mapa sin conexiones que ninguno.
    return { conexiones: [], analizados: [], sinAnalizar: archivos.map(({ ruta }) => ruta) };
  }
}

/**
 * Lo que hace falta saber de todos los archivos a la vez: a qué apunta cada nombre, los lugares, lo que
 * guarda cada uno, lo que comparten los <script> y, según se recorre, los nombres de dueño desconocido.
 */
function entender(abiertos, configuracion) {
  const comprobador = comprobadorDe(abiertos, configuracion);
  const lugares = new Map(abiertos.flatMap((abierto) => lugaresEn(abierto, comprobador)));
  const declarados = declaradosALaVista(abiertos, lugares);
  return { comprobador, lugares, partes: partesDe(lugares), declarados, sinDestino: new Set() };
}

/** De qué lugares se sabe quién los usa. De una página, solo de su código: de un `<form>`, no. */
function losQueSeSaben(abiertos, { lugares, sinDestino }) {
  const rutas = abiertos.map(({ ruta }) => ruta).filter((ruta) => !esPagina(ruta));
  // `enemigo.mover()` quizá use el `mover` de una clase: de ese no se puede decir que nadie más lo use.
  const conDudas = (nodo) => esMiembro(nodo) && sinDestino.has(nodo.name?.getText());
  const seguros = [...lugares].filter(([nodo]) => !conDudas(nodo)).map(([, lugar]) => lugar);
  return [...rutas, ...new Set(seguros)];
}

// ── Preparar TypeScript ──

/** Un archivo con un error de sintaxis, o demasiado enredado, se queda sin abrir y no detiene a los demás. */
function abrir({ ruta, texto, grupos }) {
  try {
    const archivo = analizar(RAIZ + ruta, texto);
    if (tieneErrores(archivo)) return { ruta };
    // Dos páginas sin `import` pueden usar el mismo nombre para cosas distintas: cada una guarda los suyos.
    const esModulo = Boolean(archivo.externalModuleIndicator);
    archivo.externalModuleIndicator ??= true;
    return { ruta, grupos, archivo, esModulo, elementos: [...elementosPorLinea(archivo).values()] };
  } catch {
    return { ruta };
  }
}

/** El comprobador de tipos, sin sus librerías ni lo instalado, y sin salir de los archivos abiertos. */
function comprobadorDe(abiertos, configuracion) {
  const archivos = new Map(abiertos.map(({ archivo }) => [archivo.fileName, archivo]));
  const { config } = ts.parseConfigFileTextToJson('tsconfig.json', configuracion ?? '{}');
  const { baseUrl, paths } = ts.convertCompilerOptionsFromJson(config?.compilerOptions, RAIZ).options;
  const host = {
    fileExists: (ruta) => archivos.has(ruta),
    getSourceFile: (ruta) => archivos.get(ruta),
    readFile: () => undefined,
    getCanonicalFileName: (ruta) => ruta,
    getCurrentDirectory: () => RAIZ,
    getDefaultLibFileName: () => 'lib.d.ts',
    useCaseSensitiveFileNames: () => true,
    resolveModuleNameLiterals: (nombres, desde) => nombres.map(({ text }) => ts.resolveModuleName(
      text, desde, { ...OPCIONES, baseUrl, paths: { ...aliasDe(desde), ...paths } }, host)),
  };
  return ts.createProgram({ rootNames: [...archivos.keys()], options: OPCIONES, host }).getTypeChecker();
}

/** `@/` suele ser la carpeta `src` de cada app, aunque solo lo diga vite.config.js u otro tsconfig.json. */
const aliasDe = (ruta) => ({ '@/*': [`.${/^.*?\/src\//.exec(ruta)?.[0] ?? RAIZ}*`] });

// ── Los dos extremos de un uso ──

/**
 * Los elementos de un archivo que usan y son usados: [nodo, `ruta#nombre`]. Lo de dentro de una función es de
 * ella, pero si ahí hay alguna marca quizá envuelve el programa entero, y entonces cada cosa cuenta aparte.
 */
function lugaresEn({ ruta, elementos, grupos }, comprobador) {
  // Lo que no se analiza no tiene huella: esa marca habla de otra cosa que empieza en la misma línea.
  const marcados = elementos.filter(({ linea }) => (
    grupos.some(({ elemento }) => elemento?.huella && elemento.linea === linea)));
  // Lo que no está en ninguna función siempre cuenta: es lo que quiere decir `undefined`.
  const abiertas = new Set([undefined, ...marcados.map(({ funcion }) => funcion)]);
  const cuentan = elementos.filter((elemento) => (
    abiertas.has(elemento.funcion) && !vuelveANombrar(elemento.nodo)
      && (marcados.includes(elemento) || !esUnPaso(elemento))));
  // Si dos cosas distintas se llaman igual, el nombre no dice cuál es y no vale ninguna.
  const cosa = ({ nodo }) => comprobador.getSymbolAtLocation(nodo.name) ?? nodo;
  return [...Map.groupBy(cuentan, ({ nombre }) => nombre).values()]
    .filter((iguales) => new Set(iguales.map(cosa)).size === 1).flat()
    .map(({ nodo, nombre }) => [nodo, `${ruta}#${nombre}`]);
}

/** Lo que se hace, no lo que se declara ni lo que se deja puesto: solo cuenta si lleva su propia marca. */
const esUnPaso = ({ nodo, tipo, suelta, funcion }) => (
  suelta || (ts.isExpressionStatement(nodo) && funcion && PASOS.has(tipo)));

/** `{ cobrar }` y `cobrar: cobrar` no son algo nuevo. */
const vuelveANombrar = (nodo) => ts.isShorthandPropertyAssignment(nodo)
  || (ts.isPropertyAssignment(nodo) && ts.isIdentifier(nodo.initializer)
    && nodo.initializer.text === nodo.name.text);

/** Lo que guarda cada objeto, a cualquier nivel: `PLANES` tiene `PLANES.anual` y `PLANES.anual.precio`. */
function partesDe(lugares) {
  const guardadas = (nodo) => hijosDe(nodo).flatMap((hijo) => {
    const lugar = lugares.get(hijo);
    if (lugar) return ts.isObjectLiteralExpression(nodo) ? [lugar, ...guardadas(hijo)] : [];
    // Lo de dentro de una función o de una clase es de ellas, no del objeto que las guarda.
    return ts.isFunctionLike(hijo) || ts.isClassLike(hijo) ? [] : guardadas(hijo);
  });
  const partes = new Map();
  // `const Estado = { … }` y `type Estado = …` son el mismo lugar, escrito en dos sitios.
  for (const [nodo, lugar] of lugares) partes.set(lugar, [...(partes.get(lugar) ?? []), ...guardadas(nodo)]);
  return partes;
}

// ── Los usos ──

/** Baja por el archivo y anota el primer uso de cada pareja. Usarse a uno mismo no cuenta. */
function usosEn(abierto, proyecto) {
  const { ruta, archivo } = abierto;
  const usos = new Map();
  const registrar = (de, a, posicion, mas) => {
    const pareja = `${de}\n${a}`;
    if (!a || a === de || usos.has(pareja)) return;
    usos.set(pareja, { de, a, donde: `${ruta}:${lineaDe(archivo, posicion)}`, ...mas });
  };
  // `fuera` es el elemento que contiene al nodo; si no hay ninguno, el archivo.
  const bajar = (nodo, fuera) => {
    if (soloNombra(nodo)) return;
    const de = proyecto.lugares.get(nodo) ?? fuera;
    const desde = nodo.getStart(archivo);
    // A un paso no lo llama nadie: si cambia, se nota en la función que lo da.
    if (ts.isExpressionStatement(nodo) && fuera !== ruta) registrar(fuera, de, desde);
    usadosPor(nodo, abierto, proyecto).forEach((a) => registrar(de, a, desde));
    llamadasEnTexto(nodo).forEach(({ nombre, posicion }) => (
      registrar(de, compartido(nombre, abierto, proyecto), posicion, { esBoton: true })));
    ts.forEachChild(nodo, (hijo) => bajar(hijo, de));
  };
  ts.forEachChild(archivo, (nodo) => bajar(nodo, ruta));
  return [...usos.values()];
}

/** Lo que usa un nodo: lo que nombra, todo lo que eso guarda si no se dice qué parte, o un constructor. */
function usadosPor(nodo, abierto, proyecto) {
  const { comprobador, lugares, partes, sinDestino } = proyecto;
  // `new Caja()` y `super()` llaman a un constructor sin nombrarlo.
  const esSuper = ts.isCallExpression(nodo) && nodo.expression.kind === ts.SyntaxKind.SuperKeyword;
  if (esSuper || ts.isNewExpression(nodo)) {
    return [lugares.get(comprobador.getResolvedSignature(nodo)?.declaration)];
  }
  const simbolo = simboloDe(nodo, comprobador);
  // Lo que TypeScript no encuentra quizá lo declara otro <script> de la página.
  const suelto = !simbolo && nombreSuelto(nodo, comprobador);
  const lugar = suelto ? compartido(suelto, abierto, proyecto) : dondeSeDeclara(simbolo, lugares);
  if (!simbolo && !lugar && esUnaParte(nodo)) sinDestino.add(nodo.text);
  return !lugar || diceQueParte(nodo, comprobador) ? [lugar] : [lugar, ...partes.get(lugar)];
}

/** El `mover` de `enemigo.mover`. */
const esUnaParte = (nodo) => ts.isPropertyAccessExpression(nodo.parent) && nodo.parent.name === nodo;

/**
 * `PRECIOS.nino` y `const { nino } = PRECIOS` dicen qué parte usan; `PRECIOS[tipo]` y `f(PRECIOS)`, no. Un
 * tipo como `typeof PRECIOS` no usa lo que guarda.
 */
function diceQueParte(nodo, comprobador) {
  const { parent } = esUnaParte(nodo) ? nodo.parent : nodo;
  if (ts.isPropertyAccessExpression(parent)) return Boolean(comprobador.getSymbolAtLocation(parent.name));
  if (ts.isElementAccessExpression(parent)) return ts.isStringLiteral(parent.argumentExpression);
  return ts.isTypeQueryNode(parent)
    || (ts.isVariableDeclaration(parent) && ts.isObjectBindingPattern(parent.name));
}

// ── Lo que solo pasa por aquí ──

/** Traer algo de otro archivo, o volver a exportarlo, no es usarlo. */
function soloNombra(nodo) {
  if (ts.isImportDeclaration(nodo) || ts.isExportDeclaration(nodo)) return true;
  if (ts.isVariableDeclaration(nodo)) return esRequire(nodo.initializer);
  if (vuelveANombrar(nodo)) return Boolean(loExportado(nodo.parent.parent));
  return loExportado(nodo)?.kind === ts.SyntaxKind.Identifier;
}

const esRequire = (nodo) => nodo?.expression?.getText() === 'require';

/** Lo que va detrás de `export default`, `module.exports =` o `exports.algo =`. */
function loExportado(nodo) {
  if (ts.isExportAssignment(nodo)) return nodo.expression;
  return seAsigna(nodo) && ES_LO_QUE_EXPORTA.test(nodo.left.getText()) ? nodo.right : undefined;
}

// ── Lo que comparten los <script> de una página ──

/**
 * Lo que se puede usar sin importarlo: Map de nombre → [{ ruta, nodo, enWindow }]. De un guion, lo que
 * declara fuera de todo bloque; de cualquier archivo, lo que guarda en `window`. El `zona` de
 * `abrir({ zona: 1 })` es una parte de un objeto, no un nombre que otro pueda usar.
 */
function declaradosALaVista(abiertos, lugares) {
  const declarados = abiertos.flatMap((abierto) => abierto.elementos
    .filter(({ nodo }) => lugares.has(nodo))
    .map(({ nombre, nodo }) => {
      const [, enWindow] = EN_WINDOW.exec(nombre) ?? [];
      return { ruta: abierto.ruta, nombre: enWindow ?? nombre, nodo, enWindow };
    })
    .filter(({ nodo, enWindow }) => enWindow || (esGuion(abierto) && !esMiembro(nodo)
      && ts.findAncestor(nodo, ts.isStatement).parent === abierto.archivo)));
  return Map.groupBy(declarados, ({ nombre }) => nombre);
}

/** Un archivo sin `import`, `export` ni `require`: lo que declara lo puede usar otro de la misma página. */
const esGuion = ({ archivo, esModulo }) => !esModulo && !archivo.commonJsModuleIndicator;

/**
 * El lugar de algo que un archivo usa sin importarlo: `borrar` o `app.borrar`. Vale lo que declara una sola
 * vez él mismo o, si no, un solo guion: si lo declaran dos, no se sabe de cuál se habla.
 */
function compartido(nombre, abierto, { comprobador, lugares, declarados }) {
  const [objeto, parte, ...mas] = nombre.split('.');
  const todos = declarados.get(objeto) ?? [];
  const suyos = todos.filter(({ ruta }) => ruta === abierto.ruta);
  // Una página usa lo que declaran los `.js`, pero no lo que declara otra página. Un módulo, solo `window`.
  const visibles = todos.filter(({ ruta, enWindow }) => (
    (enWindow || esGuion(abierto)) && (!esPagina(ruta) || !esPagina(abierto.ruta))));
  const [unico] = [suyos, visibles].find(({ length }) => length === 1) ?? [];
  if (!unico || mas.length) return undefined;
  if (!parte) return lugares.get(unico.nodo);
  return dondeSeDeclara(comprobador.getTypeAtLocation(unico.nodo).getProperty(parte), lugares);
}

/** Un nombre que no se sabe de dónde sale: `borrar`, o `app.borrar` si tampoco se sabe de `app`. */
function nombreSuelto(nodo, comprobador) {
  const { parent } = nodo;
  if (!ts.isIdentifier(nodo)) return undefined;
  if (esUnaParte(nodo)) {
    return comprobador.getSymbolAtLocation(parent.expression) ? undefined : parent.getText();
  }
  // El de algo que se declara, el de una propiedad o el de una etiqueta no es un uso.
  const esOtraCosa = [parent.name, parent.propertyName, parent.label].includes(nodo)
    || ts.isJsxOpeningLikeElement(parent) || ts.isJsxClosingElement(parent);
  return esOtraCosa ? undefined : nodo.text;
}

// ── A qué apunta un nombre ──

/** El símbolo que usa un nombre. Donde se declara, ninguno; pero `const { cupo } = ajustes` lee `cupo`. */
function simboloDe(nodo, comprobador) {
  const { parent } = nodo;
  if (ts.isStringLiteral(nodo) && loTraeEntero(nodo)) {
    const loQueExporta = comprobador.getSymbolAtLocation(nodo)?.exports;
    return seguirHasta(loQueExporta?.get('default') ?? loQueExporta?.get('export='), comprobador);
  }
  const esClave = ts.isStringLiteral(nodo) && ts.isElementAccessExpression(parent);
  if (!ts.isMemberName(nodo) && !esClave) return undefined;
  if (vuelveANombrar(parent)) return seguirHasta(valorDe(parent, comprobador), comprobador);
  if (parent.name !== nodo || ts.isPropertyAccessExpression(parent)) {
    return seguirHasta(comprobador.getSymbolAtLocation(nodo), comprobador);
  }
  const lee = ts.isObjectBindingPattern(parent.parent) && !parent.propertyName;
  return lee ? comprobador.getTypeAtLocation(parent.parent).getProperty(nodo.text) : undefined;
}

/**
 * `lazy(() => import('./Pantalla'))` recibe lo que ese archivo exporta por defecto; con `.then`, no. Y
 * `app.use(require('./rutas'))`, lo que exporta entero; suelto, `require('./avisos')` solo lo carga.
 */
const loTraeEntero = ({ parent }) => (parent.expression?.kind === ts.SyntaxKind.ImportKeyword
  ? ts.isArrowFunction(parent.parent) || ts.isReturnStatement(parent.parent)
  : esRequire(parent) && !ts.isExpressionStatement(parent.parent));

/** Pasa por los `import`, los `export` y los `{ cobrar }` hasta llegar a donde está escrito. */
function seguirHasta(simbolo, comprobador) {
  const esAlias = simbolo?.flags & ts.SymbolFlags.Alias;
  if (esAlias) return seguirHasta(comprobador.getAliasedSymbol(simbolo), comprobador);
  const declaracion = simbolo?.declarations?.[0];
  if (!declaracion || !vuelveANombrar(declaracion)) return simbolo;
  return seguirHasta(valorDe(declaracion, comprobador), comprobador);
}

/** El `cobrar` de fuera al que apuntan `{ cobrar }` y `cobrar: cobrar`. */
const valorDe = (propiedad, comprobador) => (comprobador.getShorthandAssignmentValueSymbol(propiedad)
  ?? comprobador.getSymbolAtLocation(propiedad.initializer));

/** El elemento donde se declara un símbolo, si es uno solo. */
function dondeSeDeclara(simbolo, lugares) {
  const declarados = (simbolo?.declarations ?? []).map((declaracion) => (
    lugares.get(ts.findAncestor(declaracion, ({ kind }) => !DENTRO_DEL_ELEMENTO.has(kind)))));
  const [lugar, ...otros] = new Set(declarados.filter(Boolean));
  return otros.length ? undefined : lugar;
}
