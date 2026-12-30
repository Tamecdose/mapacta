import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { conexionesDe } from '../src/conexiones.mjs';

/** Lee unos archivos, { ruta: texto }. `lineas` son las que tienen una marca encima. */
const conectar = (archivos, configuracion, lineas = []) => conexionesDe(
  Object.entries(archivos).map(([ruta, texto]) => (
    { ruta, texto, grupos: lineas.map((linea) => ({ elemento: { linea, huella: 'x' } })) })), configuracion);
const usos = (...proyecto) => conectar(...proyecto).conexiones.map(({ de, a }) => `${de} → ${a}`).sort();
/** Una prueba entera, si basta con mirar quién usa a quién. */
const pruebaUsos = (nombre, archivos, esperado) => test(nombre, () => assert.deepEqual(usos(archivos), esperado));

test('en la tienda, el subtotal lo usan el cobro y la factura, aunque la factura no lleve marca', () => {
  const tienda = readFileSync(new URL('./fixtures/tienda.mjs', import.meta.url), 'utf8');
  assert.deepEqual(conectar({ 'tienda.mjs': tienda }).conexiones, [
    { de: 'tienda.mjs#precioFinal', a: 'tienda.mjs#subtotal', donde: 'tienda.mjs:10' },
    { de: 'tienda.mjs#facturaMensual', a: 'tienda.mjs#subtotal', donde: 'tienda.mjs:14' },
  ]);
});

// ── De un archivo a otro ──

pruebaUsos('sigue lo importado: con otro nombre, por defecto, con «* as» y a través de otro archivo', {
  'a.ts': "import cobrar, { b as otra, TOPE, Caja } from './todo';\nimport * as x from './b';\n"
    + 'function f() { cobrar(); otra(); x.d(); return new Caja(TOPE); }\n',
  'todo.ts': "export { default, b, TOPE } from './b';\nexport * from './b';\n",
  'b.ts': 'export default function cobrar() {}\nexport function b() {}\nexport const TOPE = 1;\n'
    + 'export class Caja {}\nexport function d() {}\n',
}, ['Caja', 'TOPE', 'b', 'cobrar', 'd'].map((nombre) => `a.ts#f → b.ts#${nombre}`));

for (const caja of ['caja.js', 'caja.cjs']) {
  pruebaUsos(`sigue lo que llega con require de ${caja}`, {
    'a.js': `const { cobrar } = require('./${caja}');\nconst caja = require('./${caja}');\n`
      + 'function f() { cobrar(); caja.abrir(); }\n',
    [caja]: 'function cobrar() {}\nfunction abrir() { cobrar(); }\nmodule.exports = { cobrar, abrir };\n',
  }, [`a.js#f → ${caja}#abrir`, `a.js#f → ${caja}#cobrar`, `${caja}#abrir → ${caja}#cobrar`]);
}

pruebaUsos('un `require` en medio de una línea usa lo que el otro archivo exporta; suelto, solo lo carga', {
  'a.js': "const app = 1;\napp.use('/pagos', require('./pagos'));\nrequire('./rutas')(app);\nrequire('./pagos');\n",
  'pagos.js': 'const router = 1;\nmodule.exports = router;\n',
  'rutas.js': 'module.exports = function (app) {};\n',
}, ['a.js → a.js#app', 'a.js → rutas.js#module.exports', 'a.js#app.use /pagos → a.js#app',
  'a.js#app.use /pagos → pagos.js#router']);

pruebaUsos('`import()` usa lo que el otro archivo exporta por defecto, si no se dice que se quiere otra cosa', {
  'a.jsx': "const Ayuda = lazy(() => import('./ayuda'));\nfunction trae() { return import('./ayuda'); }\n"
    + "function f() { import('./ayuda').then((m) => m.otra()); }\n",
  'ayuda.jsx': 'export default function Ayuda() {}\nexport function otra() {}\n',
}, ['a.jsx#Ayuda → ayuda.jsx#Ayuda', 'a.jsx#trae → ayuda.jsx#Ayuda']);

pruebaUsos('sigue lo que un objeto guarda con su mismo nombre; un texto que dice lo mismo es otra cosa', {
  'a.js': "import { caja } from './b.js';\nfunction f() { caja.cobrar(); caja.abrir(); return caja.tipo; }\n",
  'b.js': 'function cobrar() {}\nfunction abrir() {}\nexport const caja = { cobrar: cobrar, abrir,\n'
    + "  tipo: 'tipo' };\n",
}, ['a.js#f → b.js#abrir', 'a.js#f → b.js#caja', 'a.js#f → b.js#caja.tipo', 'a.js#f → b.js#cobrar',
  'b.js#caja → b.js#abrir', 'b.js#caja → b.js#cobrar']);

test('entiende los alias de tsconfig.json; sin ellos, `@/` es la carpeta `src` de cada app o la raíz', () => {
  const usa = (alias) => `import { b } from '${alias}/lib/b';\nfunction f() { b(); }\n`;
  const b = 'export function b() {}\n';
  const configuracion = '{\n  // los alias\n  "compilerOptions": { "paths": { "~/*": ["./codigo/*"] } },\n}';
  const conOtroAlias = { 'codigo/a.ts': usa('~'), 'codigo/lib/b.ts': b };
  assert.deepEqual(usos(conOtroAlias, configuracion), ['codigo/a.ts#f → codigo/lib/b.ts#b']);
  assert.deepEqual(usos(conOtroAlias), []);
  assert.deepEqual(usos({
    'cliente/src/a.jsx': usa('@'), 'cliente/src/lib/b.js': b, 'admin/src/a.ts': usa('@'), 'admin/src/lib/b.ts': b,
    'app/a.tsx': usa('@'), 'lib/b.ts': b,
  }), ['admin/src/a.ts#f → admin/src/lib/b.ts#b', 'app/a.tsx#f → lib/b.ts#b',
    'cliente/src/a.jsx#f → cliente/src/lib/b.js#b']);
});

pruebaUsos('importar, exportar, declararse o llamarse a sí misma no es usar', {
  'a.js': "import { b } from './b.js';\nexport { b };\nexport default b;\n",
  'b.js': 'export function b() { return b; }\n',
  'c.js': 'function c() {}\nexports.c = c;\n',
  'd.js': 'function d() {}\nmodule.exports = { d: d };\n',
}, []);

// ── Qué se usa ──

pruebaUsos('reconoce un componente, un ajuste y un método de una clase conocida', {
  'a.tsx': "import Boton from './boton';\nimport { ajustes, Caja } from './b';\n"
    + 'function Pantalla() { return <Boton>ok</Boton>; }\nfunction f() { return ajustes.cupo; }\n'
    + 'function g() { const { horas } = ajustes; return horas; }\nfunction h(caja: Caja) { caja.abrir(); }\n',
  'boton.jsx': 'export default function Boton() { return <b />; }\n',
  'b.ts': 'export const ajustes = {\n  cupo: 12,\n  horas: 1,\n};\n'
    + 'export class Caja {\n  abrir() { this.anotar(); }\n  anotar() {}\n}\n',
}, ['a.tsx#Pantalla → boton.jsx#Boton', 'a.tsx#f → b.ts#ajustes', 'a.tsx#f → b.ts#ajustes.cupo',
  'a.tsx#g → b.ts#ajustes', 'a.tsx#g → b.ts#ajustes.horas', 'a.tsx#h → b.ts#Caja', 'a.tsx#h → b.ts#Caja.abrir',
  'b.ts#Caja.abrir → b.ts#Caja.anotar']);

test('quien usa un objeto entero, o una parte sin decir cuál, usa todo lo que guarda', () => {
  const usa = (codigo) => usos({
    'a.js': `import { PRECIOS } from './b.js';\nfunction f(tipo) { ${codigo} }\n`,
    'b.js': 'export const PRECIOS = {\n  adulto: 5,\n  nino: 2,\n};\n',
  }).map((uso) => uso.replace(/.*#/, '')).join(' ');
  const entero = ['PRECIOS[tipo]', 'g(PRECIOS)', 'g({ ...PRECIOS })', 'for (const x in PRECIOS) g(x)',
    'const copia = PRECIOS'];
  for (const codigo of entero) assert.equal(usa(codigo), 'PRECIOS PRECIOS.adulto PRECIOS.nino', codigo);
  const unaParte = ['PRECIOS.nino', "PRECIOS['nino']", 'const { nino } = PRECIOS',
    'const { nino: adulto } = PRECIOS'];
  for (const codigo of unaParte) assert.equal(usa(codigo), 'PRECIOS PRECIOS.nino', codigo);
});

pruebaUsos('`new` y `super` usan un constructor, aunque sea heredado', {
  'a.js': 'class Caja {\n  constructor() {}\n}\nclass Grande extends Caja {}\n'
    + 'class Chica extends Caja {\n  constructor() { super(); }\n}\nfunction f() { new Grande(); }\n',
}, ['Chica → Caja', 'Chica.constructor → Caja.constructor', 'Grande → Caja', 'f → Caja.constructor', 'f → Grande']
  .map((uso) => `a.js#${uso.replace('→ ', '→ a.js#')}`));

pruebaUsos('dos cosas que se llaman igual llevan el nombre de su dueño; si ni así se distinguen, no vale ninguna', {
  'a.js': "import { planes, precio, dias } from './b.js';\nfunction f() { return planes.anual.precio; }\n"
    + 'function g() { return precio(); }\nfunction h() { return dias[0].hora; }\n',
  'b.js': 'export const planes = {\n  mensual: {\n    precio: 1,\n  },\n  anual: {\n    precio: 2,\n  },\n};\n'
    + 'export function precio() {}\nexport const dias = [\n  {\n    hora: 1,\n  },\n  {\n    hora: 2,\n  },\n];\n',
}, ['a.js#f → b.js#planes', 'a.js#f → b.js#planes.anual', 'a.js#f → b.js#planes.anual.precio',
  'a.js#g → b.js#precio', 'a.js#h → b.js#dias']);

// ── Quién usa ──

pruebaUsos('lo de dentro de una función es de ella, y lo que está suelto, del archivo', {
  'a.js': 'function f() {\n  const total = g();\n  return total;\n}\nfunction g() {}\nf();\n',
}, ['a.js → a.js#f', 'a.js#f → a.js#g']);

test('si una función lleva alguna marca dentro, cuenta aparte lo que declara, y sus pasos son de ella', () => {
  const codigo = 'function App() {\n  const LIMITE = 3;\n  const cabe = () => n < LIMITE;\n'
    + '  const agregar = () => { const LIMITE = 0; return cabe(LIMITE); };\n  lista.append(LIMITE);\n'
    + '  boton.onclick = () => agregar();\n}\n';
  assert.deepEqual(usos({ 'a.js': codigo }), []);
  assert.deepEqual(usos({ 'a.js': codigo }, undefined, [2]), [
    'App → App.LIMITE', 'App → App: boton.onclick', 'App.agregar → App.cabe', 'App.cabe → App.LIMITE',
    'App: boton.onclick → App.agregar',
  ].map((uso) => uso.replace(/\bApp\b/g, 'a.js#App')));
});

test('una llamada con marca cuenta aparte, y no se confunde con la función a la que llama', () => {
  const codigo = 'function iniciar() {}\niniciar();\nfunction App() {\n  useEffect(() => iniciar());\n}\n';
  assert.deepEqual(usos({ 'a.js': codigo }), ['a.js → a.js#iniciar', 'a.js#App → a.js#iniciar']);
  assert.deepEqual(usos({ 'a.js': codigo }, undefined, [2, 4]),
    ['a.js#App → a.js#App: useEffect()', 'a.js#App: useEffect() → a.js#iniciar',
      'a.js#iniciar() → a.js#iniciar']);
});

// ── Los <script> de una página ──

test('los <script> de una página se usan entre sí, si solo uno declara ese nombre', () => {
  const datos = 'const CUPO = 3;\nfunction __(texto) {}\nfunction cerrar() {}\n';
  const usa = "function reservar(cerrar) {\n  cerrar();\n  x.CUPO;\n  return __('hola', CUPO);\n}\n";
  const entreLosDos = ['a.js#reservar → datos.js#CUPO', 'a.js#reservar → datos.js#__'];
  assert.deepEqual(usos({ 'a.js': usa, 'datos.js': datos }), entreLosDos);
  assert.deepEqual(usos({ 'a.js': usa, 'datos.js': datos, 'b.js': 'const CUPO = 5;\n' }), [entreLosDos[1]]);
  assert.deepEqual(usos({ 'a.js': `import './z.js';\n${usa}`, 'datos.js': datos }), []);
  assert.deepEqual(usos({ 'a.js': usa, 'datos.js': `${datos}module.exports = {};\n` }), []);
});

pruebaUsos('de otro <script> se usa también lo que guarda un objeto, aunque se le añada después', {
  'a.js': 'function f() { caja.abrir(); }\n',
  'b.js': 'const caja = {};\ncaja.abrir = () => {};\n',
}, ['a.js#f → b.js#caja', 'a.js#f → b.js#caja.abrir', 'b.js#caja.abrir → b.js#caja']);

pruebaUsos('si dos páginas usan el mismo nombre, cada una usa el suyo', {
  'a.js': 'const lista = 1;\nfunction pintar() { return lista; }\npintar();\n',
  'b.js': 'const lista = 2;\nfunction pintar() { return lista; }\npintar();\n',
}, ['a.js → a.js#pintar', 'a.js#pintar → a.js#lista', 'b.js → b.js#pintar', 'b.js#pintar → b.js#lista']);

pruebaUsos('el nombre de un dato, de un bucle o de una etiqueta no es el de algo que se llame igual', {
  'a.js': 'function f(datos, app) {\n  const { precio: p } = datos;\n  precio: for (;;) break precio;\n'
    + '  app.borrar();\n  return <precio>1</precio>;\n}\n',
  'b.js': 'function precio() {}\nconst app = {\n  borrar() {},\n};\n',
}, []);

pruebaUsos('lo que guarda un objeto que se da a una llamada no es un nombre que otro <script> pueda usar', {
  'a.js': 'function f() { return location; }\n',
  'b.js': "abrirMapa({\n  location: 'Santiago',\n});\n",
}, []);

test('una página usa su código y el de los .js que carga, también desde sus botones, y ellos el suyo', () => {
  const pagina = '<b onclick="prestar()">Prestar</b> <form onsubmit="return anotar(\'a\')">\n'
    + '<script src="datos.js"></script>\n<script>\nconst LIMITE = 4\n</script>\n'
    + '<script type="module">\nfunction prestar() { return LIMITE; }\n</script>\n';
  const datos = 'function anotar() { prestar(); }\n';
  assert.deepEqual(conectar({ 'a.html': pagina, 'datos.js': datos }).conexiones, [
    { de: 'a.html', a: 'a.html#prestar', donde: 'a.html:1' },
    { de: 'a.html', a: 'datos.js#anotar', donde: 'a.html:1' },
    { de: 'a.html#prestar', a: 'a.html#LIMITE', donde: 'a.html:7' },
    { de: 'datos.js#anotar', a: 'a.html#prestar', donde: 'datos.js:1' },
  ]);
});

pruebaUsos('en una página no es código lo que el navegador no ejecuta ahí, y otra página no usa el suyo', {
  'a.html': `${['type="application/json"', "type='text/template'", 'src="x.js"']
    .map((atributos) => `<script ${atributos}>\nfunction f() {}\nf();\n</script>\n`).join('')}`
    + '<!-- <script>\nfunction f() {}\nf();\n</script> -->\n',
  'b.html': '<script>\nfunction f() {}\nf();\n</script>\n',
  'c.html': '<b onclick="f()">',
}, ['b.html → b.html#f']);

test('un botón escrito en un texto usa la función que llama, aunque el texto vaya a trozos', () => {
  const codigo = 'function borrar() {}\nfunction f(id) {\n  return `<li>\n    <b onclick="borrar(${id})">`;\n}\n'
    + 'function g(id) { return \'<b onclick="if (id) borrar(\' + id + \')">\'; }\n'
    + 'function h() { return \'borrar(1) <b title="borrar(1)" onclick="caja.borrar(1)">\'; }\n';
  for (const [ruta, texto] of [['a.js', codigo], ['a.html', `<script>${codigo}</script>`]]) {
    assert.deepEqual(conectar({ [ruta]: texto }).conexiones, [['f', 4], ['g', 6]].map(([de, linea]) => (
      { de: `${ruta}#${de}`, a: `${ruta}#borrar`, donde: `${ruta}:${linea}`, esBoton: true })));
  }
  // En un módulo, la función no se ve desde el botón.
  assert.deepEqual(usos({ 'a.js': `export {};\n${codigo}` }), []);
});

test('un botón usa lo que se guarda en `window`, aunque sea en un módulo o dentro de una función', () => {
  const boton = '<b onclick="borrar(1)">';
  const guarda = 'window.borrar = (id) => {};\n';
  assert.deepEqual(usos({ 'a.html': `${boton}<script type="module">\nimport './b.js';\n${guarda}</script>` }),
    ['a.html → a.html#window.borrar']);
  assert.deepEqual(usos({ 'a.html': boton, 'b.js': `import './c.js';\n${guarda}`, 'c.js': 'borrar();\n' }),
    ['a.html → b.js#window.borrar', 'c.js → b.js#window.borrar']);
  const envuelto = `${boton}<script>\nfunction iniciar() {\n${guarda}}\n</script>`;
  assert.deepEqual(usos({ 'a.html': envuelto }, undefined, [3]),
    ['a.html → a.html#iniciar: window.borrar', 'a.html#iniciar → a.html#iniciar: window.borrar']);
});

test('un botón escrito en un texto también usa lo de un objeto o de algo hecho con una clase', () => {
  const pinta = 'pintar() { return `<b onclick="app.borrar(${id})"></b>`; }';
  const clase = `class App {\n${pinta}\nborrar() {}\n}\nconst app = new App();\n`;
  const objeto = `const app = {\n${pinta},\nborrar() {},\n};\n`;
  assert.deepEqual(usos({ 'a.js': clase }), ['a.js#App.pintar → a.js#App.borrar', 'a.js#app → a.js#App']);
  assert.deepEqual(usos({ 'a.js': objeto }), ['a.js#app.pintar → a.js#app.borrar']);
});

// ── Lo que no se sabe ──

test('dice de qué se sabe algo y qué no pudo analizar, y sigue con lo demás', () => {
  const { conexiones, analizados, sinAnalizar } = conectar({
    // Un atributo que no se entiende se salta. De una etiqueta no se sabe quién la usa.
    'a.html': '<b onclick="borrar({{ id }})">\n<b onclick="borrar(1)">\n<script>\nfunction borrar() {}\n</script>\n',
    'b.html': '<form id="alta">',
    // Quizá sea el `mover` de una nave, o quizá no.
    'juego.js': 'class Nave {\n  mover() {}\n}\nfunction f(enemigo) { enemigo.mover(); }\n',
    'roto.js': 'function f( {\n',
    'hondo.js': `x = ${'['.repeat(9000)}${']'.repeat(9000)};\n`,
  });
  assert.deepEqual(conexiones, [{ de: 'a.html', a: 'a.html#borrar', donde: 'a.html:2' }]);
  assert.deepEqual(analizados, ['juego.js', 'a.html#borrar', 'juego.js#Nave', 'juego.js#f']);
  assert.deepEqual(sinAnalizar, ['roto.js', 'hondo.js']);
});
