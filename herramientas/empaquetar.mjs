// @atlas salidas.paquete: rellena plugin/, lo que se instala en Claude: el programa y sus instrucciones
// @atlas: el programa es un solo archivo, mapacta.cjs, y funciona sin instalar nada y sin internet

import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { build } from 'esbuild';

import { PARTES } from '../src/pagina.mjs';
import { IDIOMAS, leerTexto } from '../src/textos.mjs';

const RAIZ = join(import.meta.dirname, '..');
// Para instalarla, la carpeta de una skill tiene que llamarse igual que ella.
const SKILL = 'plugin/skills/mapacta';
const CABECERA = '#!/usr/bin/env node\n'
  + '/* Mapacta. Su código, legible, está en la carpeta src de su repositorio. Incluye TypeScript,\n'
  + '   (c) Microsoft Corporation, licencia Apache 2.0: está entera al final. */';
const HUECO_DE_LA_REGLA = '{{regla}}';
// Lo que Mapacta lee del disco y empaquetado tiene que llevar dentro.
const TEXTOS = [
  ...Object.keys(IDIOMAS).flatMap((idioma) => [`idiomas/${idioma}/pagina.js`, `idiomas/${idioma}/regla.md`]),
  ...PARTES.map((parte) => `pagina/${parte}`),
];

/** Rellena plugin/ dentro de `destino` y deja también la skill suelta, para otras IA, en dist/mapacta.skill. */
async function empaquetar(destino = RAIZ) {
  const skill = join(destino, SKILL);
  await crearPrograma(join(skill, 'scripts/mapacta.cjs'));
  writeFileSync(join(skill, 'SKILL.md'), instrucciones());
  for (const archivo of ['README.md', 'README.en.md', 'LICENSE']) {
    copyFileSync(join(RAIZ, archivo), join(destino, 'plugin', archivo));
  }
  mkdirSync(join(destino, 'dist'), { recursive: true });
  // Con «-FS» no queda nada de un mapacta.skill anterior.
  execFileSync('zip', ['-q', '-X', '-D', '-r', '-FS', join(destino, 'dist/mapacta.skill'), 'mapacta'],
    { cwd: join(skill, '..') });
  return destino;
}

/** Junta Mapacta, sus textos y TypeScript con su licencia en un solo archivo. */
async function crearPrograma(ruta) {
  const textos = TEXTOS.map((nombre) => [nombre, leerTexto(nombre)]);
  await build({
    entryPoints: [join(RAIZ, 'src/mapacta.mjs')],
    outfile: ruta,
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node22',
    minify: true,
    legalComments: 'eof',
    banner: { js: CABECERA },
    footer: { js: licenciaDeTypescript() },
    define: {
      TEXTOS_DEL_PAQUETE: JSON.stringify(Object.fromEntries(textos)),
      'import.meta.url': 'undefined',
    },
    logLevel: 'warning',
  });
}

/** Lo que lee la IA, con la regla en su hueco: así la regla se escribe una sola vez. */
function instrucciones() {
  return leerTexto('SKILL.md').replace(HUECO_DE_LA_REGLA, () => leerTexto('idiomas/es/regla.md').trim());
}

/** La licencia, como un comentario: viaja dentro del programa y nadie la puede dejar atrás. */
function licenciaDeTypescript() {
  const paquete = import.meta.resolve('typescript/package.json');
  const textos = ['LICENSE.txt', 'ThirdPartyNoticeText.txt']
    .map((archivo) => readFileSync(new URL(archivo, paquete), 'utf8').replaceAll('\r\n', '\n'));
  // Uno de los textos trae un cierre de comentario, que cortaría este antes de tiempo.
  return `/*\n${textos.join('\n\n').replaceAll('*/', '* /')}\n*/`;
}

console.log(`Listo: ${await empaquetar(process.argv[2])}`);
