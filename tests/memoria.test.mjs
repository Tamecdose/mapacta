import assert from 'node:assert/strict';
import { test } from 'node:test';

import { vida } from './ayuda.mjs';

const con = (texto, cuerpo = 'return 1;') => (
  { 'a.js': `x();\n// @atlas! turnos.limite: ${texto}\nexport function f() { ${cuerpo} }\n` });
const enMd = (linea) => ({ 'README.md': `<!-- ${linea} -->\n`, 'src/a.js': 'x();\n', 'datos.json': '{}' });
const igualQueUnArea = (texto) => (
  { 'a.js': `// @atlas! turnos: ${texto}\nconst turnos = 2;\n// @atlas turnos.pedir: pide uno\nfunction f() {}\n` });
const [DOS, TRES] = [con('máximo 2'), con('máximo 3')];
const HORA = enMd('@atlas! avisos.hora: a las 19:00 (datos.json)');
const SUBE = 'a.js:2 · turnos.limite: decision · máximo 2 → máximo 3';

/** Cada caso: las versiones por las que pasó el proyecto y lo que se anota en la última. */
const CASOS = {
  'la primera vez no hay cambios': [[DOS], []],
  'una marca que se llama igual que un área también dice dónde está': [
    [igualQueUnArea('hasta 2'), igualQueUnArea('hasta 3')],
    ['a.js:1 · turnos: decision · hasta 2 → hasta 3'],
  ],
  'una decisión que cambia se anota con lo de antes y lo de ahora': [[DOS, TRES], [SUBE]],
  'una decisión borrada con todo su archivo también se anota': [
    [DOS, { 'b.js': 'x();\n' }], ['a.js:2 · turnos.limite: desaparecio · máximo 2 → '],
  ],
  'ejecutar dos veces no borra la nota': [[DOS, TRES, TRES], [SUBE]],
  'el siguiente cambio del proyecto renueva la nota': [[DOS, TRES, { ...TRES, 'b.js': 'x();\n' }], []],
  'si cambia el código y no su marca, se anota': [
    [DOS, con('máximo 2', 'return 2;')], ['a.js:2 · turnos.limite: codigo ·  → '],
  ],
  'si solo cambia el formato, no se anota': [[DOS, con('máximo 2', '\n  return 1\n')], []],
  'mover la marca con su código a otro archivo no es un cambio': [[DOS, { 'otro/b.js': DOS['a.js'] }], []],
  'dejar de proteger una carpeta se anota': [
    [enMd('@atlas! pagos: fijo (src/)'), enMd('@atlas! pagos: fijo')],
    ['README.md:1 · pagos: decision · fijo (src) → fijo'],
  ],
  'si cambia el JSON del que habla el README, se anota': [
    [HORA, { ...HORA, 'datos.json': '{"hora":15}' }], ['README.md:1 · avisos.hora: archivo ·  → '],
  ],
};

for (const [caso, [versiones, anotado]] of Object.entries(CASOS)) {
  test(caso, (t) => {
    const { cambios } = vida(t, ...versiones);
    assert.deepEqual(cambios.map(({ marca, clase, antes, ahora, donde }) => (
      `${donde} · ${marca}: ${clase} · ${antes.join(', ')} → ${ahora.join(', ')}`)), anotado);
  });
}
