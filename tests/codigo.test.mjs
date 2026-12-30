import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { leerProyecto } from '../src/codigo.mjs';
import { carpetaCon, leerArchivo } from './ayuda.mjs';

const EJEMPLO = new URL('./fixtures/', import.meta.url);
const lugares = (grupos) => grupos.map(({ sitio, elemento }) => (
  elemento ? `${elemento.tipo} ${elemento.nombre}` : sitio));
/** Una prueba de qué habla cada marca de un archivo. Cada caso es [ruta, contenido, ...lugares]. */
const pruebaLugares = (nombre, casos) => test(nombre, (t) => {
  for (const [ruta, contenido, ...esperados] of casos) {
    assert.deepEqual(lugares(leerArchivo(t, ruta, contenido)), esperados, contenido);
  }
});

test('el gimnasio da la lectura de referencia, salvo las huellas del código', () => {
  const sinHuella = (lectura) => ({
    ...lectura,
    grupos: lectura.grupos.map((grupo) => (
      { ...grupo, elemento: grupo.elemento && { ...grupo.elemento, huella: '' } })),
  });
  const referencia = JSON.parse(readFileSync(new URL('gimnasio.lectura.json', EJEMPLO)));
  const lectura = leerProyecto(fileURLToPath(new URL('gimnasio', EJEMPLO)));
  assert.deepEqual(sinHuella(lectura), sinHuella(referencia));
});

// ── De qué habla una marca ──

// La marca va donde dice «▸».
pruebaLugares('en JavaScript y TypeScript, del elemento de debajo, con el nombre de sus dueños', Object.entries({
  'función f': '▸export async function f() {}',
  'función g': '▸const g = () => 1;',
  'clase Caja': '▸class Caja {}',
  'componente Boton': '▸export const Boton = memo(() => <b>ok</b>);',
  'constante TOPE': '▸export const TOPE = 12;',
  'tipo Clase': '▸interface Clase { cupo: number }',
  'función exports.cobrar': '▸exports.cobrar = function () {};',
  'ruta app.post /api/reservas': "▸app.post('/api/reservas', crear);",
  'tarea programada cron.schedule()': "▸cron.schedule('0 20 * * *', avisar);",
  'evento bot.on message': "▸bot.on('message', responder);",
  'llamada describe()': "▸describe('la caja', () => {});",
  // Lo que va entre comillas puede ser una clave: solo se guarda una dirección o el nombre de un evento.
  'ruta app.get /pagos': "▸app.get('/pagos?clave=secreta', f);",
  'llamada conectar(…).then()': "▸conectar('usuario:secreta@servidor').then(f);",
  'método Caja.abrir': 'class Caja {\n▸abrir() {}\n}',
  'ajuste ajustes.cupo-maximo': "const ajustes = {\n▸'cupo-maximo': 12,\n};",
  'ajuste entradas.…': "const entradas = {\n▸'sk_9Z': 'ana',\n};",
  'constante App.LIMITE': 'function App() {\n▸const LIMITE = 3;\n}',
  'función Caja.abrir.contar': 'class Caja { abrir() {\n▸function contar() {}\n} }',
  'constante App: [tareas, setTareas]': 'const App = memo(() => {\n▸const [tareas, setTareas] = useState();\n});',
  'evento iniciar: app.on error': "function iniciar() {\n▸app.on('error', f);\n}",
  'llamada App: useEffect()': 'function App() {\n▸useEffect(f, []);\n}',
  // Lo que va dentro de una llamada es de quien la contiene, o de nadie; nunca de `then` ni de `mount`.
  'método methods.agregar': "createApp({ methods: {\n▸agregar() {},\n} }).mount('#app');",
  'constante LIMITE': "document.addEventListener('DOMContentLoaded', () => {\n▸const LIMITE = 3;\n});",
  'constante cargar.datos': 'const cargar = () => leer().then(() => {\n▸const datos = 1;\n}).catch(f);',
}).map(([esperado, codigo]) => ['a.tsx', `let x;\n${codigo.replace('▸', '// @atlas a.b: x\n')}\n`, esperado]));

pruebaLugares('en otros lenguajes, de la línea de debajo', [
  ['a.py', 'x = 1\n# @atlas a.b: x\ndef cobrar(total):\n    pass\n', 'línea def cobrar'],
  ['a.py', 'x = 1\n# @atlas a.b: x\nTOKEN = "secreta"\n', 'línea TOKEN'],
  ['a.py', 'x = 1\n# @atlas a.b: x\n@app.get("/pagos")\n', 'línea app.get /pagos'],
  ['Dockerfile', 'FROM x\n# @atlas a.b: x\nENV CLAVE sk_9Z\n', 'línea ENV CLAVE'],
  ['b.yml', 'a: 1\n# @atlas a.b: x\n- sk_9Z\n', 'línea …'],
  ['a.cpp', 'int x;\n// @atlas a.b: x\n#define TOPE 12\n', 'línea define TOPE'],
  ['a.css', 'a {}\n/* @atlas a.b: x */\n#menu { top: 0 }\n', 'línea menu'],
  ['a.sql', 'select 1;\n-- @atlas a.b: x\ncreate table a (b int);\n', 'línea create table a'],
  ['a.html', '<p>\n<!-- @atlas a.b: x -->\n<form>\n', 'línea form'],
  ['a.yml', 'a: 1\n# @atlas a.b: x\n# otra nota\ncupo: 12\n', 'línea cupo'],
  ['tsconfig.json', '{\n  // @atlas a.b: x\n  "strict": true\n}\n', 'línea strict'],
]);

pruebaLugares('en una página, de su función si está en el código, y si no, de la línea de debajo', [
  ['a.html', '<style>\n/* @atlas a.b: x */\n#menu { top: 0 }\n</style>\n<!-- @atlas a.c: x -->\n'
    + '<button onclick="prestar(\'sierra\')">\n<script>\n// @atlas a.d: x\nconst LIMITE = 4;\n'
    + '// @atlas a.e: x\nfunction prestar() {}\n// @atlas a.f: x\nif (LIMITE) {}\n</script>\n',
  'línea menu', 'línea button onclick', 'constante LIMITE', 'función prestar', 'línea if'],
]);

pruebaLugares('al principio, con una línea vacía debajo o pegada a un import, de todo el archivo', [
  ['a.js', '// @atlas a.b: x\n\nfunction f() {}\n', 'archivo'],
  ['a.js', "'use strict';\n// @atlas a.b: x\nconst fs = /* nota */ require('fs');\n", 'archivo'],
  ['a.py', '#!/usr/bin/env python3\n# @atlas a.b: x\nimport os\n', 'archivo'],
  ['a.php', '<?php\n// @atlas a.b: x\n\n$a = 1;\n', 'archivo'],
  ['a.js', '// @atlas a.b: x\nfunction f() {}\n', 'función f'],
]);

pruebaLugares('una marca mal puesta se dice, no se calla', [
  ['a.js', 'f();\n// @atlas a.b: x\n\ng();\n', 'huerfana'],
  ['a.js', 'f();\n// @atlas a.b: x\nif (a) {}\n', 'no-reconocida'],
  ['a.py', 'x = 1  # @atlas a.b: x\ny = 2\n', 'no-reconocida'],
]);

pruebaLugares('en un documento cuentan los comentarios que no se ven, y en ninguna parte los ejemplos', [
  ['README.md', '# Título\n<!-- @atlas proyecto: x -->\n\n```html\n<!-- @atlas a.b: ejemplo -->\n```\n'
    + 'Se escribe `<!-- @atlas a.c: ejemplo -->`.\n', 'readme'],
  ['a.js', "const a = '// @atlas a.b: x';\nconst b = `\n// @atlas a.c: y\n`;\nconst c = /\\/\\/ @atlas/;\n"],
]);

// ── Qué se lee ──

test('una página que no se entiende se lee como un texto: no se avisa, pero se dice cuál es', (t) => {
  const pagina = (valor) => `<script>\n// @atlas a.b: x\nconst datos = ${valor}\n</script>\n`;
  const { grupos, omitidos, sinAnalizar } = leerProyecto(carpetaCon(t, {
    'plantilla.html': pagina('{{ datos }}'), 'rota.html': pagina('('),
    'sin-codigo.html': '<p>\n<!-- @atlas a.c: x -->\n<form>\n',
  }));
  assert.deepEqual(lugares(grupos), ['línea const datos', 'línea const datos', 'línea form']);
  assert.deepEqual([omitidos, sinAnalizar], [[], ['plantilla.html', 'rota.html']]);
});

test('avisa de lo que no pudo leer bien, y sigue con lo demás', (t) => {
  const { omitidos, grupos } = leerProyecto(carpetaCon(t, {
    'roto.js': '// @atlas a.b: x\nfunction f( {\n',
    'raro.py': '"""@atlas a.c: x"""\n',
    'grande.txt': `# @atlas a.d: x\n${'a'.repeat(1_000_001)}`,
    'sin-marcas.txt': 'b'.repeat(1_000_001),
    'bien.js': 'f();\n// @atlas a.e: x\nfunction g() {}\n// @atlas/core no es una marca\n',
  }));
  assert.deepEqual(omitidos.map(({ ruta }) => ruta), ['grande.txt', 'raro.py', 'roto.js']);
  assert.ok(grupos.some(({ archivo }) => archivo === 'bien.js'));
});

test('no entra en lo instalado, lo generado ni lo oculto, pero sabe que existe', (t) => {
  const marca = 'f();\n// @atlas a.b: x\nfunction g() {}\n';
  const { grupos, sinLeer } = leerProyecto(carpetaCon(t, {
    'node_modules/x/a.js': marca, 'dist/a.js': marca, '.env': 'CLAVE=1', 'src/vendor/a.js': marca,
  }));
  assert.deepEqual(grupos.map(({ archivo }) => archivo), ['src/vendor/a.js']);
  assert.deepEqual(sinLeer, ['.env', 'dist', 'node_modules']);
});

test('la huella no cambia con el formato, los comentarios ni lo que rodea al código, y sí con el código', (t) => {
  const huella = (ruta, contenido) => leerArchivo(t, ruta, contenido)[0].elemento.huella;
  const enJs = (codigo) => huella('a.js', `f();\n// @atlas a.b: x\n${codigo}\n`);
  const original = enJs('function g(a, b) { return a + "x"; }');
  assert.equal(enJs("function g(\n  a,\n  b,\n) {\n  // nota\n  return a + 'x'\n}"), original);
  assert.notEqual(enJs('function g(a, b) { return b + "x"; }'), original);
  const enPagina = (medio) => huella('a.html', '<script>\nlet a\n// @atlas a.b: x\niniciar()\n</script>\n'
    + `${medio}\n<script>\nlet b\n</script>\n`);
  assert.equal(enPagina('<p>uno</p>'), enPagina('<p>dos</p>'));
});

test('Windows y una codificación antigua no cambian lo que se lee', (t) => {
  const texto = 'x = 1\n# @atlas! a.b: máximo doce\ny = 2\n';
  const [normal] = leerArchivo(t, 'a.py', texto);
  assert.deepEqual(leerArchivo(t, 'a.py', texto.replaceAll('\n', '\r\n'))[0], normal);
  assert.deepEqual(leerArchivo(t, 'a.py', Buffer.from(texto, 'latin1'))[0], normal);
});
