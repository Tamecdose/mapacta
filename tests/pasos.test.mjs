// Comprueba las cuentas de «Conexiones» sin navegador: en qué columna sale cada lugar, por dónde le llega el
// cambio, de qué depende el punto de partida y con qué frases se cuenta.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { gimnasio, paginaCon } from './ayuda.mjs';

const REGLAS = paginaCon(gimnasio());

/**
 * Marcas de mentira. Cada texto dice dónde se nota, un paso detrás de otro: «a.dos | a.tres<a.dos». Detrás de «<»
 * va aquello por lo que llega; «código» es código sin marca.
 */
function marcasCon(donde) {
  return Object.entries(donde).map(([nombre, texto]) => {
    const afecta = texto.split('|').flatMap((paso, i) => paso.split(' ').filter(Boolean).map((uno) => {
      const [suyo, por = ''] = uno.split('<');
      const quienes = por.split('+').filter(Boolean);
      return { nombre: suyo, paso: i + 1, por: quienes.map((una) => (una === 'código' ? null : una)) };
    }));
    const [area, titulo] = nombre.split('.');
    const sueltos = texto.includes('código') ? [{ elemento: 'pintar', donde: 'a.js:3' }] : [];
    return { clase: 'marca', nombre, titulo, area, afecta, descripcion: [], decisiones: [], heredadas: [],
      juntas: [], sueltos, pruebas: [], seSabe: true, sitio: `${area}.js:${nombre.length}` };
  });
}

// El precio lo usan el total y la etiqueta; el total, el cobro y la factura; y todos menos el total, el botón.
const TIENDA = marcasCon({
  'precios.precio': 'caja.total vitrina.etiqueta '
    + '| caja.cobro<caja.total caja.factura<caja.total pagina.boton<vitrina.etiqueta',
  'vitrina.etiqueta': 'pagina.boton',
  'caja.total': 'caja.cobro caja.factura | pagina.boton<caja.cobro+caja.factura',
  'caja.cobro': 'pagina.boton',
  'caja.factura': 'pagina.boton',
  'pagina.boton': '',
});

const llamada = (nombre, marcas = TIENDA) => marcas.find((una) => una.nombre === nombre);
const nombres = (cosas) => [...cosas].map((una) => una.titulo ?? una).join(' ');

/** Lo que dibuja la página al partir de una marca, con lo que se le cambie. */
function partida(nombre, marcas = TIENDA, cambio = {}) {
  const suya = llamada(nombre, marcas);
  const origen = { ...suya, ...cambio };
  return { origen, suyas: [origen], ...REGLAS.pasosDesde(origen, marcas), apoyos: REGLAS.apoyosDe([suya], marcas) };
}

/** Los pasos en una línea: cada lugar con aquello por lo que le llega. */
const enTexto = ({ pasos, porDonde }) => pasos.map((paso) => (
  paso.map((lugar) => `${lugar.titulo}(${nombres(porDonde.get(lugar))})`).join(' '))).join(' | ');

// ── Dónde se nota y de qué depende ──

test('cada paso trae sus lugares, y cada lugar, todo aquello por lo que le llega', () => {
  assert.equal(enTexto(partida('precios.precio')),
    'total(precio) etiqueta(precio) | cobro(total) factura(total) boton(etiqueta)');
  assert.equal(enTexto(partida('caja.total')), 'cobro(total) factura(total) | boton(cobro factura)');
});

test('lo que solo se alcanza por código fuera del mapa va detrás de él, en el segundo paso', () => {
  const marcas = marcasCon({ 'a.uno': '| a.dos<código | a.tres<a.dos', 'a.dos': '', 'a.tres': '' });
  assert.equal(enTexto(partida('a.uno', marcas)), ' | dos(código fuera del mapa) | tres(dos)');
});

test('depende de lo que llega hasta él en un paso o por código fuera del mapa; un área, sin contar lo suyo', () => {
  assert.equal(nombres(partida('pagina.boton').apoyos), 'etiqueta cobro factura');
  assert.equal(nombres(partida('precios.precio').apoyos), '');
  const marcas = marcasCon({ 'a.uno': 'a.tres | a.dos<código+a.tres', 'a.dos': '', 'a.tres': 'a.dos' });
  assert.equal(nombres(partida('a.dos', marcas).apoyos), 'uno tres');
  assert.equal(nombres(REGLAS.apoyosDe(TIENDA.filter(({ area }) => area === 'caja'), TIENDA)), 'precio');
});

test('al mirar un lugar se enciende por dónde le llega el cambio y a dónde pasa, y nada más', () => {
  const { porDonde } = partida('precios.precio');
  const tramo = (nombre) => nombres(REGLAS.tramoDe([llamada(nombre)], porDonde));
  assert.equal(tramo('vitrina.etiqueta'), 'etiqueta precio boton');
  assert.equal(tramo('caja.cobro'), 'cobro total precio');
});

// ── Cómo se coloca ──

test('cada paso va en su columna; si no caben, la última junta todo lo que queda más lejos', () => {
  const pasos = ['b', 'c', 'd', 'e'].map((lugar) => [lugar]);
  assert.equal(JSON.stringify(REGLAS.enColumnas(pasos, 3)), '[["b"],["c"],["d","e"]]');
  assert.equal(REGLAS.enColumnas(pasos, 5), pasos);
});

test('en una columna, cada tema va a la altura de aquello por lo que se nota', () => {
  const marcas = marcasCon({ 'a.a': '', 'a.b': '', 'x.ultimo': '', 'y.primero': '', 'y.segundo': '' });
  const [a, b, ultimo, primero, segundo] = marcas;
  // El segundo se nota por los dos, así que va entre ellos.
  const porDonde = new Map([[ultimo, [b]], [segundo, [a, b]], [primero, [a]]]);
  const bloques = REGLAS.enBloques([ultimo, segundo, primero], porDonde, [a, b]);
  assert.equal(bloques.map(({ area, lugares }) => `${area}: ${nombres(lugares)}`).join(' | '),
    'y: primero segundo | x: ultimo');
});

test('una línea va de un borde a otro y acaba en punta', () => {
  assert.equal(REGLAS.trazoDe([0, 10], [40, 50]), 'M0,10C20,10 20,50 40,50M34,46L40,50L34,54');
});

// ── Cómo se cuenta ──

test('dice por qué sale cada lugar: el camino entero y a dónde pasa el cambio después', () => {
  const porQue = (nombre, desde, marcas) => (
    REGLAS.porQueSale(llamada(nombre, marcas), partida(desde, marcas)).join(' '));
  assert.equal(porQue('pagina.boton', 'caja.total'), '«total» → «cobro» → «boton» También llega por «factura».');
  assert.equal(porQue('precios.precio', 'caja.total'), 'Si esto cambia, puede notarse en «total».');
  assert.equal(porQue('caja.total', 'precios.precio'),
    'Si cambia «precio», puede notarse aquí. De aquí pasa a «cobro» y «factura».');
  assert.equal(porQue('vitrina.etiqueta', 'caja.total'), '', 'lo que no está en el dibujo no tiene un porqué');
  const marcas = marcasCon({ 'a.uno': '| a.dos<código | a.tres<a.dos', 'a.dos': '', 'a.tres': '' });
  assert.equal(porQue('a.dos', 'a.uno', marcas), '«uno» → código fuera del mapa → «dos» De aquí pasa a «tres».');
});

/** La frase que resume qué pasaría. */
function frase(nombre, cambio, comoSeCuenta) {
  const { origen, pasos } = partida(nombre, TIENDA, cambio);
  return REGLAS.fraseDeImpacto(origen, pasos, { sinLeer: 0, ...comoSeCuenta });
}
const SUELTO = { sueltos: [{ elemento: 'pintar', donde: 'a.js:3' }] };

test('resume qué pasaría en una frase: en «Conexiones» cuenta los lugares y en el mapa los nombra', () => {
  assert.equal(frase('precios.precio'), 'Si cambias «precio», puede notarse en 5 lugares.');
  assert.equal(frase('caja.total', SUELTO, { conNombres: true }),
    'Puede notarse en «cobro» y «factura», en 1 trozo de código fuera del mapa y, a través de ellos, en 1 lugar más.');
  assert.equal(frase('caja.cobro', SUELTO, { esEjemplo: true }),
    'Por ejemplo, si cambias «cobro», puede notarse en 1 lugar y en 1 trozo de código fuera del mapa.');
});

test('dice si no encontró nada o si no pudo mirar, también cuando algo encontró', () => {
  const nada = 'Mapacta no encontró otro lugar del código donde se note';
  assert.equal(frase('pagina.boton'), `${nada}.`);
  assert.equal(frase('pagina.boton', {}, { sinLeer: 1 }), `${nada}, pero no pudo leer 1 archivo.`);
  assert.equal(frase('pagina.boton', { pruebas: ['a.test.js'] }), 'Mapacta solo encontró pruebas donde se note.');
  assert.equal(frase('pagina.boton', { seSabe: false }),
    'Mapacta no sabe dónde más puede notarse: pídele a tu IA que lo busque.');
  for (const algo of [frase('caja.cobro', { seSabe: false }), frase('caja.cobro', {}, { sinLeer: 2 })]) {
    assert.match(algo, /en 1 lugar\. Puede haber más: Mapacta no pudo mirarlo todo\.$/);
  }
});

/** Lo que se copia para la IA, línea a línea. */
const encargo = (una) => REGLAS.encargoPara(una, TIENDA).split('\n');

test('lo que se copia para la IA lleva qué, dónde y lo decidido, y deja una frase para terminar', () => {
  assert.deepEqual(encargo(partida('caja.total', TIENDA, { descripcion: ['suma el pedido', 'con envío'],
    decisiones: ['sin decimales'], heredadas: [{ de: 'caja', decision: 'no se toca sin permiso' }],
    juntas: ['vitrina.etiqueta'], pruebas: ['caja.test.js'],
    sueltos: [...SUELTO.sueltos, { elemento: null, donde: 'b.js:9' }] })), [
    'Quiero cambiar «total»: caja.total (caja.js:10).',
    'Qué es: suma el pedido.',
    'Ya decidí esto: sin decimales.',
    'Ya decidí esto: no se toca sin permiso.',
    'Revisa también: vitrina.etiqueta (vitrina.js:16).',
    'Puede notarse en: caja.cobro (caja.js:10), caja.factura (caja.js:12).',
    'Lo usa este código fuera del mapa: pintar (a.js:3), b.js:9.',
    'Más lejos, puede notarse en: pagina.boton (pagina.js:12).',
    'Pruebas que conviene repetir: caja.test.js.',
    'Revisa tú en el código esos lugares y quién más los usa.',
    'Cuéntame, en pocas palabras y sin tecnicismos, qué voy a notar yo.',
    'Si algo choca con lo que ya decidí, pregúntame antes de tocarlo.',
    'Lo que quiero es: ',
  ]);
});

test('lo que se copia de un tema dice qué tiene dentro; y no confunde no saber con no encontrar', () => {
  const tema = { ...llamada('pagina.boton'), clase: 'area', nombre: 'caja', titulo: 'Caja', sitio: 'src/caja' };
  const suyas = [{ ...llamada('caja.cobro'), decisiones: ['solo efectivo'] }];
  const lineas = (seSabe) => encargo({ ...REGLAS.pasosDesde(tema, TIENDA), origen: { ...tema, seSabe }, suyas });
  assert.deepEqual(lineas(true).slice(0, 4), ['Quiero cambiar el tema «Caja»: caja (src/caja).',
    'Dentro tiene: caja.cobro (caja.js:10).', 'Ya decidí esto: solo efectivo.',
    'Mapacta no encontró dónde más se nota: búscalo tú en el código.']);
  assert.match(lineas(false)[3], /^Mapacta no sabe dónde más se nota: /);
});

test('lo que se copia dice dónde se abre cada cosa, y nombra como mucho 30', () => {
  const enSuSitio = (...cuales) => REGLAS.enSuSitio(cuales.map((nombre) => llamada(nombre, REGLAS.todo)));
  assert.equal(enSuSitio('reservas.cupo', 'datos.salas', 'pagos', 'reservas'),
    'reservas.cupo (src/ajustes.ts:3), datos.salas (datos/salas.json), pagos (src/pagos), reservas');
  assert.match(enSuSitio(...Array(32).fill('proyecto')), /^(?:proyecto \(README\.md:1\)(?:, )?){30} y\s2\smás$/);
});
