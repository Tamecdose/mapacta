// @atlas página.datos: prepara lo que dibuja la página y dice en qué lista de arriba sale cada cosa

// Las marcas sin tema van en uno aparte.
const SIN_TEMA = T.mapa.sinTema;

const indice = JSON.parse(document.getElementById('datos').textContent);
const { proyecto } = indice;
// Cuántos archivos no pudo leer Mapacta: quizá se note algo en ellos.
const sinLeer = indice.sinAnalizar.length;

// Todo lo que lleva frases se prepara igual, para dibujarlo y buscarlo igual.
const delProyecto = proyecto.partes.map(preparar('proyecto'));
const areas = indice.areas.map(preparar('area'));
const tareas = indice.tareas.map(preparar('tarea'));
const marcas = indice.marcas.map(preparar('marca'));
const todo = [...delProyecto, ...areas, ...tareas, ...marcas];

// Las listas de arriba, con lo que hay en cada una. Los lugares que salen en ella llevan su signo.
const LISTAS = {
  // Una lista se busca con lo que diga la dirección: así, «constructor» no encuentra nada.
  __proto__: null,
  decisiones: {
    ...T.listas.decisiones,
    // Son las propias cosas: lo que se decidió sobre ellas se lee entero, sin abrir nada.
    entradas: todo.filter(({ decisiones }) => decisiones.length),
  },
  dudas: { ...T.listas.dudas, entradas: todo.filter(({ dudas }) => dudas.length).map(entradaDeDuda) },
  cambios: { ...T.listas.cambios, entradas: indice.cambios.map(entradaDeCambio) },
  avisos: { ...T.listas.avisos, entradas: indice.avisos.map(entradaDeAviso) },
};

// ── Preparar cada cosa ──

/**
 * Completa una ficha del índice: su clase, su título, su nombre tal como está escrito en la marca, dónde
 * abrirla (su línea, su archivo o sus carpetas) y el texto en el que se la busca.
 */
function preparar(clase) {
  return (ficha) => {
    const cosa = { heredadas: [], juntas: [], rutas: [], ...ficha, clase };
    const { archivo, linea, donde, rutas } = cosa;
    if (clase === 'area') cosa.nombre ??= SIN_TEMA;
    if (clase === 'marca') cosa.area ??= SIN_TEMA;
    cosa.titulo = tituloDe(cosa);
    cosa.escrito ??= cosa.nombre;
    cosa.sitio = linea ? `${archivo}:${linea}` : archivo ?? (rutas.join(', ') || donde);
    const texto = [cosa.nombre, cosa.titulo, cosa.elemento, cosa.sitio, donde, ...rutas, ...frasesDe(cosa)]
      .filter(Boolean).join(' ');
    return { ...cosa, buscable: normalizar(`${texto} ${separarPalabras(texto)}`) };
  };
}

/** Una marca va sin su área, que ya se ve encima; si no tiene nombre propio, usa el del código. */
function tituloDe({ clase, nombre, area, automatica, elemento, archivo }) {
  if (automatica) return elemento ?? archivo;
  if (clase === 'proyecto' && nombre === T.palabras.proyecto) return T.mapa.todoElProyecto;
  return comoTitulo(nombre.startsWith(`${area}.`) ? nombre.slice(area.length + 1) : nombre);
}

/** Todo lo que se dice de algo: qué es, qué se decidió y qué falta confirmar. */
function frasesDe(cosa) {
  return [...cosa.descripcion, ...loDecidido(cosa), ...cosa.dudas];
}

/** Lo que se decidió sobre algo: lo suyo y lo que le viene de su carpeta. */
function loDecidido({ decisiones, heredadas }) {
  return [...decisiones, ...heredadas.map(({ decision }) => decision)];
}

// ── Lo que sale en las listas de arriba ──
//
// Cada entrada trae de qué habla, su frase principal, todo lo que dice, con sus rótulos, y, si espera una
// respuesta, qué contestarle a la IA y cuándo.

function entradaDeAviso({ texto, lugares, cita }) {
  return { titulo: texto, donde: lugares, frase: lugares.join(', '),
    dice: [['', cita ? cita.split('\n') : []]],
    cuando: T.entradas.paraArreglarlo, pedir: T.entradas.corrige(lugares[0]) };
}

/** Salen todas las dudas: se contestan juntas, y la que no se ve se confirmaría sin saberlo. */
function entradaDeDuda({ escrito, automatica, donde, dudas }) {
  return { nombre: escrito, donde: [donde], frase: dudas.join('; '), dice: [['', dudas]],
    cuando: dudas.length > 1 ? T.entradas.siTodoEstaBien : T.entradas.siEstaBien,
    // Una marca sin nombre se confirma por su lugar.
    pedir: T.entradas.confirmo(automatica ? donde : escrito) };
}

/** Un cambio solo queda anotado: no espera nada. */
function entradaDeCambio({ clase, marca, donde, antes, ahora }) {
  const texto = T.cambios[clase];
  // Si solo cambió el código, no hay un antes ni un ahora.
  if (!antes.length) return { nombre: marca, donde: [donde], frase: texto, dice: [[texto, []]] };
  return { nombre: marca, donde: [donde], frase: `${texto}: ${ahora[0] ?? antes[0]}`,
    dice: [[T.entradas.antes, antes], [T.entradas.ahora, ahora.length ? ahora : [T.entradas.yaNoEsta]]] };
}

/** Lo que dice una entrada, sin lo que ya se leyó más arriba. Lo de antes sale siempre: es lo que cambió. */
function sinRepetir({ dice }, yaLeidas) {
  return dice.flatMap(([rotulo, frases]) => {
    const porLeer = frases.filter((frase) => rotulo === T.entradas.antes || !yaLeidas.includes(frase));
    return frases.length && !porLeer.length ? [] : [[rotulo, porLeer]];
  });
}

/** Si algo sale en una lista de arriba: de aquí salen los signos y lo que ilumina cada lista. */
function estaEn(clave, cosa) {
  if (clave === 'decisiones') return loDecidido(cosa).length > 0;
  return LISTAS[clave].entradas.some((entrada) => hablaDe(entrada, cosa));
}

/** Un aviso no tiene nombre; y un tema puede llamarse igual que otra cosa: cuenta también el sitio. */
const hablaDe = ({ nombre, donde }, cosa) => (
  (!nombre || nombre === cosa.escrito) && donde.includes(cosa.donde));

/** Las decisiones y las dudas se cuentan por frases, como en el comando; lo demás, por lugares. */
const totalDe = (clave) => todo.flatMap((cosa) => cosa[clave] ?? []).length || LISTAS[clave].entradas.length;

// ── Encontrar cosas ──

/** Las que se llaman como alguno de esos nombres. */
const conNombre = (cosas, nombres) => cosas.filter(({ nombre }) => nombres.includes(nombre));

/** Un área habla por todas sus marcas; una marca, solo por ella. */
function marcasDe({ clase, nombre }) {
  return marcas.filter((marca) => (clase === 'area' ? marca.area : marca.nombre) === nombre);
}

const areaLlamada = (buscado) => areas.find(({ nombre }) => nombre === buscado);

/** De un nombre escrito en una marca, la cosa que se llama así, si todavía existe. */
const cosaEscrita = (buscado) => todo.find(({ escrito }) => escrito === buscado);

/** Lo que hay que abrir en un paso de una tarea: una marca, o lo que habla de ese archivo o esa carpeta. */
function cosasDelPaso({ marca, ruta }) {
  if (marca) return conNombre(marcas, [marca]);
  return [...marcas.filter(({ archivo }) => archivo === ruta),
    ...areas.filter(({ rutas }) => rutas.includes(ruta))];
}

// ── Lo que se lee de cada cosa ──

/** Lo que dice algo de sí mismo, en una línea. Un área sin explicar enseña qué hay dentro. */
function enCorto(cosa) {
  const [frase] = frasesDe(cosa);
  if (frase) return legible(fraseCorta(frase));
  if (cosa.clase !== 'area') return conMayuscula(T.mapa.tipoEn(T.tipos[cosa.tipo], cosa.archivo));
  return enumerar(marcasDe(cosa).map(({ titulo }) => titulo));
}

/** Una frase como la lee una persona: donde nombra otra marca, sale su título. */
function legible(frase) {
  return conMayuscula(frase.replace(/[\p{L}\p{M}\p{N}_-]+(?:\.[\p{L}\p{M}\p{N}_-]+)+/gu, (escrito) => {
    const [nombrada] = conNombre(marcas, [escrito]);
    return nombrada ? T.cita(nombrada.titulo) : escrito;
  }));
}
