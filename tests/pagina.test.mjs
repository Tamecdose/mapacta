// Comprueba MAPACTA.html sin navegador: que los datos no se salgan de su sitio, que la página no pida nada de
// fuera, qué va en cada columna y qué dice cada lista. Sus reglas se prueban en reglas.test.mjs y pasos.test.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createContext, Script } from 'node:vm';

import { escribirPagina, PARTES } from '../src/pagina.mjs';
import { leerTexto } from '../src/textos.mjs';
import { gimnasio, paginaCon } from './ayuda.mjs';

const GIMNASIO = gimnasio();
const BLOQUE_DE_DATOS = /<script type="application\/json" id="datos">([^]*?)<\/script>/;

const sinDatos = (pagina) => pagina.replace(BLOQUE_DE_DATOS, '');
// La página sin los datos de nadie: lo mismo para todos los proyectos.
const VACIA = sinDatos(escribirPagina(GIMNASIO));

const nombres = (cosas) => cosas.map(({ nombre }) => nombre).join(' ');

// ── La página ──

test('empieza en el doctype, lleva la firma al principio y todas sus partes, sin las notas de Mapacta', () => {
  assert.ok(VACIA.startsWith('<!doctype html>\n<html lang="es">'));
  assert.ok(VACIA.slice(0, 1000).includes('<meta name="generator" content="Generado por Mapacta">'));
  for (const parte of PARTES) assert.match(leerTexto(`pagina/${parte}`), /^(?:\/\/|\/\*|<!--) @atlas /, parte);
  // Si una parte no llega, su hueco dice «undefined».
  assert.doesNotMatch(VACIA, /@atlas|\{\{|^undefined$/m);
});

test('no pide nada de fuera, y ningún texto se convierte en HTML ni en código', () => {
  const sinElNombre = VACIA.replaceAll('http://www.w3.org/2000/svg', '');
  assert.doesNotMatch(sinElNombre, /https?:|\bsrc=|<link|@import|url\(|fetch\(|XMLHttpRequest|import\(/);
  assert.match(VACIA, /Content-Security-Policy" content="default-src 'none'/);
  assert.doesNotMatch(VACIA, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function/);
});

test('el índice llega tal cual, y ningún texto del proyecto se sale de su bloque', () => {
  const malo = '</script><img src=x onerror=alert(1)> <!-- <script> $& $1 $` $\' $$ {{datos}} \u2028 \\ "';
  const indice = gimnasio();
  indice.proyecto.nombre = malo;
  Object.assign(indice.marcas[1], { nombre: `reservas.${malo}`, decisiones: [malo], archivo: `src/${malo}.ts` });
  const pagina = escribirPagina(indice);
  assert.deepEqual(JSON.parse(BLOQUE_DE_DATOS.exec(pagina)[1]), indice);
  assert.ok(!pagina.includes('<img'));
  assert.equal(sinDatos(pagina), VACIA);
});

/** Lo que escribe la página al arrancar, sin navegador: todo lo que le pide al documento existe y está vacío. */
function arrancar(hash, indice = GIMNASIO) {
  const escrito = [];
  const nada = new Proxy(() => {}, {
    get: (_, clave) => {
      if (clave === 'textContent') return JSON.stringify(indice);
      if (clave === Symbol.toPrimitive) return () => '';
      return clave === Symbol.iterator ? [][Symbol.iterator] : nada;
    },
    apply: (_, quien, lista) => {
      escrito.push(...lista);
      return nada;
    },
    set: () => true,
  });
  const [, codigo] = /<script>\n([^]*?)<\/script>/.exec(VACIA);
  new Script(codigo).runInContext(createContext(
    { document: nada, window: nada, matchMedia: nada, innerWidth: 0, location: { hash }, URLSearchParams }));
  return escrito;
}

/** Cada vista, con el título de su panel y el enlace por el que se sale de él. */
const VISTAS = {
  '': 'Por dónde empezar · ',
  'ver=otra&mira=x': 'Por dónde empezar · ',
  'lista=dudas': 'Por confirmar · Cerrar',
  'lista=constructor': 'Por dónde empezar · Cerrar',
  'buscar=clase': 'Resultados · Cerrar',
  'tarea=cambiar-cupo': 'Cambiar cupo · Cerrar',
  'tarea=cambiar-cupo&marca=reservas.cupo': 'Cupo · Volver',
  'area=reservas': 'Reservas · Cerrar',
  'marca=nada': 'No está en el mapa · Cerrar',
  // Sin nada elegido, de ejemplo sale lo que más se nota.
  'ver=conexiones': 'Enviar · Ver en el mapa',
  'ver=conexiones&marca=reservas.cupo': 'Cupo · Ver en el mapa',
  'ver=conexiones&marca=reservas.cupo&buscar=clase': 'Resultados · Volver',
  'ver=conexiones&marca=reservas.cupo&mira=reservas': 'Reservas · Volver',
  'ver=conexiones&marca=nada': 'No está en el mapa · Ver en el mapa',
};

for (const [vista, cabecera] of Object.entries(VISTAS)) {
  test(`la página se abre en «${vista}»: ${cabecera}`, () => {
    const escrito = arrancar(`#${vista}`);
    // El panel se escribe el último.
    const titulo = escrito[escrito.lastIndexOf('h2') + 1];
    const salida = escrito.find((uno) => ['Cerrar', 'Volver', 'Ver en el mapa'].includes(uno));
    assert.equal(`${titulo} · ${salida ?? ''}`, cabecera);
    const sinMarcas = { ...GIMNASIO, zonas: [], areas: [], tareas: [], marcas: [], protegidas: [] };
    assert.ok(arrancar(`#${vista}`, sinMarcas).includes('Mapa'), 'sin ninguna marca también se dibuja');
  });
}

// ── Lo que toca cada paso de una tarea ──

test('un paso lleva a su marca o a todo lo que habla de ese archivo o esa carpeta', () => {
  const { cosasDelPaso } = paginaCon(GIMNASIO);
  const lleva = (paso) => nombres(cosasDelPaso(paso));
  assert.equal(lleva({ marca: 'reservas.cupo' }), 'reservas.cupo');
  assert.equal(lleva({ ruta: 'datos/salas.json' }), 'datos.salas');
  assert.equal(lleva({ ruta: 'src/avisos.ts' }), 'avisos.lleno avisos.enviar avisos.recordatorio');
  assert.equal(lleva({ ruta: 'src/pagos' }), 'pagos', 'una carpeta, a su área');
  assert.equal(lleva({ ruta: 'src/pagos/cuota.ts' }), '');
});

// ── Qué es columna y qué es fila ──

/** Los grupos del mapa, en una línea: «título: filas | título: filas». */
function gruposDe(indice) {
  return paginaCon(indice).grupos.map(({ titulo, cosas }) => `${titulo}: ${nombres(cosas)}`).join(' | ');
}

/** El gimnasio sin zonas y con tantas marcas en «reservas» como se pida. */
function sinZonas(cuantas) {
  const indice = gimnasio();
  indice.zonas = [{ nombre: null, areas: indice.areas.map(({ nombre }) => nombre) }];
  indice.marcas = Array.from({ length: cuantas }, (_, i) => ({ ...indice.marcas[0], nombre: `reservas.r${i}` }));
  return indice;
}

test('con zonas, cada columna es una zona y cada fila un área; sin ellas, un área y un lugar', () => {
  assert.equal(gruposDe(GIMNASIO), 'Diario: reservas avisos | Administración: pagos datos');
  assert.equal(gruposDe(sinZonas(2)), 'Reservas: reservas.r0 reservas.r1 | Avisos:  | Pagos:  | Datos: ');
  assert.match(gruposDe(sinZonas(60)), /^Reservas: reservas\.r0 /);
  assert.equal(gruposDe(sinZonas(61)), ': reservas avisos pagos datos', 'con más de 60, solo las áreas');
});

test('una columna larga se parte sin perder ni repetir filas, y la que sigue lo dice', () => {
  const suyos = paginaCon(sinZonas(25)).grupos.filter(({ tema }) => tema.nombre === 'reservas');
  assert.equal(suyos.map(({ sigue, cosas }) => `${sigue} ${cosas.length}`).join(), 'false 9,true 9,true 7');
  assert.equal(new Set(suyos.flatMap(({ cosas }) => cosas)).size, 25);
});

test('las marcas sin área van en una que se llama así, para poder abrirla', () => {
  const indice = gimnasio();
  indice.marcas[0].area = null;
  indice.areas.push({ ...indice.areas[0], nombre: null });
  indice.zonas.push({ nombre: null, areas: [null] });
  assert.match(gruposDe(indice), / \| Lo demás: sin tema$/);
  assert.equal(paginaCon(indice).marcas[0].area, 'sin tema');
});

// ── Lo que sale en las listas de arriba ──

/** Una lista: el número de su botón y, de cada entrada, de qué habla, su frase, qué dice abierta y qué contestar. */
function listaDe(clave, cambio) {
  const { LISTAS, totalDe } = paginaCon({ ...gimnasio(), ...cambio });
  const entradas = LISTAS[clave].entradas.map(({ nombre, titulo, frase, dice, pedir }) => (
    [nombre ?? titulo, frase, dice, pedir ?? null]));
  return JSON.parse(JSON.stringify([totalDe(clave), ...entradas]));
}

test('un aviso dice qué pasa, dónde, en qué marca y qué pedirle a la IA', () => {
  const avisos = [{ tipo: 'huerfana', texto: 'Nada debajo.', lugares: ['a.ts:9', 'b.ts:1'],
    cita: '@atlas! a.c: x\n@atlas!: y' }];
  assert.deepEqual(listaDe('avisos', { avisos }), [1,
    ['Nada debajo.', 'a.ts:9, b.ts:1', [['', ['@atlas! a.c: x', '@atlas!: y']]], 'corrige el aviso de a.ts:9']]);
});

test('las dudas de un lugar se cuentan una a una y se confirman juntas; si no tiene nombre, por su sitio', () => {
  const [marca] = GIMNASIO.marcas;
  const dudas = ['supuse que sí', 'supuse que no'];
  const conDudas = (mas) => listaDe('dudas', { marcas: [{ ...marca, dudas, ...mas }] });
  assert.deepEqual(conDudas({}), [2,
    [marca.nombre, 'supuse que sí; supuse que no', [['', dudas]], `confirmo ${marca.nombre}`]]);
  assert.equal(conDudas({ automatica: true, donde: 'src/a.ts:2' })[1].at(-1), 'confirmo src/a.ts:2');
});

test('un cambio dice el antes y el ahora, y no pide nada', () => {
  const cambio = (clase, antes, ahora) => ({ marca: 'a.b', clase, antes, ahora, donde: 'a.ts:2' });
  assert.deepEqual(listaDe('cambios', { cambios: [
    cambio('decision', ['máximo 8'], ['máximo 12']),
    cambio('desaparecio', ['una sala'], []),
    cambio('codigo', [], []),
  ] }), [3,
    ['a.b', 'Cambió una decisión: máximo 12', [['Antes', ['máximo 8']], ['Ahora', ['máximo 12']]], null],
    ['a.b', 'Desapareció una decisión: una sala', [['Antes', ['una sala']], ['Ahora', ['ya no está escrita']]], null],
    ['a.b', 'Cambió su código', [['Cambió su código', []]], null],
  ]);
});

test('al abrir un lugar, de lo que cambió no se repite lo que ya se leyó más arriba', () => {
  const { nombre: marca, descripcion: antes, decisiones: ahora, donde } = GIMNASIO.marcas[2];
  const cambios = [{ marca, clase: 'decision', antes, ahora, donde }];
  const escrito = arrancar(`#marca=${marca}`, { ...GIMNASIO, cambios });
  assert.deepEqual(escrito.filter((uno) => ['Antes', 'Ahora'].includes(uno)), ['Antes']);
});
