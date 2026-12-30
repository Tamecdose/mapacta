import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { construirIndice } from '../src/indice.mjs';
import { gimnasio, vida } from './ayuda.mjs';

const LECTURA = new URL('./fixtures/gimnasio.lectura.json', import.meta.url);
const F = 'export function f() {}\n';
const tiposDeAviso = (indice) => indice.avisos.map(({ tipo }) => tipo);

// Ahí están también las marcas que se nombran entre sí y el orden de las tareas y de las zonas.
test('el gimnasio da el índice de referencia', () => {
  assert.deepEqual(construirIndice(JSON.parse(readFileSync(LECTURA))), gimnasio());
});

test('una decisión sobre una carpeta protege todo lo de dentro, y la ruta se busca desde su README', (t) => {
  const { protegidas, marcas } = vida(t, {
    'web/README.md': '<!-- @atlas! pagos: no se toca (src/pagos/) -->\n',
    'web/src/pagos/a.js': `x();\n// @atlas pagos.cuota: la cuota\n${F}`,
    'src/pagos/a.js': `x();\n// @atlas pagos.otra: x\n${F}`,
  });
  assert.deepEqual(protegidas, [{ de: 'pagos', decision: 'no se toca', rutas: ['web/src/pagos'] }]);
  assert.deepEqual(marcas.map(({ nombre, heredadas }) => [nombre, heredadas]),
    [['pagos.otra', []], ['pagos.cuota', [{ de: 'pagos', decision: 'no se toca' }]]]);
});

test('en el README, cada línea con su ruta habla de esa ruta, y las demás, del lugar de la marca', (t) => {
  const { protegidas, marcas: [marca] } = vida(t, {
    'README.md': '<!-- @atlas riego.parcelas: están en parcelas.json -->\n'
      + '<!-- @atlas!: los menores no riegan solos -->\n<!-- @atlas!: sale a las 19:00 (avisos.json) -->\n',
    'parcelas.json': '{}', 'avisos.json': '{}',
  });
  assert.equal(marca.archivo, 'parcelas.json');
  assert.deepEqual(protegidas.map(({ decision, rutas }) => [decision, rutas]), [
    ['los menores no riegan solos', ['parcelas.json']], ['sale a las 19:00', ['avisos.json']],
  ]);
});

test('las áreas sin zona van detrás, por orden alfabético, y al final, sin nombre, la de las marcas sin área', (t) => {
  const { zonas, areas, marcas } = vida(t, {
    'README.md': '<!-- @atlas zona.diario: c -->\n',
    'a.js': `x();\n// @atlas\n${F}${['c.uno', 'b.dos', 'á.tres'].map((marca, i) => (
      `// @atlas ${marca}: x\nfunction g${i}() {}\n`)).join('')}`,
  });
  assert.deepEqual(zonas, [{ nombre: 'diario', areas: ['c'] }, { nombre: null, areas: ['á', 'b', null] }]);
  assert.deepEqual(areas.map(({ nombre }) => nombre), ['c', 'á', 'b', null]);
  assert.deepEqual(marcas.map(({ nombre }) => nombre), ['c.uno', 'á.tres', 'b.dos', 'a.js#f']);
});

test('cada problema da su aviso, con el lugar y el texto completo', (t) => {
  const casos = {
    'nombre-repetido': `x();\n// @atlas a.b: x\n${F}// @atlas a.b: y\nfunction g() {}\n`,
    'nombre-parecido': `x();\n// @atlas a.envío: x\n${F}// @atlas a.envio: y\nfunction g() {}\n`,
    huerfana: 'x();\n// @atlas! a.b: máximo 12\n\ny();\n',
    'no-reconocida': 'x();\n// @atlas! a.b: máximo 12\nif (a) {}\n',
    'mal-escrita': `x();\n// @atlas a.b - x\n${F}`,
    incompleta: `x();\n// @atlas! a.b\n${F}`,
    'mencion-inexistente': `x();\n// @atlas a.b: junto con a.nada\n${F}`,
  };
  for (const [tipo, codigo] of Object.entries(casos)) {
    const indice = vida(t, { 'a.js': codigo });
    assert.deepEqual(tiposDeAviso(indice), [tipo]);
    assert.match(indice.avisos[0].cita, /@atlas/);
    assert.match(indice.avisos[0].lugares[0], /^a\.js:\d+$/);
    // La decisión de una marca mal puesta sigue en el índice.
    if (tipo === 'huerfana') assert.deepEqual(indice.marcas[0].decisiones, ['máximo 12']);
  }
  const enElReadme = {
    '@atlas! a: no se toca (src/nada/)': 'mencion-inexistente',
    // En una tarea basta con que tenga forma de nombre o de ruta.
    '@atlas tarea.x: revisar aviso.lleno': 'mencion-inexistente',
    '@atlas tarea.x: revisar src/nada': 'mencion-inexistente',
    '@atlas zona.x: nada': 'area-inexistente',
  };
  for (const [marca, tipo] of Object.entries(enElReadme)) {
    assert.deepEqual(tiposDeAviso(vida(t, { 'README.md': `<!-- ${marca} -->\n` })), [tipo]);
  }
  // Un archivo que no se lee bien no es una marca: solo se dice cuál es.
  const [{ tipo, lugares, cita }] = vida(t, { 'a.js': '// @atlas a.b: x\nfunction f( {\n' }).avisos;
  assert.deepEqual([tipo, lugares, cita], ['archivo-omitido', ['a.js'], '']);
});

test('lo que no es claramente una ruta ni una marca no da avisos falsos', (t) => {
  // `a` es un área, pero `a.json` es un archivo.
  const frase = 'usa Node.js y/o package.json, @/lib/x.ts, 24/7 y v1.2 (ver nota), y guarda a.json';
  assert.deepEqual(vida(t, { 'a.js': `x();\n// @atlas a.b: ${frase}\n${F}` }).avisos, []);
});
