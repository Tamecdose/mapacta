import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { carpetaCon, escribir } from './ayuda.mjs';

const MAPACTA = fileURLToPath(new URL('../src/mapacta.mjs', import.meta.url));
const con = (texto) => ({ 'a.js': `x();\n// @atlas! turnos.limite: ${texto}\nexport function f() {}\n` });
const ejecutar = (raiz) => spawnSync(process.execPath, [MAPACTA], { cwd: raiz, encoding: 'utf8' });
const leer = (raiz, ruta) => readFileSync(join(raiz, ruta), 'utf8');

test('genera los tres archivos, repetir no los cambia y lo que cambia se dice en una línea', (t) => {
  const raiz = carpetaCon(t, con('máximo 2'));
  const generar = () => {
    const { status, stdout } = ejecutar(raiz);
    assert.equal(status, 0);
    return [stdout, ...['MAPACTA.html', 'MAPACTA.md', '.mapacta/indice.json'].map((ruta) => leer(raiz, ruta))];
  };
  const primera = generar();
  assert.match(primera[0], /^Mapacta \w+ · marcas: 1 · decisiones: 1 · por confirmar: 0\n$/);
  assert.deepEqual(generar(), primera);
  escribir(raiz, con('máximo 3'));
  const [stdout, , resumen] = generar();
  assert.match(stdout, /^Cambió desde la última vez: turnos\.limite\.$/m);
  assert.match(resumen, /antes «máximo 2»; ahora «máximo 3»/);
});

test('no pisa un MAPACTA.md ajeno ni escribe nada', (t) => {
  const raiz = carpetaCon(t, { ...con('máximo 2'), 'MAPACTA.md': 'mis notas' });
  const { status, stderr } = ejecutar(raiz);
  assert.equal(status, 1);
  assert.match(stderr, /no lo creó Mapacta/);
  assert.deepEqual([leer(raiz, 'MAPACTA.md'), existsSync(join(raiz, 'MAPACTA.html'))], ['mis notas', false]);
});

test('un enlace del proyecto no le hace escribir fuera de él', (t) => {
  const raiz = carpetaCon(t, { 'fuera/indice.json': 'mis notas', 'uno/a.js': 'x();\n', 'dos/a.js': 'x();\n' });
  symlinkSync('../fuera/indice.json', join(raiz, 'uno/MAPACTA.md.tmp'));
  symlinkSync('../fuera', join(raiz, 'dos/.mapacta'));
  assert.deepEqual(['uno', 'dos'].map((proyecto) => ejecutar(join(raiz, proyecto)).status), [0, 1]);
  assert.equal(leer(raiz, 'fuera/indice.json'), 'mis notas');
});

test('si el índice falta, está dañado o es de otro formato, avisa y sigue', (t) => {
  const raiz = carpetaCon(t, con('máximo 2'));
  assert.doesNotMatch(ejecutar(raiz).stdout, /no sé qué cambió/);
  for (const texto of ['{ roto', '{ "formato": 99 }', null]) {
    if (texto) escribir(raiz, { '.mapacta/indice.json': texto });
    else rmSync(join(raiz, '.mapacta'), { recursive: true });
    assert.match(ejecutar(raiz).stdout, /esta vez no sé qué cambió/, texto);
  }
});

test('un proyecto sin marcas no es un error', (t) => {
  const { status, stdout } = ejecutar(carpetaCon(t, { 'a.js': 'x();\n' }));
  assert.equal(status, 0);
  assert.match(stdout, /Todavía no hay ninguna marca/);
});
