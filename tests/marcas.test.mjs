import assert from 'node:assert/strict';
import { test } from 'node:test';

import { leerMarca, marcasEnComentario, piezasDe, separarRutas } from '../src/marcas.mjs';

/** Una prueba de cómo se leen unas marcas. Cada caso es { marca: [signo, nombre, texto, problema] }. */
const pruebaLectura = (nombre, casos) => test(nombre, () => {
  for (const [escrita, esperado] of Object.entries(casos)) {
    const marca = leerMarca(escrita);
    assert.deepEqual(marca && [marca.signo, marca.nombre, marca.texto, marca.problema], esperado, escrita);
  }
});

pruebaLectura('todas las formas de escribir una marca se leen sin problema', {
  '@atlas': ['', null, '', null],
  '@atlas ventas.cobro': ['', 'ventas.cobro', '', null],
  '@atlas ventas.cobro: motivo': ['', 'ventas.cobro', 'motivo', null],
  '@atlas! ventas.cobro: motivo': ['!', 'ventas.cobro', 'motivo', null],
  '@atlas? ventas.cobro: motivo': ['?', 'ventas.cobro', 'motivo', null],
  '@atlas id=ventas.cobro': ['', 'ventas.cobro', '', null],
  '@atlas!: otra frase: con dos puntos': ['!', null, 'otra frase: con dos puntos', null],
});

pruebaLectura('un nombre admite tildes, guiones y varias partes, y distingue mayúsculas', {
  ...Object.fromEntries(['ventas.envío', 'cobro-final.v2', 'a.b.c', 'Pagos.Cuota', 'niño.año_1']
    .map((nombre) => [`@atlas ${nombre}: x`, ['', nombre, 'x', null]])),
  '@atlas ventas.envi\u0301o: x': ['', 'ventas.envío', 'x', null],
});

pruebaLectura('a una marca incompleta le falta el nombre o el texto, pero no se pierde lo escrito', {
  '@atlas! a.b': ['!', 'a.b', '', 'incompleta'],
  '@atlas!:': ['!', null, '', 'incompleta'],
  '@atlas:': ['', null, '', 'incompleta'],
  '@atlas! no se toca': ['!', null, 'no se toca', 'incompleta'],
});

pruebaLectura('lo que solo se parece no es una marca', {
  '@atlasito a.b': null, '@atlas/core': null, '@atlas-kit': null, 'usa @atlas a.b: x': null, '': null,
});

test('una marca mal escrita se lee y trae su corrección', () => {
  const casos = {
    '@atlas a.b - texto': '@atlas a.b: texto',
    '@atlas a.b texto': '@atlas a.b: texto',
    '@atlas a.b : texto': '@atlas a.b: texto',
    '@atlas a.b!: texto': '@atlas! a.b: texto',
    '@atlas !a.b: texto': '@atlas! a.b: texto',
    '@atlas : texto': '@atlas: texto',
    '@Atlas a.b': '@atlas a.b',
  };
  for (const [escrita, esperada] of Object.entries(casos)) {
    const { problema, correccion } = leerMarca(escrita);
    assert.deepEqual([problema, correccion], ['mal-escrita', esperada], escrita);
  }
});

test('los cinco signos de comentario se quitan, y cada línea de un comentario largo cuenta', () => {
  for (const linea of ['// X', '/// X', '# X', '-- X', '/* X */', '<!-- X -->', '//! X', '/** X */']) {
    const [marca] = marcasEnComentario(linea.replace('X', '@atlas! a.b: máximo 12'), 0);
    assert.deepEqual([marca.linea, marca.nombre, marca.texto], [1, 'a.b', 'máximo 12'], linea);
  }
  const largo = 'f();\n/**\n * @atlas a.b: qué hace\n * @atlas!: máximo 12\n * otra cosa\n */\ng(); // @atlas a.c: x\n';
  const marcas = marcasEnComentario(largo, largo.indexOf('/**'), largo.indexOf('\ng()'));
  assert.deepEqual(marcas.map(({ linea, signo }) => [linea, signo]), [[3, ''], [4, '!']]);
});

test('de una frase salen las piezas que pueden ser un nombre o una ruta', () => {
  const frase = 'cambia con avisos.lleno, src/pagos/ y datos/salas.json. Ver https://x.cl/a.html';
  assert.deepEqual(piezasDe(frase), ['avisos.lleno', 'src/pagos/', 'datos/salas.json']);
});

test('el paréntesis final se separa solo si dentro no hay más que rutas', () => {
  const acabaEnBarra = (parte) => /^\S+\/$/.test(parte);
  assert.deepEqual(separarRutas('no se toca (src/a/, src/b/)', acabaEnBarra),
    { frase: 'no se toca', rutas: ['src/a/', 'src/b/'] });
  assert.deepEqual(separarRutas('no se toca (ver src/a/)', acabaEnBarra).rutas, []);
});
