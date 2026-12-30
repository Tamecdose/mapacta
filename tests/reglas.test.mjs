// Comprueba las reglas de la página que no necesitan navegador: cómo se busca, cómo se reparte el mapa y cómo se
// resume cada cosa.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { gimnasio, paginaCon } from './ayuda.mjs';

const GIMNASIO = gimnasio();
const REGLAS = paginaCon(GIMNASIO);
const [UNA] = GIMNASIO.marcas;

// ── Buscar ──

/** Los nombres de las tareas y los lugares que encuentra una búsqueda, en el gimnasio o en un índice cambiado. */
function buscar(escrito, cambio) {
  const { buscar: buscarEn, marcas, tareas } = cambio ? paginaCon({ ...GIMNASIO, ...cambio }) : REGLAS;
  const { relacionadas, halladas } = buscarEn(escrito, marcas, tareas);
  return [...relacionadas, ...halladas].map(({ nombre }) => nombre).join(' ');
}

/** Marcas y tareas de mentira: { nombre: frase }. */
const fichasCon = (frases) => Object.entries(frases).map(([nombre, frase]) => ({ ...UNA, nombre, elemento: '',
  archivo: '', linea: null, donde: '', descripcion: [frase], decisiones: [], lugares: [] }));

test('una frase encuentra lo mismo que sus palabras importantes, sin mirar tildes, mayúsculas ni plurales', () => {
  for (const escrito of ['cambiar cupo', 'quiero cambiar el cupo', '¿Cambiar los CUPOS?']) {
    assert.equal(buscar(escrito), 'cambiar-cupo reservas.cupo', escrito);
  }
  for (const escrito of ['¿qué decidí sobre la sala?', '¿cuántas salas puede tener cada una?']) {
    assert.equal(buscar(escrito), buscar('sala'), escrito);
  }
  assert.equal(buscar('CANCELACIONES'), 'reservas.cancelacion');
  for (const escrito of ['alcanzó', 'alcanzo']) assert.equal(buscar(escrito), 'avisos.lleno', escrito);
});

test('si nada tiene todas las palabras, sale lo que tiene más y, detrás, lo que se queda cerca', () => {
  assert.equal(buscar('cancelar la clase una hora antes por la lluvia'), 'reservas.cancelacion reservas.reservar');
});

test('primero sale lo que lleva las palabras en el título; una tarea, si tiene más de la mitad', () => {
  const marcas = fichasCon({ 'a.b': 'avisa del precio', 'a.precio': '' });
  assert.equal(buscar('el precio', { marcas, tareas: [] }), 'a.precio a.b');
  const tareas = fichasCon({ 'cambiar-precio': '', 'cambiar-sala': '' });
  const torta = fichasCon({ 'a.torta': 'cambiar el precio de una torta' });
  assert.equal(buscar('cambiar el precio de la torta', { marcas: torta, tareas }), 'cambiar-precio a.torta');
});

test('se busca por archivo, por el nombre del código y desde el principio de cada palabra; si no está, nada', () => {
  assert.equal(buscar('src/avisos.ts'), 'avisos.lleno avisos.enviar avisos.recordatorio');
  assert.equal(buscar('horasParaCancelar'), 'reservas.cancelacion');
  for (const escrito of ['viar', '', 'la', 'submarino']) assert.equal(buscar(escrito), '', escrito);
});

test('una palabra corta tiene que estar entera; de una larga basta el principio', () => {
  const marcas = fichasCon({ 'a.uno': 'el pan de 30 panes', 'a.dos': 'la pantalla', 'a.tres': '3 clases' });
  const encontradas = ['pan', '3', 'panta'].map((escrito) => buscar(escrito, { marcas, tareas: [] }));
  assert.deepEqual(encontradas, ['a.uno', 'a.tres', 'a.dos']);
});

// ── Decir algo en poco sitio ──

test('una frase larga se queda en su primera pausa; una corta va entera', () => {
  const sinPausa = 'lo que tiene que saber quien llega tarde a una clase que ya empezó hace rato';
  for (const [frase, corta] of [
    ['doce por clase: no cabe más gente', 'doce por clase: no cabe más gente'], [sinPausa, sinPausa],
    ['hora (0 a 23) del aviso del día anterior; la usa avisos.pendientes en riego.js',
      'hora (0 a 23) del aviso del día anterior'],
  ]) assert.equal(REGLAS.fraseCorta(frase), corta);
});

test('de una lista larga salen los primeros y cuántos quedan; uno solo no se esconde', () => {
  const largo = 'x'.repeat(80);
  assert.equal(REGLAS.enumerar(['Cupo', 'Sala']), 'Cupo, Sala');
  assert.equal(REGLAS.enumerar(Array(9).fill('Dieciséis letras')),
    'Dieciséis letras, Dieciséis letras y\u00a07\u00a0más');
  assert.equal(REGLAS.enumerar([largo, 'Sala', 'Cupo']), `${largo} y\u00a02\u00a0más`);
  assert.equal(REGLAS.enumerar([largo, 'Sala']), `${largo}, Sala`);
  assert.equal(REGLAS.juntar([...'abcdefghi']), 'a, b, c, d, e, f y\u00a03\u00a0más');
});

test('varios nombres se leen como una frase', () => {
  for (const [nombres, frase] of [
    [['«Cupo»'], '«Cupo»'], [['«Cupo»', '«Sala»', '«Hora»'], '«Cupo», «Sala» y «Hora»'],
    [['«Cupo»', '«Índice»'], '«Cupo» e «Índice»'], [['«Cupo»', '«Hielo»'], '«Cupo» y «Hielo»'],
  ]) assert.equal(REGLAS.juntar(nombres), frase);
});

test('de una tarea no se repite la frase que solo enumera sus lugares', () => {
  const lugares = [{ marca: 'reservas.cupo' }, { ruta: 'src/pagos' }];
  assert.equal(REGLAS.soloEnumera('revisar reservas.cupo y src/pagos/', lugares), true);
  assert.equal(REGLAS.soloEnumera('revisar reservas.cupo, src/pagos/ y avisar a Marta', lugares), false);
});

// ── Nombres ──

test('un nombre del código se lee como un título; una ruta se queda como está', () => {
  const titulos = ['maxPorSemana', 'exportarPDF', 'cambiar-cupo', 'aBcD'].map(REGLAS.comoTitulo);
  assert.deepEqual([...titulos, REGLAS.conMayuscula('src/pagos')],
    ['Max por semana', 'Exportar PDF', 'Cambiar cupo', 'A bc D', 'src/pagos']);
});

test('el código sin marca sale con su nombre, y un trozo entero, con su archivo y su línea', () => {
  const como = (elemento) => REGLAS.comoSeLlama({ elemento, donde: 'a.js:3' });
  assert.deepEqual(['facturaMensual', 'app.get /pagos'].map(como), ['facturaMensual', 'app.get /pagos']);
  for (const raro of ["$('persona').innerHTML", 'App: [dia, setDia]', 'app.listen()', 'default', null]) {
    assert.equal(como(raro), 'a.js:3');
  }
});

// ── Repartir el mapa ──

test('los grupos se reparten en orden, sin columnas vacías ni una más alta de lo necesario', () => {
  const repartir = (filas, caben) => REGLAS.repartir(filas.map((largo) => ({ cosas: Array(largo) })), caben)
    .map((columna) => columna.map(({ cosas }) => cosas.length).join('+')).join(' ');
  assert.equal(repartir([8, 8, 8, 8, 8], 5), '8 8 8 8 8');
  assert.equal(repartir([1, 1, 1, 1, 3, 4, 6], 5), '1+1+1 1+3 4 6');
  assert.equal(repartir([2, 2, 2], 1), '2+2+2');
});
