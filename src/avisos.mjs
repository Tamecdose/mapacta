// @atlas índice.avisos: avisa de lo que no cuadra en las marcas, con el lugar y el texto completo
// @atlas: solo mira lo escrito: no lo corrige, no elige y no vigila que alguien haga caso

import { sinPrefijo } from './marcas.mjs';
import { T } from './textos.mjs';

const MAL_PUESTAS = ['huerfana', 'no-reconocida'];
// `reservas.json` y `reservas.viejas/lunes` son lugares, aunque haya un área `reservas`.
const ES_RUTA = /\/|\.(?:json|csv|tsv|txt|md|html?|css|[cm]?[jt]sx?|py|sql|db|xlsx?|pdf|png|jpe?g|svg)$/i;

// ── Lo que usan los demás archivos ──

/** Todo lo que no cuadra, por tipo de problema. */
export function avisosDe(escritas, existentes, omitidos) {
  return [
    ...avisosDeNombres(escritas),
    ...escritas.filter(({ sitio }) => MAL_PUESTAS.includes(sitio))
      .map((escrita) => aviso(escrita.sitio, T.avisos[escrita.sitio], escrita)),
    ...escritas.flatMap(({ lineas }) => lineas.flatMap(avisosDeEscritura)),
    ...avisosDeMenciones(escritas, existentes),
    ...escritas.flatMap((escrita) => avisosDeZona(escrita, existentes)),
    ...omitidos.map(({ ruta, motivo }) => (
      aviso('archivo-omitido', T.avisos.omitido(motivo), { donde: ruta, cruda: '' }))),
  ];
}

// ── Piezas internas ──

/** Nombres repetidos, y nombres que solo se diferencian en mayúsculas o tildes. */
function avisosDeNombres(escritas) {
  const porNombre = Map.groupBy(escritas.filter(({ automatica }) => !automatica), ({ nombre }) => nombre);
  const repetidos = [...porNombre].filter(([, marcas]) => marcas.length > 1).map(([nombre, marcas]) => (
    aviso('nombre-repetido', T.avisos.repetido(T.cita(nombre), marcas.length), ...marcas)));
  const sinTildes = (nombre) => nombre.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const iguales = [...Map.groupBy(porNombre.keys(), sinTildes).values()];
  const parecidos = iguales.flatMap(([primero, ...otros]) => otros.map((otro) => (
    aviso('nombre-parecido', T.avisos.parecidos(T.cita(primero), T.cita(otro)),
      ...porNombre.get(primero), ...porNombre.get(otro)))));
  return [...repetidos, ...parecidos];
}

/** Una línea mal escrita o a la que le falta el nombre o el texto. `i` es su puesto en la marca. */
function avisosDeEscritura(linea, i) {
  const { nombre, sigue, problema, correccion } = linea;
  const avisos = [];
  if (correccion) avisos.push(aviso('mal-escrita', T.avisos.escribelaAsi(T.cita(correccion)), linea));
  if (sigue && i === 0) avisos.push(aviso('incompleta', T.avisos.faltaLaDeArriba, linea));
  else if (problema === 'incompleta') {
    avisos.push(aviso('incompleta', nombre || sigue ? T.avisos.faltaElTexto : T.avisos.faltaElNombre, linea));
  }
  return avisos;
}

/**
 * Lo que nombra una marca y no existe. Si hay dudas de que sea un nombre o una ruta, no se avisa; en una
 * tarea no las hay, porque solo enumera lugares.
 */
function avisosDeMenciones(escritas, existentes) {
  const nombres = new Set(escritas.map(({ nombre }) => nombre));
  const nombraUnArea = (valor) => existentes.has(valor.split('.')[0]) && !ES_RUTA.test(valor);
  return escritas.flatMap(({ nombre, papel, lineas }) => lineas.flatMap((linea) => {
    const faltan = linea.menciones.filter(({ valor, existe, segura }) => (
      !existe && !nombres.has(valor) && (papel === 'tarea' || segura || nombraUnArea(valor))));
    return [...new Set(faltan.map(({ valor }) => valor))].map((valor) => (
      aviso('mencion-inexistente', T.avisos.noExiste(T.cita(nombre), T.cita(valor)), linea)));
  }));
}

function avisosDeZona(escrita, existentes) {
  return escrita.areasDeZona.filter((area) => !existentes.has(area)).map((area) => (
    aviso('area-inexistente', T.avisos.areaSinMarcas(T.cita(sinPrefijo(escrita)), T.cita(area)), escrita)));
}

/** `origen` son las marcas o las líneas de las que habla el aviso: de ahí salen los lugares y la cita. */
function aviso(tipo, texto, ...origen) {
  const crudas = origen.flatMap((parte) => parte.lineas ?? parte).map(({ cruda }) => cruda);
  return { tipo, texto, lugares: origen.map(({ donde }) => donde), cita: crudas.join('\n') };
}
