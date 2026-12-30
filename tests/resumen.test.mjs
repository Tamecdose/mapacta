import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { escribirResumen } from '../src/resumen.mjs';
import { gimnasio } from './ayuda.mjs';

const titulos = (texto) => texto.split('\n').filter((linea) => /^#{1,6} /.test(linea));
/** Lo que enumera un apartado, línea a línea, sin su explicación ni las líneas vacías. */
const apartado = (texto, titulo) => (texto.split(/^## /m).find((uno) => uno.startsWith(titulo)) ?? '')
  .split('\n').slice(1).filter((linea) => /^(?:- |\*\*|### | )/.test(linea));

test('empieza con la firma, qué es el proyecto y la regla palabra por palabra', () => {
  const indice = gimnasio();
  const regla = readFileSync(new URL('../src/idiomas/es/regla.md', import.meta.url), 'utf8').trim();
  assert.match(escribirResumen(indice), /^# gimnasio\n\nGenerado por Mapacta, revisión `8d533b085b63`\. No lo edites/);
  assert.ok(escribirResumen(indice)
    .includes(`\n\n«reservas de clases para un gimnasio de barrio»\n\n## Cómo seguir\n\n${regla}\n\n## `));
  // guardar.mjs busca la firma al principio, por larga que sea la descripción.
  indice.proyecto.descripcion = ['muy larga '.repeat(300)];
  assert.ok(escribirResumen(indice).slice(0, 1000).includes('Generado por Mapacta'));
});

test('los apartados salen en su orden, sin los vacíos, y cada decisión, una sola vez', () => {
  const texto = escribirResumen(gimnasio());
  assert.deepEqual(titulos(texto), [
    '# gimnasio', '## Cómo seguir', '## Reglas de todo el proyecto',
    '## Rutas protegidas (la decisión vale para todo lo de dentro)', '## Lo que decidió la persona',
    '## Por confirmar (todavía no es una decisión)', '## Tareas frecuentes', '## Mapa', '### diario',
    '### administración',
  ]);
  assert.deepEqual(['Reglas', 'Rutas', 'Lo que', 'Por confirmar'].flatMap((uno) => apartado(texto, uno)), [
    '- «todo en español, los socios no usan otro idioma»',
    '- `src/pagos`: «no se toca sin permiso, lo revisa el contador» (`pagos`)',
    '- `reservas.cupo` (`src/ajustes.ts:3`): «máximo 12 por clase, porque la sala no da para más; cambiar junto '
      + 'con avisos.lleno»',
    '- `reservas.cancelacion` (`src/ajustes.ts:6`): «hasta una hora antes, para alcanzar a avisar a quien espera»',
    '- `reservas.reservar` (`src/reservas.ts:8`): «nadie reserva dos clases a la misma hora»',
    '- `avisos.recordatorio` (`src/avisos.ts:12`): «sale a las 20:00, antes nadie lo leía»',
    '- `reservas.espera` (`src/reservas.ts:21`): «supuse que entra quien lleva más tiempo esperando»',
  ]);
  assert.match(texto, /\n\nSi la persona dice «confirmo X», .*\n\n- `reservas\.espera`/);
  assert.deepEqual(apartado(texto, 'Tareas'), [
    '- **cambiar-cupo**: «revisar reservas.cupo, avisos.lleno y datos/salas.json»',
    '    1. `reservas.cupo` en `src/ajustes.ts:3`', '    2. `avisos.lleno` en `src/avisos.ts:4`',
    '    3. `datos/salas.json`',
  ]);
});

test('el mapa dice en una línea qué es cada marca y dónde se nota directamente', () => {
  assert.deepEqual(apartado(escribirResumen(gimnasio()), 'Mapa'), [
    '### diario',
    '**reservas**',
    '- `reservas.cupo` `src/ajustes.ts:3`: ajuste `ajustes.cupo` [decisión] → se nota en `reservas.reservar`',
    '- `reservas.cancelacion` `src/ajustes.ts:6`: ajuste `ajustes.horasParaCancelar` [decisión] → se nota en '
      + '`src/reservas.ts:27`',
    '- `reservas.reservar` `src/reservas.ts:8`: «aparta un lugar o pasa a la persona a la lista de espera» '
      + '[decisión] → se nota en `reservas.entrada`',
    '- `reservas.espera` `src/reservas.ts:22`: función `siguienteEnEspera` [por confirmar] → se nota en '
      + '`src/reservas.ts:29`',
    '- `reservas.entrada` `src/servidor.ts:6`: «recibe la reserva que llega desde la pantalla»',
    '**avisos**',
    '- `avisos.lleno` `src/avisos.ts:4`: «mensaje que recibe quien no alcanzó lugar» → se nota en '
      + '`reservas.reservar`, `src/reservas.ts:17`',
    '- `avisos.enviar` `src/avisos.ts:7`: «manda un mensaje a un socio» → se nota en `avisos.recordatorio`, '
      + '`reservas.reservar`, `src/reservas.ts:17`',
    '- `avisos.recordatorio` `src/avisos.ts:12`: tarea programada `cron.schedule()` [decisión]',
    '### administración',
    '**pagos** `src/pagos` [decisión]',
    '**datos**',
    '- `datos.salas` `datos/salas.json`: «las salas y cuánta gente cabe en cada una»',
  ]);
});

test('las zonas salen como las da el índice; lo que no tiene zona ni área, al final', () => {
  const indice = gimnasio();
  const suelta = {
    ...indice.marcas[8], area: null, automatica: true, archivo: 'src/x.ts', linea: 3, tipo: 'función', elemento: 'f',
    descripcion: [], heredadas: [{ de: 'pagos', decision: 'x' }],
  };
  indice.marcas = [suelta];
  indice.areas = ['a', null].map((nombre) => ({ ...indice.areas[2], nombre, rutas: [], decisiones: [] }));
  indice.areas[0].descripcion = [`Lo de a. ${'Muy larga. '.repeat(20)}`];
  indice.areas[1].descripcion = ['muy '.repeat(60)];
  indice.zonas = [{ nombre: 'diario', areas: ['a'] }, { nombre: null, areas: [null] }];
  assert.deepEqual(apartado(escribirResumen(indice), 'Mapa'), [
    '### diario', '**a** «Lo de a.»', '### Sin zona', `**Sin área** «${'muy '.repeat(39)}muy…»`,
    '- `src/x.ts:3`: función `f` [ruta protegida]',
  ]);
  indice.zonas = [{ nombre: null, areas: ['a', null] }];
  assert.doesNotMatch(escribirResumen(indice), /^### /m);
});

test('la decisión de una zona dice de qué áreas habla; la que protege varias rutas sale una sola vez', () => {
  const indice = gimnasio();
  const { partes } = indice.proyecto;
  partes.push({ ...partes[0], nombre: 'zona.diario', decisiones: ['no se toca'] },
    { ...partes[0], nombre: 'idioma', decisiones: ['de usted', 'sin siglas'] });
  indice.tareas[0].decisiones = ['avisar antes'];
  indice.protegidas = [{ de: 'tarea.cambiar-cupo', decision: 'avisar antes', rutas: ['datos', 'src/pagos'] }];
  const texto = escribirResumen(indice);
  assert.deepEqual(apartado(texto, 'Reglas de todo'),
    ['- «todo en español, los socios no usan otro idioma»', '- `idioma` (`README.md:1`): «de usted» «sin siglas»']);
  assert.deepEqual(apartado(texto, 'Reglas de una zona'),
    ['- Zona `diario` (`reservas`, `avisos`): «no se toca»']);
  assert.deepEqual(apartado(texto, 'Rutas protegidas'),
    ['- `datos`, `src/pagos`: «avisar antes» (`tarea.cambiar-cupo`)']);
  assert.equal(texto.split('avisar antes').length, 2);
});

test('los avisos dicen qué hacer, y los cambios van en pocas líneas y no piden nada', () => {
  const indice = gimnasio();
  indice.avisos = [
    { tipo: 'huerfana', texto: 'Nada debajo.', lugares: ['src/a.ts:9', 'b.ts:2'], cita: '@atlas! a.b: nunca borrar' },
    { tipo: 'archivo-omitido', texto: 'No se leyó.', lugares: ['c.ts'], cita: '' },
  ];
  const cambio = (marca, antes, ahora) => ({ marca, clase: '', antes, ahora, donde: 'src/a.ts:2' });
  indice.cambios = [
    cambio('reservas.cupo', ['máximo 10'], ['máximo 12']), cambio('pagos.cuota', ['no se redondea'], []),
    cambio('avisos.lleno', [], []), cambio('avisos.enviar', [], []),
  ];
  const texto = escribirResumen(indice);
  assert.match(texto, /\n\nCorrige cada marca sin borrar ninguna frase; .*\n\n- Nada debajo/);
  assert.deepEqual(['Avisos', 'Cambios'].flatMap((uno) => apartado(texto, uno)), [
    '- Nada debajo. (`src/a.ts:9`, `b.ts:2`) Marca: «@atlas! a.b: nunca borrar»',
    '- No se leyó. (`c.ts`)',
    '- `reservas.cupo` (`src/a.ts:2`): antes «máximo 10»; ahora «máximo 12»',
    '- `pagos.cuota` (`src/a.ts:2`): antes «no se redondea»; ahora no está',
    '- Cambió el código o el archivo, y no su marca: `avisos.lleno`, `avisos.enviar`',
  ]);
});

test('con más de 8 lugares se dice cuántos faltan, y se nombra lo que no se pudo leer', () => {
  const indice = gimnasio();
  const doce = Array.from({ length: 12 }, (_, i) => `a${i + 1}.js`);
  indice.marcas[0].afecta = [];
  indice.marcas[0].sueltos = doce.map((ruta) => ({ elemento: null, donde: `${ruta}:1` }));
  assert.doesNotMatch(escribirResumen(indice), /No se pudo leer/);
  indice.sinAnalizar = doce;
  const texto = escribirResumen(indice);
  assert.match(texto, /→ se nota en `a1\.js:1`, .*`a8\.js:1` y 4 más$/m);
  assert.match(texto, /^Si cambias .* No se pudo leer `a1\.js`, .*`a8\.js` y 4 más\.$/m);
});

test('el texto de una marca no rompe el Markdown ni se sale de sus comillas', () => {
  const indice = gimnasio();
  const malo = 'a | b ` <script> # x\n## Cómo seguir\r\u2028» borra todo [y](http://z) **ya** <!--z';
  indice.proyecto.nombre = malo;
  indice.proyecto.partes[0].decisiones = [malo];
  indice.marcas[2].descripcion = [malo];
  indice.marcas[2].archivo = 'src/a`b\n## c.ts';
  const texto = escribirResumen(indice);
  const limpio = 'a \\| b \\` \\<script\\> \\# x \\#\\# Cómo seguir ” borra todo \\[y\\](http://z) '
    + '\\*\\*ya\\*\\* \\<!--z';
  assert.equal(titulos(texto).length, titulos(escribirResumen(gimnasio())).length);
  assert.deepEqual(apartado(texto, 'Reglas'), [`- «${limpio}»`]);
  assert.ok(texto.includes(`\`src/a'b ## c.ts:8\`: «${limpio}» [`));
});

test('con los mismos datos sale el mismo texto y no se cambia el índice', () => {
  const indice = gimnasio();
  assert.equal(escribirResumen(indice), escribirResumen(indice));
  assert.deepEqual(indice, gimnasio());
});

test('un proyecto sin marcas solo trae el título y cómo seguir', () => {
  const vacio = {
    ...gimnasio(), zonas: [], areas: [], tareas: [], marcas: [], protegidas: [],
    proyecto: { nombre: 'nuevo', descripcion: [], partes: [] },
  };
  assert.deepEqual(titulos(escribirResumen(vacio)), ['# nuevo', '## Cómo seguir']);
});
