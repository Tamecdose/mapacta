// @atlas página.arranque: lo que se dibuja una vez, lo que cambia con la dirección, el buscador y el teclado

const caja = document.getElementById('caja');
// El reloj que espera a que se deje de escribir; 0, si no se espera nada.
let espera = 0;
// El ancho para el que está hecho el dibujo.
let ancho = innerWidth;

/** El nombre del proyecto y qué es: lo único que no cambia nunca. */
function pintarProyecto() {
  document.title = T.mapa.titulo(proyecto.nombre);
  const descripcion = crear('p.tenue', proyecto.descripcion.map(legible).join('. '));
  descripcion.title = descripcion.textContent;
  document.getElementById('proyecto').append(dibujarIcono('mapacta'),
    crear('div', crear('h1', proyecto.nombre), descripcion));
}

// ── Lo que cambia con la dirección ──

/** Vuelve a pintar todo lo que depende de la dirección. */
function pintar() {
  document.body.dataset.ver = vista.ver || 'mapa';
  mapa.hidden = Boolean(vista.ver);
  conexiones.hidden = !vista.ver;
  pintarBuscador();
  pintarBotones();
  pintarDibujo();
  pintarPanel();
  // Con el panel ya en su sitio: en el teléfono tapa lo de abajo.
  document.querySelector('main:not([hidden]) [aria-current]')?.scrollIntoView({ block: 'nearest' });
  if (vista.buscar) dicho.textContent = `${T.panel.resultados}: ${vista.busqueda.halladas.length}`;
}

const pintarDibujo = () => (vista.ver ? pintarConexiones() : pintarMapa());

/** Mientras se escribe, la caja va por delante de la dirección. */
function pintarBuscador() {
  if (!espera && caja.value.trim() !== vista.buscar) caja.value = vista.buscar;
  caja.placeholder = (vista.ver ? T.conexiones : T.mapa).pregunta;
}

/** Las pestañas, las listas y las tareas: a dónde llevan ahora y cuál es la que se está viendo. */
function pintarBotones() {
  // Lo elegido es lo mismo en las dos pestañas; de una tarea, su primer lugar. Si no, lo que se está buscando
  // sigue escrito; y si no hay nada, se vuelve a lo último de lo que se partió.
  const elegido = loElegido() ?? tareas.find(estaElegida)?.lugares.flatMap(cosasDelPaso)[0];
  const { clase, nombre } = elegido ?? (partida.esEjemplo || vista.buscar ? {} : partida.origen ?? {});
  const enConexiones = { ver: 'conexiones', [clase]: nombre, buscar: elegido ? '' : vista.buscar };
  document.getElementById('pestanas').replaceChildren(
    crearEnlace('', { ...vista, ver: '', mira: '', actual: !vista.ver }, dibujarIcono('mapa'), T.pagina.mapa),
    crearEnlace('', { ...enConexiones, actual: vista.ver }, dibujarIcono('conexiones'), T.pagina.conexiones));
  document.getElementById('listas').replaceChildren(...Object.keys(LISTAS).map(dibujarBotonDeLista));
  document.getElementById('tareas').replaceChildren(...tareas.map((tarea) => crearInterruptor('',
    { ver: '', tarea: tarea.nombre, actual: !vista.ver && estaElegida(tarea) }, tarea.titulo)));
}

/** Una lista de arriba y cuánto hay en ella. Se ve más si algo espera una respuesta. */
function dibujarBotonDeLista(lista) {
  const { titulo, entradas } = LISTAS[lista];
  const total = totalDe(lista);
  const actual = !vista.ver && vista.lista === lista;
  return crearInterruptor(total ? '' : 'tenue', { ver: '', lista, actual }, dibujarIcono(lista), titulo,
    crear(entradas.some(({ pedir }) => pedir) ? 'span.numero' : 'span.cuantos', String(total)));
}

// ── Ir de una vista a otra ──

function ir(destino, { sinPasoAtras = false } = {}) {
  if (sinPasoAtras) location.replace(direccion(destino));
  else location.hash = direccion(destino);
  seguirLaDireccion();
}

/** Vuelve a pintar cuando cambia la dirección, también con las flechas del navegador. */
function seguirLaDireccion() {
  const anterior = vista;
  vista = leerDireccion();
  if (direccion(vista) === direccion(anterior)) return;
  // Otra pestaña u otro punto de partida es otro dibujo: se empieza a leer desde arriba.
  const cambian = vista.ver ? ['ver', 'marca', 'area'] : ['ver'];
  if (cambian.some((clave) => vista[clave] !== anterior[clave])) scrollTo(0, 0);
  pintar();
  moverElFoco(anterior);
}

/** Al abrir, el foco va al panel o al punto de partida; al cerrar, al enlace desde el que se abrió. */
function moverElFoco(anterior) {
  if (document.activeElement === caja) return;
  const cerro = direccion(vista) === direccion(vistaDeAtras(anterior));
  // Algo puede estar en el mapa y en el panel: si se abrió desde el panel, se sigue en él.
  const enlaces = [...panel.querySelectorAll('a'), ...document.links];
  const origen = cerro && enlaces.find((enlace) => enlace.hash === direccion(anterior));
  const abierto = vista.ver && !vista.mira && conexiones.querySelector('.origen');
  // Sin mover la página: en el teléfono, el panel está al final.
  (origen || abierto || panel.querySelector('h2')).focus({ preventScroll: true });
}

// ── Buscador y teclado ──

/** En «Conexiones», buscar no quita el punto de partida: solo se cambia al elegir un resultado. */
function buscarLoEscrito() {
  dejarDeEsperar();
  const escrito = caja.value.trim();
  if (escrito === vista.buscar) return;
  const { clase, nombre } = (vista.ver && loElegido()) || {};
  // Una búsqueda entera es un solo paso atrás, no uno por letra.
  ir({ [clase]: nombre, buscar: escrito }, { sinPasoAtras: vista.buscar !== '' });
}

function dejarDeEsperar() {
  clearTimeout(espera);
  espera = 0;
}

/** «/» va al buscador, Enter al primer resultado, Esc cierra y las flechas recorren lo que hay. */
function alPulsarUnaTecla(evento) {
  if (evento.ctrlKey || evento.metaKey || evento.altKey) return;
  const { key: tecla, target: desde } = evento;
  let atendida = true;
  if (tecla === '/' && desde !== caja) {
    caja.focus();
    caja.select();
  } else if (tecla === 'Enter' && desde === caja) {
    buscarLoEscrito();
    moverConFlechas(caja, 1);
  } else if (tecla === 'Escape') cerrarOLimpiar(desde);
  else if (tecla === 'ArrowDown') atendida = moverConFlechas(desde, 1);
  else if (tecla === 'ArrowUp') atendida = moverConFlechas(desde, -1);
  else atendida = false;
  if (atendida) evento.preventDefault();
}

function cerrarOLimpiar(desde) {
  const limpia = desde === caja && caja.value !== '';
  if (limpia) caja.value = '';
  dejarDeEsperar();
  ir(limpia ? { ...vista, buscar: '' } : vistaDeAtras(vista));
}

/** Las flechas van de uno en uno por el dibujo o por el panel. Desde la caja, al primero. */
function moverConFlechas(desde, paso) {
  const enElPanel = desde === caja ? vista.buscar : panel.contains(desde);
  const donde = enElPanel ? panel : document.querySelector('main:not([hidden])');
  const lugares = [caja, ...donde.querySelectorAll('summary, .resultado, .origen, .tema[href], .lugar[href]')]
    .filter((lugar) => lugar.offsetParent);
  const actual = lugares.indexOf(desde);
  const siguiente = actual < 0 ? null : lugares[actual + paso];
  siguiente?.focus();
  return Boolean(siguiente);
}

// ── Arranque ──

/** Vuelve a repartir todo. En el teléfono solo si cambia el ancho: la barra del navegador mueve el alto. */
function alCambiarDeTamano() {
  if (enElTelefono.matches && innerWidth === ancho) return;
  ancho = innerWidth;
  const dibujo = vista.ver ? conexiones : mapa;
  const { hash } = dibujo.contains(document.activeElement) ? document.activeElement : {};
  pintarDibujo();
  // El dibujo es nuevo: el foco vuelve a donde estaba.
  [...dibujo.querySelectorAll('a')].find((enlace) => enlace.hash === hash)?.focus({ preventScroll: true });
}

caja.addEventListener('input', () => {
  clearTimeout(espera);
  espera = setTimeout(buscarLoEscrito, 150);
});
// En el teléfono, el detalle del punto de partida queda debajo del dibujo: al tocarlo, se baja hasta él.
conexiones.addEventListener('click', ({ target }) => {
  if (target.closest('.origen') && !vista.mira) panel.scrollIntoView();
});
document.addEventListener('keydown', alPulsarUnaTecla);
window.addEventListener('hashchange', seguirLaDireccion);
window.addEventListener('resize', alCambiarDeTamano);
pintarProyecto();
pintar();
