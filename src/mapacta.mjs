// @atlas salidas.comando: el comando mapacta; une las piezas y cuenta en pocas líneas cómo quedó el proyecto
// @atlas: lo que imprime lo lee la IA; la persona mira el mapa

import { resolve } from 'node:path';

import { leerProyecto } from './codigo.mjs';
import { guardar, leerIndiceGuardado } from './guardar.mjs';
import { construirIndice, fichasDe } from './indice.mjs';
import { recordar } from './memoria.mjs';
import { escribirPagina } from './pagina.mjs';
import { escribirResumen } from './resumen.mjs';
import { enUnaLinea, IDIOMAS, T, usarIdioma } from './textos.mjs';

const NODE_MINIMO = 22;
const AVISOS_A_LA_VISTA = 20;

/** Ejecuta el comando en una carpeta. Con cualquier opción, como `--help`, solo dice cómo se usa. */
function principal(carpeta = '.', idioma) {
  const { node } = process.versions;
  const loHay = usarIdioma(idioma);
  if (parseInt(node, 10) < NODE_MINIMO) fallar(T.comando.nodeAntiguo(NODE_MINIMO, node));
  else if (carpeta.startsWith('-')) console.log(T.comando.ayuda);
  else if (idioma && !loHay) fallar(T.comando.otroIdioma(enUnaLinea(idioma), Object.keys(IDIOMAS).join(', ')));
  else {
    try {
      generar(resolve(carpeta), idioma);
    } catch (error) {
      fallar(T.comando.noPudo(enUnaLinea(error.message)));
    }
  }
}

function fallar(motivo) {
  console.error(motivo);
  process.exitCode = 1;
}

/** Genera los tres archivos de una carpeta y cuenta cómo quedó. Si no se dice el idioma, sigue en el suyo. */
function generar(raiz, idioma) {
  const { guardado, seOlvido } = leerIndiceGuardado(raiz);
  if (!idioma) usarIdioma(guardado?.idioma);
  const indice = recordar(construirIndice(leerProyecto(raiz)), guardado);
  guardar(raiz, {
    resumen: escribirResumen(indice),
    mapa: escribirPagina(indice),
    indice: `${JSON.stringify(indice, null, 2)}\n`,
  });
  informar(indice, seOlvido);
}

/** Los totales, los cambios en una sola línea y los avisos. El detalle está en MAPACTA.md. */
function informar(indice, seOlvido) {
  const { revision, marcas, cambios, avisos } = indice;
  const fichas = fichasDe(indice);
  const contadas = (frases) => fichas.flatMap((ficha) => ficha[frases]).length;
  const cambiadas = new Set(cambios.map(({ marca }) => marca));
  console.log([
    T.comando.totales(revision, marcas.length, contadas('decisiones'), contadas('dudas')),
    seOlvido && T.comando.seOlvido,
    !fichas.length && T.comando.sinMarcas,
    cambios.length && T.comando.cambio([...cambiadas].join(', ')),
    avisos.length && T.comando.avisos(avisos.length),
    ...avisos.slice(0, AVISOS_A_LA_VISTA).map(({ texto, lugares }) => `- ${lugares.join(', ')}: ${texto}`),
  ].filter(Boolean).map(enUnaLinea).join('\n'));
}

principal(...process.argv.slice(2));
