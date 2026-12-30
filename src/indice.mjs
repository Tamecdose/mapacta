// @atlas índice.construir: junta las marcas en el índice del proyecto
// @atlas: recibe datos y devuelve datos; no toca el disco
// @atlas: la memoria, el resumen y el mapa solo leen de aquí

import { posix } from 'node:path';

import { avisosDe } from './avisos.mjs';
import { huellaDe } from './huella.mjs';
import { medidorDeImpacto } from './impacto.mjs';
import {
  areasNombradas, esNombreDeMarca, papelDelNombre, piezasDe, PROYECTO, separarRutas, sinPrefijo,
} from './marcas.mjs';
import { T } from './textos.mjs';

export const FORMATO = 3;

const SIN_COMENTARIOS = /\.(?:json|csv|tsv|txt)$/i;
// Una ruta que no existe solo cuenta si está escrita sin ambigüedad: «src/pagos/» sí, «y/o» no.
const RUTA_SEGURA = /^(?![/@~.])\S*(?:\/|\/[^/\s]*\.\w+)$/;
// Con el idioma fijo, el orden no depende de la computadora.
const ALFABETO = new Intl.Collator('es');

// ── Lo que usan los demás archivos ──

/** Convierte la lectura del proyecto en su índice. Con los mismos datos devuelve siempre lo mismo. */
export function construirIndice(lectura) {
  const escritas = separarMarcas(lectura);
  const existentes = areasQueExisten(escritas);
  const { proyecto = [], zona = [], area = [], tarea = [], marca = [] } = (
    Object.groupBy(escritas, (escrita) => papelDe(escrita, existentes)));
  const protegidas = [...proyecto, ...zona, ...area, ...tarea, ...marca].flatMap(protegidasPor);
  const zonas = repartirEnZonas(zona, existentes, marca);
  const areas = zonas.flatMap((ficha) => ficha.areas);
  const impactoDe = medidorDeImpacto(marca, lectura);
  const marcas = marca.map((una) => fichaDeMarca(una, marca, protegidas, impactoDe));
  return {
    formato: FORMATO,
    idioma: T.idioma,
    revision: huellaDe(JSON.stringify([FORMATO, lectura.archivos])),
    proyecto: fichaDeProyecto(lectura.nombre, proyecto, zona),
    zonas,
    areas: areas.map((nombre) => fichaDeArea(nombre, area, marca, impactoDe)),
    tareas: tarea.map((escrita) => fichaDeTarea(escrita, marca)),
    marcas: areas.flatMap((nombre) => marcas.filter((una) => una.area === nombre).sort(porArchivoYLinea)),
    protegidas,
    cambios: [],
    avisos: avisosDe(escritas, existentes, lectura.omitidos),
    sinAnalizar: lectura.sinAnalizar,
  };
}

/** Todo lo que lleva frases, con su nombre tal como se escribe. Lo de todo el proyecto va primero. */
export function fichasDe({ proyecto, areas, tareas, marcas }) {
  return [
    ...proyecto.partes,
    ...areas,
    ...tareas.map((tarea) => ({ ...tarea, nombre: tarea.escrito })),
    ...marcas,
  ];
}

// ── Las marcas escritas ──

/** Junta las líneas que hablan de lo mismo: la del nombre y las que la continúan. */
function separarMarcas(lectura) {
  const leerRuta = lectorDeRutas(lectura);
  return lectura.grupos.flatMap((grupo) => {
    const { archivo, sitio, elemento } = grupo;
    const automatico = elemento ? `${archivo}#${elemento.nombre}` : archivo;
    const sinNombre = sitio === 'readme' ? T.palabras.proyecto : automatico;
    const marcas = [];
    for (const escrita of grupo.lineas) {
      const deArriba = marcas.at(-1);
      const linea = leerLinea(escrita, grupo, (valor) => leerRuta(valor, archivo));
      const nombre = linea.nombre || (linea.sigue && deArriba?.nombre) || sinNombre;
      if (nombre === deArriba?.nombre) deArriba.lineas.push(linea);
      else marcas.push({ ...grupo, nombre, automatica: !linea.nombre, donde: linea.donde, lineas: [linea] });
    }
    return marcas.map(completar);
  });
}

/**
 * Añade a una línea dónde está, lo que nombra y, en un .md, las rutas de su paréntesis final, que no va en la
 * frase, o la primera que nombra. En el código no trae ninguna: habla de lo que tiene debajo.
 */
function leerLinea(linea, { archivo, sitio }, leerRuta) {
  const { texto } = linea;
  // Una pieza es una ruta si existe o lleva barra; si no, quizá sea el nombre de otra marca.
  const menciones = piezasDe(texto).map(leerRuta)
    .filter(({ valor, existe }) => existe || valor.includes('/') || esNombreDeMarca(valor));
  const esLugar = ({ segura }) => sitio === 'readme' && segura;
  const { frase, rutas } = separarRutas(texto, (parte) => esLugar(leerRuta(parte)));
  return {
    ...linea,
    donde: `${archivo}:${linea.linea}`,
    frase,
    menciones,
    rutas: rutas.length ? rutas.map(leerRuta) : menciones.filter(esLugar).slice(0, 1),
    conParentesis: rutas.length > 0,
  };
}

/** Prepara la función que lee una ruta: la busca desde la carpeta de su marca y, si no, desde la raíz. */
function lectorDeRutas({ archivos, carpetas, sinLeer }) {
  const huellas = new Map(archivos.map(({ ruta, huella }) => [ruta, huella]));
  const existe = (ruta) => huellas.has(ruta) || carpetas.includes(ruta)
    || sinLeer.some((carpeta) => cuelgaDe(ruta, carpeta));
  return (valor, archivo) => {
    const real = [posix.dirname(archivo), '']
      .map((desde) => posix.join(desde, valor).replace(/\/$/, '')).find(existe);
    const ruta = real ?? valor.replace(/\/$/, '');
    return {
      valor,
      ruta,
      tipo: valor.endsWith('/') || carpetas.includes(ruta) ? 'carpeta' : 'archivo',
      existe: Boolean(real),
      segura: Boolean(real) || RUTA_SEGURA.test(valor),
      // Solo la de un archivo de datos, que no puede llevar su propia marca.
      huella: SIN_COMENTARIOS.test(ruta) ? huellas.get(ruta) : null,
    };
  };
}

/** Añade a una marca su papel, su área, su lugar, todo lo que nombra y las rutas que existen. */
function completar(marca) {
  const { nombre, automatica, sitio } = marca;
  const papel = sitio === 'readme' ? papelDelNombre(nombre) : undefined;
  // En un .md, el lugar de una marca es el primero que nombra, y de él hablan todas sus líneas, salvo la que
  // trae otro entre paréntesis. Pero en el proyecto, las tareas y las zonas, cada una habla solo del suyo.
  const lugar = marca.lineas.find(({ rutas }) => rutas.length)?.rutas ?? [];
  const lineas = marca.lineas
    .map((linea) => (papel || linea.conParentesis ? linea : { ...linea, rutas: lugar }));
  const menciones = lineas.flatMap((linea) => linea.menciones);
  const nombradas = sitio === 'readme' ? lineas.flatMap(({ rutas }) => rutas) : menciones;
  return {
    ...marca,
    papel,
    area: !papel && !automatica && nombre.includes('.') ? nombre.split('.')[0] : null,
    areasDeZona: papel === 'zona' ? areasNombradas(marca) : [],
    lugar,
    lineas,
    menciones,
    rutas: nombradas.filter(({ existe }) => existe),
  };
}

// ── A qué lista va cada marca ──

/** La primera parte de cada nombre, en orden. Una palabra sola también, si trae su ruta o va en una zona. */
function areasQueExisten(escritas) {
  const enZonas = escritas.flatMap(({ areasDeZona }) => areasDeZona);
  const esArea = ({ nombre, sitio, lugar }) => (
    sitio !== 'elemento' && (lugar.length || enZonas.includes(nombre)));
  const areas = escritas.filter(({ papel, automatica }) => !papel && !automatica)
    .flatMap((una) => una.area ?? (esArea(una) ? una.nombre : []));
  return new Set(areas.sort(ALFABETO.compare));
}

/** En un .md, una palabra sola que no es un área, como `idioma`, habla de todo el proyecto. */
function papelDe({ papel, sitio, nombre, area }, areas) {
  if (papel) return papel;
  if (sitio !== 'elemento' && areas.has(nombre)) return 'area';
  return sitio === 'readme' && !area ? PROYECTO : 'marca';
}

/** Cada área sale una sola vez: en la primera zona que la nombra o, si no está en ninguna, al final. */
function repartirEnZonas(zonas, existentes, marcas) {
  // Las marcas sin área también se ven: van las últimas, en un área sin nombre.
  const quedan = new Set([...existentes, ...marcas.map(({ area }) => area)]);
  const repartidas = zonas.map((zona) => ({
    nombre: sinPrefijo(zona),
    areas: zona.areasDeZona.filter((area) => quedan.delete(area)),
  }));
  return [...repartidas, { nombre: null, areas: [...quedan] }].filter(({ areas }) => areas.length);
}

/** Por archivo y, dentro, por línea. Las marcas sin línea van delante, porque `null` cuenta como cero. */
function porArchivoYLinea(a, b) {
  if (a.archivo !== b.archivo) return a.archivo < b.archivo ? -1 : 1;
  return a.linea - b.linea;
}

// ── Las fichas del índice ──

/** Qué es el proyecto y, aparte, cada marca que habla de todo él: `proyecto`, una zona o `idioma`. */
function fichaDeProyecto(nombre, generales, zonas) {
  const parteDe = (deQuien, lineas) => (
    { nombre: deQuien, tipo: PROYECTO, ...porSigno(lineas), donde: lineas[0].donde });
  const partes = [
    ...generales.map((una) => parteDe(una.nombre, una.lineas)),
    // Una zona no es un lugar: sus decisiones y sus dudas se guardan con lo de todo el proyecto.
    ...zonas.flatMap((una) => una.lineas.filter(({ signo }) => signo)
      .map((linea) => parteDe(una.nombre, [linea]))),
  ];
  return { nombre, descripcion: partes.flatMap(({ descripcion }) => descripcion), partes };
}

/** Lo que se dijo de un área y lo que se nota si cambia algo suyo. */
function fichaDeArea(nombre, areas, marcas, impactoDe) {
  const suyas = areas.filter((una) => una.nombre === nombre);
  return {
    nombre,
    ...porSigno(suyas.flatMap(({ lineas }) => lineas)),
    rutas: rutasUnicas(suyas.flatMap(({ rutas }) => rutas)),
    donde: suyas[0]?.donde ?? null,
    ...impactoDe([...marcas.filter(({ area }) => area === nombre), ...suyas]),
  };
}

/** Una tarea enumera los lugares que hay que abrir: marcas, archivos y carpetas, en su orden. */
function fichaDeTarea(escrita, marcas) {
  const { nombre: escrito, donde, lineas, menciones } = escrita;
  const lugares = new Map();
  for (const { valor, ruta, existe } of menciones) {
    if (marcas.some(({ nombre }) => nombre === valor)) lugares.set(valor, { marca: valor });
    else if (existe) lugares.set(ruta, { ruta });
  }
  return { nombre: sinPrefijo(escrita), escrito, ...porSigno(lineas), lugares: [...lugares.values()], donde };
}

/** Todo lo que se sabe de una marca. */
function fichaDeMarca(escrita, marcas, protegidas, impactoDe) {
  const { nombre, area, automatica, donde, elemento, lineas, rutas } = escrita;
  const { ruta: archivo, tipo, huella } = loQueSenala(escrita);
  // Dos marcas con el mismo nombre cuentan como una.
  const iguales = marcas.filter((una) => una.nombre === nombre);
  return {
    nombre,
    area,
    automatica,
    archivo,
    linea: elemento?.linea ?? null,
    donde,
    elemento: elemento?.nombre ?? null,
    tipo,
    ...porSigno(lineas),
    juntas: juntasCon(iguales, marcas),
    rutas: rutasUnicas(rutas),
    heredadas: heredadasPor(nombre, archivo, protegidas),
    huella: huella ?? null,
    ...impactoDe(iguales),
  };
}

/** De qué habla una marca: de lo que tiene debajo, de su archivo o, en un .md, de la ruta que nombra. */
function loQueSenala({ sitio, archivo, elemento, lugar, rutas }) {
  if (sitio !== 'readme') return { ruta: archivo, tipo: 'archivo', ...elemento };
  const primera = lugar.find(({ existe }) => existe) ?? lugar[0] ?? { ruta: archivo, tipo: PROYECTO };
  // Si solo habla de un archivo de datos, se vigila entero.
  return { ...primera, huella: rutasUnicas(rutas).length === 1 ? rutas[0].huella : null };
}

/** Reparte las frases de unas líneas según su signo. */
function porSigno(lineas) {
  const conSigno = (buscado) => lineas.filter(({ signo, frase }) => signo === buscado && frase)
    .map(({ frase }) => frase);
  return { descripcion: conSigno(''), decisiones: conSigno('!'), dudas: conSigno('?') };
}

// ── Lo que une unas marcas con otras ──

/** Con quién cambia una marca: con las que nombra y con las que la nombran. */
function juntasCon(iguales, marcas) {
  const [{ nombre }] = iguales;
  const nombradas = iguales.flatMap(({ menciones }) => menciones.map(({ valor }) => valor))
    .filter((valor) => marcas.some((una) => una.nombre === valor));
  const laNombran = marcas.filter(({ menciones }) => menciones.some(({ valor }) => valor === nombre));
  return unicos([...nombradas, ...laNombran.map((una) => una.nombre)]).filter((otra) => otra !== nombre);
}

/** Cada decisión escrita en un .md protege las rutas de las que habla su línea. */
function protegidasPor({ nombre, lineas }) {
  return lineas.filter(({ signo, frase, rutas }) => signo === '!' && frase && rutas.length)
    .map(({ frase, rutas }) => ({ de: nombre, decision: frase, rutas: rutasUnicas(rutas) }));
}

/** Las decisiones de una carpeta valen para todo lo que hay dentro. */
function heredadasPor(nombre, archivo, protegidas) {
  return protegidas
    .filter(({ de, rutas }) => de !== nombre && rutas.some((ruta) => cuelgaDe(archivo, ruta)))
    .map(({ de, decision }) => ({ de, decision }));
}

// ── Rutas y listas ──

const cuelgaDe = (ruta, carpeta) => ruta === carpeta || ruta.startsWith(`${carpeta}/`);
const rutasUnicas = (rutas) => unicos(rutas.map(({ ruta }) => ruta));
const unicos = (lista) => [...new Set(lista)];
