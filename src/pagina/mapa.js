// @atlas página.mapa: la pestaña «Mapa»: columnas con todos los lugares, agrupados por temas o por zonas
// @atlas: nada se mueve ni desaparece; buscar, elegir una tarea o abrir algo solo ilumina

// Con más lugares que estos, una fila para cada uno ya no se abarca de un vistazo.
const MUCHOS_LUGARES = 60;
// Las filas que caben, sin bajar, en una pantalla de 900 píxeles de alto.
const FILAS_POR_COLUMNA = 12;
// Más estrechas, las columnas cortan los textos; más de cinco ya no se abarcan de un vistazo.
const ANCHO_DE_COLUMNA = 185;
const COLUMNAS_COMO_MUCHO = 5;
// De más aire a menos: vale la primera con la que todo cabe en la pantalla. Con «entero» no se corta nada.
const APRETURAS = ['amplio entero', 'amplio', '', 'apretado', 'muy apretado'];

const mapa = document.getElementById('mapa');
const hayZonas = indice.zonas.some(({ nombre }) => nombre !== null);
// Entonces cada fila es un tema, y responde también por sus lugares, que no se ven.
const enTemas = hayZonas || marcas.length > MUCHOS_LUGARES;
const grupos = gruposDelMapa().flatMap((grupo) => partirSiEsLargo(grupo, FILAS_POR_COLUMNA));

/** Dibuja el mapa. Las columnas solo dependen del ancho; lo demás está siempre en el mismo sitio. */
function pintarMapa() {
  const luces = lucesDe(loElegido());
  const caben = Math.max(1, Math.min(Math.floor(mapa.clientWidth / ANCHO_DE_COLUMNA), COLUMNAS_COMO_MUCHO));
  mapa.replaceChildren(...repartir(grupos, caben).map((suyos) => (
    crear('div.columna', ...suyos.map((grupo) => dibujarGrupo(grupo, luces))))));
  // Si no hay nada que iluminar, tampoco se apaga nada.
  mapa.classList.toggle('con-eleccion', mapa.querySelector('.encendida') !== null);
  APRETURAS.find((apretura) => {
    mapa.dataset.aire = apretura;
    return mapa.scrollHeight <= mapa.clientHeight;
  });
}

// ── Qué sale y qué se ilumina ──

/** Con pocos lugares y sin zonas, cada grupo es un tema con sus lugares; si no, una zona con sus temas. */
function gruposDelMapa() {
  if (!enTemas) return areas.map((tema) => ({ tema, titulo: tema.titulo, cosas: marcasDe(tema) }));
  return indice.zonas.map(({ nombre, areas: suyas }) => ({
    titulo: hayZonas ? comoTitulo(nombre ?? T.mapa.loDemas) : '',
    cosas: suyas.map((area) => areaLlamada(area ?? SIN_TEMA)),
  }));
}

/**
 * Lo que se ilumina, con su número o su nota. Los lugares de una tarea llevan siempre su número. Con algo
 * abierto se ilumina eso, donde puede notarse y lo que cambia con ello; si no, lo que se busca y lo que sale
 * en la lista.
 */
function lucesDe(elegida) {
  const deLaTarea = tareas.find(estaElegida)?.lugares.map((lugar, i) => (
    { cosas: cosasDelPaso(lugar), numero: i + 1 })) ?? [];
  if (!elegida) {
    const enLaLista = LISTAS[vista.lista] ? todo.filter((cosa) => estaEn(vista.lista, cosa)) : [];
    return [...deLaTarea, { cosas: [...vista.busqueda.halladas, ...enLaLista] }];
  }
  const [directos] = pasosDesde(elegida, marcas).pasos;
  return [...deLaTarea,
    { cosas: todo.filter(estaElegida) },
    { cosas: directos, nota: T.mapa.seNotaAqui(elegida.titulo) },
    { cosas: conNombre(marcas, elegida.juntas), nota: T.mapa.revisaTambien },
  ];
}

// ── Los grupos y sus filas ──

/** El título de un tema se abre, como una fila. El de una zona solo agrupa; si no hay zonas, no sale. */
function dibujarGrupo({ tema, titulo, sigue, cosas }, luces) {
  const entero = sigue ? T.mapa.sigue(titulo) : titulo;
  // Lo de dentro del tema abierto no se apaga, aunque no sea donde se nota.
  return crear(`section.bloque.${tema && estaElegida(tema) ? 'abierto' : ''}`,
    titulo && crear('h2', tema ? dibujarFila(tema, luces, entero) : crear('span', entero)),
    crear('ul', ...cosas.map((cosa) => crear('li', dibujarFila(cosa, luces)))));
}

/** Una fila: sus números en la tarea, su título con sus signos, cuántos lugares tiene un tema y su línea. */
function dibujarFila(cosa, luces, tituloDeColumna) {
  const { clase, nombre, titulo } = cosa;
  const suyas = clase === 'area' ? marcasDe(cosa) : [];
  const dentro = enTemas ? [cosa, ...suyas] : [cosa];
  const encendidas = luces.filter(({ cosas }) => cosas.some((una) => dentro.includes(una)));
  const numeros = encendidas.flatMap(({ numero }) => numero ?? []).join(', ');
  const actual = dentro.some(estaElegida);
  const nota = !actual && encendidas.find((luz) => luz.nota)?.nota;
  const clases = [tituloDeColumna ? `tema.${tonoDe(nombre)}` : 'lugar', encendidas.length ? 'encendida' : ''];
  return crearInterruptor(clases.join('.'), { ...contextoDe(vista), [clase]: nombre, actual },
    numeros && crear('span.numero', numeros), clase === 'area' && dibujarSello(nombre),
    crear('span.nombre', tituloDeColumna ?? titulo, ...senalesDe(cosa, dentro)),
    clase === 'area' && dibujarCuantos(String(suyas.length), contar(suyas.length, T.lugares)),
    ...(tituloDeColumna ? [] : dibujarFrases(cosa, suyas)), nota && crear('span.oculto', nota));
}

/** Su línea. Un tema sin explicar dice qué hay dentro: todo, si hay sitio; si no, lo primero. */
function dibujarFrases(cosa, suyas) {
  const corta = crear('span.frase', enCorto(cosa));
  if (!suyas.length || frasesDe(cosa).length) return [corta];
  return [crear('span.frase.entera', suyas.map(({ titulo }) => titulo).join(', ')), corta];
}
