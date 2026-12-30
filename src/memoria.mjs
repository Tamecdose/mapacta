// @atlas índice.memoria: compara el índice de hoy con el guardado y anota qué cambió desde la última vez
// @atlas: solo deja constancia; no pide nada ni arrastra cambios de veces anteriores

import { fichasDe } from './indice.mjs';

// ── Lo que usan los demás archivos ──

/** Completa el índice de hoy con los cambios desde el guardado. Sin guardado no hay con qué comparar. */
export function recordar(indice, guardado) {
  if (!guardado) return indice;
  // Si los archivos son los mismos, los cambios se quedan: ejecutar Mapacta dos veces no los borra.
  const cambios = guardado.revision === indice.revision
    ? guardado.cambios
    : [...cambiosDeDecisiones(guardado, indice), ...cambiosDeCodigo(guardado, indice)];
  // Descomprimir el proyecto en otra carpeta no le cambia el nombre.
  return { ...indice, proyecto: { ...indice.proyecto, nombre: guardado.proyecto.nombre }, cambios };
}

// ── Piezas internas ──

/** Las decisiones que ya no dicen lo mismo, una entrada por marca. */
function cambiosDeDecisiones(guardado, indice) {
  const nombres = new Set(fichasDe(guardado).map(({ nombre }) => nombre));
  return [...nombres].flatMap((marca) => {
    const decia = decisionesDe(marca, guardado);
    const dice = decisionesDe(marca, indice);
    const antes = decia.textos.filter((texto) => !dice.textos.includes(texto));
    if (!antes.length) return [];
    const ahora = dice.textos.filter((texto) => !decia.textos.includes(texto));
    return [{ marca, clase: ahora.length ? 'decision' : 'desaparecio', antes, ahora, donde: dice.donde ?? decia.donde }];
  });
}

/** Lo que se decidió en una marca, con las rutas que protege: quitarle una ruta también es un cambio. */
function decisionesDe(marca, indice) {
  const suyas = fichasDe(indice).filter(({ nombre }) => nombre === marca);
  const textos = suyas.flatMap(({ decisiones }) => decisiones).map((decidido) => {
    const rutas = indice.protegidas.filter(({ de, decision }) => de === marca && decision === decidido)
      .flatMap((protegida) => protegida.rutas);
    return rutas.length ? `${decidido} (${rutas.join(', ')})` : decidido;
  });
  // Un área sin explicar no está escrita en ningún sitio: vale el de la marca que se llama igual.
  return { textos, donde: suyas.find(({ donde }) => donde)?.donde };
}

/** Las marcas que dicen lo mismo que antes, aunque cambió su código o el archivo de datos del que hablan. */
function cambiosDeCodigo(guardado, indice) {
  const loQueDice = ({ nombre, descripcion, decisiones, dudas }) => (
    JSON.stringify([nombre, descripcion, decisiones, dudas]));
  const huellas = new Map(guardado.marcas.map((marca) => [loQueDice(marca), marca.huella]));
  return indice.marcas
    .filter((marca) => huellas.has(loQueDice(marca)) && huellas.get(loQueDice(marca)) !== marca.huella)
    .map(({ nombre, donde, elemento }) => (
      { marca: nombre, clase: elemento ? 'codigo' : 'archivo', antes: [], ahora: [], donde }));
}
