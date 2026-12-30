import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { vida } from './ayuda.mjs';

const TIENDA = readFileSync(new URL('./fixtures/tienda.mjs', import.meta.url), 'utf8');
const conMarca = (marca, codigo) => `// @atlas ${marca}: x\n${codigo}`;
const funcion = (nombre, usa = '') => `function ${nombre}() { ${usa} }\n`;
/** Una función con una marca que se llama igual: `a.uno` va encima de `uno`. */
const marcada = (marca, usa) => conMarca(marca, funcion(marca.split('.')[1], usa));
const queUsaUno = (ruta) => `import { uno } from '${ruta.includes('/') ? '..' : '.'}/a.js';\nuno();\n`;

/**
 * Lo que se nota al cambiar una marca o un área, en corto: las marcas, como «c.tres» o «2: c.tres por a.dos»;
 * el código sin marca, las pruebas y, si quizá falte algo, «?».
 */
function seNota({ marcas, areas }, buscada) {
  const { afecta, sueltos, pruebas, seSabe } = [...marcas, ...areas].find(({ nombre }) => nombre === buscada);
  const enCorto = ({ nombre, paso, por }) => (
    paso === 1 ? nombre : `${paso}: ${nombre} por ${por.map((una) => una ?? 'código').join(' y ')}`);
  return [...afecta.map(enCorto), ...sueltos.map(({ donde }) => donde), ...pruebas, ...(seSabe ? [] : ['?'])];
}

/** Cada caso: sus archivos, o el texto de `a.js`, y dónde se nota cada marca y cada área. */
const CASOS = {
  'en la tienda, el subtotal se nota en el cobro y en la factura, que no lleva marca': [
    { 'tienda.mjs': TIENDA }, { 'ventas.subtotal': ['ventas.cobro', 'tienda.mjs:14'] },
  ],
  // De lo que no lleva marca solo sale lo que lo usa directamente: `otra` ya queda lejos.
  'cada marca va en su primer paso; un solo trozo sin marca por medio no cuenta como paso, y varios sí': [
    marcada('a.uno') + funcion('suelta', 'uno()') + funcion('otra', 'suelta()') + marcada('a.dos', 'suelta()')
      + marcada('a.tres', 'dos()') + marcada('a.cuatro', 'otra(); tres()'),
    {
      'a.uno': ['a.dos', '2: a.cuatro por código', '2: a.tres por a.dos', 'a.js:3'],
      'a.dos': ['a.tres', '2: a.cuatro por a.tres'],
    },
  ],
  'un ciclo termina, nada se nota en sí mismo y no se pierde nada de lo que hay detrás': [
    marcada('a.pintar', 'boton()') + marcada('a.boton', 'pintar()') + funcion('refrescar', 'pintar()')
      + funcion('cargar', 'refrescar()') + marcada('b.entrar', 'cargar()'),
    {
      'a.pintar': ['a.boton', '2: b.entrar por código', 'a.js:5'],
      'a.boton': ['a.pintar', '2: b.entrar por a.pintar'],
      a: ['2: b.entrar por código', 'a.js:5'],
    },
  ],
  // «empezar» usa el cajón, pero no lo que cobra: el impuesto no le llega.
  'de un archivo entero solo se sigue por lo que de verdad cambia': [
    {
      'precios.js': conMarca('precios.iva', 'export const IVA = 19;\n'),
      'caja.js': "// @atlas caja.cajón: x\nimport { IVA } from './precios.js';\n\n"
        + `export ${funcion('cobrar', 'return IVA')}export ${funcion('abrir')}`,
      'turno.js': `import { abrir } from './caja.js';\n${marcada('turno.empezar', 'abrir()')}`,
    },
    { 'precios.iva': ['caja.cajón'], 'caja.cajón': ['turno.empezar'] },
  ],
  'una función responde por lo que tiene dentro, con marca o sin ella, y nada se nota en sí mismo': [
    `${conMarca('a.inicio', 'function iniciar() {\n')}${marcada('a.uno')}`
      + `${conMarca('a.dos', "app.on('x', uno);\n")}const [tres] = uno();\n}\n${funcion('otra', 'iniciar()')}`,
    { 'a.uno': ['a.dos', 'a.inicio'], 'a.inicio': ['a.js:9'] },
  ],
  'lo que pasa en un paso con marca llega a quien llama a su función': [
    `${marcada('a.fecha')}function prestar(libro) {\n${conMarca('a.dia', 'libro.dia = fecha();\n}\n')}`
      + marcada('a.boton', 'prestar()'),
    { 'a.fecha': ['a.dia', '2: a.boton por a.dia'], 'a.dia': ['a.boton', 'a.js:5'] },
  ],
  'un paso con marca se nota en la función que lo da, y dos pasos iguales no se confunden': [
    `${marcada('a.uno')}function iniciar() {\n${conMarca('a.hora', "cron.schedule('0 9 * * *', uno);\n")}`
      + `${conMarca('a.semana', "cron.schedule('0 9 * * 1', uno);\n")}}\n`,
    { 'a.uno': ['a.hora', 'a.semana'], 'a.hora': ['a.js:5'], 'a.semana': ['a.js:7'] },
  ],
  '`Juego.iniciar()` no se confunde con el método que llama, ni `app.post()` con `app`': [
    {
      'a.js': `const Juego = {\n${conMarca('a.iniciar', 'iniciar() {},\n')}};\nJuego.iniciar();\n`,
      'b.js': `${conMarca('b.app', 'const app = express();\n')}${marcada('b.uno')}`
        + "app.post('/api/x', () => uno());\napp.use(uno);\n",
    },
    { 'a.iniciar': ['a.js:5'], 'b.uno': ['b.js:5', 'b.js:6'] },
  ],
  'quien dibuja un botón se entera si cambia lo que llama, y no de lo que pasa detrás': [
    conMarca('a.tope', 'const TOPE = 3;\n') + funcion('resumen', 'return TOPE') + marcada('a.borrar', 'pintar()')
      + funcion('pintar', 'resumen(); lista()') + marcada('a.lista', "return '<b onclick=\"borrar(1)\">'"),
    { 'a.borrar': ['a.lista'], 'a.tope': ['2: a.borrar por código', 'a.js:3'] },
  ],
  'una clase responde por sus métodos; un método, solo por él': [
    {
      'a.ts': '// @atlas a.caja: x\nexport class Caja {\n  // @atlas a.abrir: x\n  abrir() {}\n  #total() {}\n'
        + '  cerrar() { this.abrir(); this.#total(); }\n}\n',
      'b.ts': "import { Caja } from './a';\n// @atlas b.dia: x\nfunction dia(caja: Caja) { caja.cerrar(); }\n"
        + '// @atlas b.noche: x\nfunction noche(caja: Caja) { caja.abrir(); }\n',
    },
    { 'a.caja': ['b.noche', 'b.dia'], 'a.abrir': ['a.caja', 'b.noche', '2: b.dia por a.caja'] },
  ],
  'un archivo entero y una carpeta responden por lo de dentro, y gana la marca más precisa': [
    {
      'README.md': '<!-- @atlas pagos.todo: x (src/pagos/) -->\n<!-- @atlas pagos.reglas: x (src/pagos/) -->\n',
      'src/pagos/a.js': marcada('pagos.cuota') + funcion('total', 'cuota()'),
      'src/b.js': `// @atlas ventas.archivo: x\n\n${funcion('ver', 'total()')}`,
    },
    {
      'pagos.todo': ['ventas.archivo'],
      'pagos.cuota': ['pagos.todo', 'pagos.reglas', '2: ventas.archivo por pagos.todo y pagos.reglas'],
    },
  ],
  'una marca de archivo no se queda con las de dentro, y un tema se nota en lo mismo que sus marcas': [
    `// @atlas a.todo: x\n\n${funcion('precio')}${marcada('b.avisar', 'precio()')}`,
    { 'a.todo': ['b.avisar'], a: ['b.avisar'], 'b.avisar': [] },
  ],
  'una marca mal puesta no se queda con todo su archivo': [
    `${marcada('a.uno')}// @atlas! a.perdida: x\n\n${funcion('suelta', 'uno()')}`,
    { 'a.uno': ['a.js:5'], 'a.perdida': ['?'] },
  ],
  'dos marcas con el mismo nombre cuentan como una y no se notan entre sí': [
    marcada('a.uno') + conMarca('a.uno', funcion('otra', 'uno()')) + marcada('a.dos', 'otra()'),
    { 'a.uno': ['a.dos'] },
  ],
  'una prueba va aparte, también si llega por otra que la ayuda, y de ella no se vuelve al programa': [
    {
      'a.js': marcada('a.uno') + marcada('a.dos', 'ayuda()'),
      'tests/ayuda.js': marcada('pruebas.ayuda', 'uno()'),
      'tests/a.test.js': funcion('probar', 'ayuda()'),
    },
    { 'a.uno': ['tests/ayuda.js', 'tests/a.test.js'], 'pruebas.ayuda': ['a.dos', 'tests/a.test.js'] },
  ],
  'una prueba se reconoce por su nombre o por su carpeta, también en español': [
    {
      'a.js': conMarca('a.uno', `export ${funcion('uno')}`),
      ...Object.fromEntries(['latest.js', 'contest/a.js', 'test.js', 'precio-test.js', 'a.spec.ts', 'pruebas/a.js']
        .map((ruta) => [ruta, queUsaUno(ruta)])),
    },
    { 'a.uno': ['contest/a.js:2', 'latest.js:2', 'a.spec.ts', 'precio-test.js', 'pruebas/a.js', 'test.js'] },
  ],
  'de una ruta del servidor no se sabe quién la llama, porque eso va por su dirección': [
    {
      'a.js': conMarca('a.crear', "router.post('/', () => precio());\n") + marcada('b.precio'),
      'web.js': "fetch('/');\n",
    },
    { 'a.crear': ['?'], a: ['?'], 'b.precio': ['a.crear'], b: ['a.crear'] },
  ],
  'si se llama a un método igual sin saber de quién es, no se dice que nadie más use el nuestro': [
    `class Enemigo {\n${conMarca('a.mover', 'mover() {}\n')}${conMarca('a.dibujar', 'dibujar() {}\n')}}\n`
      + `const enemigos = [];\nenemigos.forEach((uno) => uno.mover());\n${marcada('b.mover')}`,
    { 'a.mover': ['?'], 'a.dibujar': [], 'b.mover': [] },
  ],
  'dice de qué marcas no se sabe nada: otro lenguaje, un JSON o un archivo con un error': [
    {
      'README.md': '<!-- @atlas z.datos: x (datos.json) -->\n', 'datos.json': '{}',
      'a.py': 'x = 1\n# @atlas a.py: x\ndef f(): pass\n', 'roto.js': 'x();\n// @atlas a.roto: x\nfunction f( {\n',
      'bien.js': `${marcada('b.g')}function f() {\n  // @atlas a.dentro: x\n  const h = g();\n}\n`,
    },
    {
      'z.datos': ['?'], 'a.py': ['?'], 'a.roto': ['?'], 'a.dentro': [], 'b.g': ['a.dentro'],
      a: ['?'], b: ['a.dentro'], z: ['?'],
    },
  ],
};

for (const [caso, [archivos, esperado]] of Object.entries(CASOS)) {
  test(caso, (t) => {
    const indice = vida(t, typeof archivos === 'string' ? { 'a.js': archivos } : archivos);
    const nombres = Object.keys(esperado);
    assert.deepEqual(Object.fromEntries(nombres.map((una) => [una, seNota(indice, una)])), esperado);
  });
}

test('envolver el programa entero en una función no cambia dónde se nota nada', (t) => {
  const cuerpo = `\n${conMarca('a.limite', 'const LIMITE = 3;\n')}${funcion('cabe', 'return LIMITE')}`
    + `${marcada('a.agregar', 'cabe()')}boton.onclick = () => agregar();\n`;
  const envoltorios = [['', ''], ["document.addEventListener('DOMContentLoaded', () => {", '});'],
    ['(() => {', '})();'], ['export default function App() {', '}']];
  for (const [abre, cierra] of envoltorios) {
    const indice = vida(t, { 'a.js': `${abre}${cuerpo}${cierra}\n` });
    const salida = [seNota(indice, 'a.limite'), seNota(indice, 'a.agregar')];
    assert.deepEqual(salida, [['a.agregar', 'a.js:4'], ['a.js:7']], abre);
  }
});
