// @atlas índice.impacto: dice qué se nota en otros sitios si cambia una marca o un área
// @atlas: recorre los usos al revés y pasa también por el código sin marca, que es donde más se olvida
// @atlas: un área, una carpeta, un archivo o una clase responden por todo lo que tienen dentro

const ES_PRUEBA = /(?:^|\/)(?:tests?|pruebas?|__tests__|spec)\/|(?:^|[/._-])(?:test|spec|prueba)\.\w+$/i;

// Lo que contiene a un lugar es lo primero de aquí que se encuentra en él.
const CONTENEDORES = [
  // `iniciar` contiene a `iniciar: app.post /hoy`.
  /^[^#]*#[^\s(]+(?=: )/,
  // `Caja` contiene a `Caja.abrir`; pero `app` no contiene a `app.post /hoy`: solo lo llama.
  /^[^#]*#[^\s(]+(?=\.[^\s(.]*$)/,
  // Un archivo contiene a sus elementos, y una carpeta, a sus archivos.
  /^[^#]*(?=#)/,
  /^.*(?=\/)/,
];

// ── Lo que usan los demás archivos ──

/**
 * Prepara la función que dice qué se nota si cambia aquello de lo que hablan unas marcas. Un lugar es una
 * carpeta, un `archivo` o `archivo#elemento`, y cada conexión dice que `de` usa `a`.
 */
export function medidorDeImpacto(marcas, { conexiones, analizados }) {
  const usosDe = Map.groupBy(conexiones, ({ a }) => a);
  const usados = [...usosDe].map(([lugar, usos]) => ({ usos, contenedores: contenedoresDe(lugar) }));
  const usosDentroDe = (lugar) => (
    usados.flatMap(({ usos, contenedores }) => (contenedores.includes(lugar) ? usos : [])));
  const conocidos = new Set(analizados.flatMap(contenedoresDe));
  const marcasDe = buscadorDeMarcas(marcas);
  return (propias) => {
    const suyos = [...new Set(propias.flatMap(lugaresDe))];
    const estaDentro = (lugar) => contenedoresDe(lugar).some((contenedor) => suyos.includes(contenedor));
    // Lo de dentro que lleva una marca ajena no es suyo, y se nota en ello si usa algo que sí lo es.
    const esSuyo = (lugar) => estaDentro(lugar)
      && (!marcasDe(lugar).length || marcasDe(lugar).some((una) => propias.includes(una)));
    const directos = suyos.flatMap(usosDentroDe)
      .filter(({ de, a }) => !esSuyo(de) && (esSuyo(a) || !estaDentro(de)));
    // Quien dibuja un botón se entera si cambia lo que llama, pero no de lo que pasa detrás. Y de una prueba
    // solo se pasa a otra prueba.
    const siguientes = (lugar) => (usosDe.get(lugar) ?? [])
      .filter(({ de, esBoton }) => !esBoton && !esSuyo(de) && (esPrueba(de) || !esPrueba(lugar)))
      .map(({ de }) => de);
    const seSabe = propias.every((una) => sePudoMirar(una, conocidos));
    return { seSabe, ...loQueSeNota(directos, siguientes, marcasDe) };
  };
}

// ── El recorrido ──

/** Lo que se nota a partir de los primeros usos: en qué marcas, en qué código sin marca y en qué pruebas. */
function loQueSeNota(directos, siguientes, marcasDe) {
  const primeros = directos.map(({ de }) => de);
  const alcanzados = hastaElFinal(primeros, siguientes);
  // Las pruebas van aparte: para las marcas cuentan como código que no lleva ninguna.
  const nombres = new Map(alcanzados.map((lugar) => (
    [lugar, esPrueba(lugar) ? [] : marcasDe(lugar).map(({ nombre }) => nombre)])));
  // Cada trozo de código sin marca sale una sola vez, con el primero de sus usos.
  const sueltos = directos.filter(({ de }, i) => (
    primeros.indexOf(de) === i && !esPrueba(de) && !nombres.get(de).length));
  return {
    afecta: porPasos(primeros, siguientes, nombres),
    sueltos: sueltos.map(({ de, donde }) => (
      { elemento: de.slice(archivoDe(de).length + 1) || null, donde })),
    pruebas: [...new Set(alcanzados.filter(esPrueba).map(archivoDe))],
  };
}

/**
 * Las marcas donde se nota, cada una en el primer paso en que aparece. `por` son las del paso anterior por
 * las que llega: ninguna si es el primero, y `null` si es por código sin marca.
 */
function porPasos(primeros, siguientes, nombres) {
  const pasos = new Map();
  const apuntar = (lugares, paso, ...por) => {
    for (const nombre of new Set(lugares.flatMap((lugar) => nombres.get(lugar)))) {
      if (!pasos.has(nombre)) pasos.set(nombre, { nombre, paso, por: [] });
      if (pasos.get(nombre).paso === paso) pasos.get(nombre).por.push(...por);
    }
  };
  // Un paso acaba en la primera marca: solo se atraviesa el código que no lleva ninguna.
  const trasLoSuelto = (lugar) => (nombres.get(lugar).length ? [] : siguientes(lugar));
  // Un solo trozo de código sin marca por medio no cuenta como paso; varios seguidos, sí.
  apuntar([...primeros, ...primeros.flatMap(trasLoSuelto)], 1);
  apuntar(hastaElFinal(primeros, trasLoSuelto), 2, null);
  // También recorre las que se van añadiendo, que siempre son del paso siguiente.
  for (const { nombre, paso } of pasos.values()) {
    // Una marca puede hablar de un archivo entero: solo se sigue desde los lugares a los que llega el cambio.
    const usan = [...nombres].flatMap(([lugar, suyas]) => (suyas.includes(nombre) ? siguientes(lugar) : []));
    apuntar(hastaElFinal(usan, trasLoSuelto), paso + 1, nombre);
  }
  return [...pasos.values()];
}

/** Unos lugares y todos los que se alcanzan desde ellos. */
function hastaElFinal(lugares, siguientes) {
  // Lo que se añade a un Set mientras se recorre también se recorre: así se llega hasta el final.
  const todos = new Set(lugares);
  for (const lugar of todos) siguientes(lugar).forEach((otro) => todos.add(otro));
  return [...todos];
}

// ── De quién es cada lugar ──

/** Si se pudo mirar quién la usa. A una ruta la llaman por su dirección, y eso no se mira. */
const sePudoMirar = (marca, conocidos) => (
  marca.elemento?.tipo !== 'ruta' && lugaresDe(marca).some((lugar) => conocidos.has(lugar)));

/** Las marcas más precisas que hablan de un lugar: antes la de una función que la de su archivo. */
function buscadorDeMarcas(marcas) {
  const porLugar = new Map();
  for (const marca of marcas) {
    for (const lugar of lugaresDe(marca)) porLugar.set(lugar, [...(porLugar.get(lugar) ?? []), marca]);
  }
  return (lugar) => contenedoresDe(lugar).map((contenedor) => porLugar.get(contenedor)).find(Boolean) ?? [];
}

/** De qué habla: su elemento, su archivo entero o, en un .md, sus rutas. Una mal puesta, de nada. */
function lugaresDe({ sitio, archivo, elemento, rutas }) {
  if (sitio === 'readme') return rutas.map(({ ruta }) => ruta);
  if (sitio === 'archivo') return [archivo];
  // De una línea sin analizar no se sabe quién la usa.
  return elemento && elemento.tipo !== 'línea' ? [`${archivo}#${elemento.nombre}`] : [];
}

/** Un lugar y todo lo que lo contiene, de dentro afuera: el método, su clase, su archivo y sus carpetas. */
function contenedoresDe(lugar) {
  const cual = CONTENEDORES.find((uno) => uno.test(lugar));
  return cual ? [lugar, ...contenedoresDe(cual.exec(lugar)[0])] : [lugar];
}

const esPrueba = (lugar) => ES_PRUEBA.test(archivoDe(lugar));
const archivoDe = (lugar) => lugar.split('#')[0];
