// @atlas salidas.paquete: prepara lo que se instala: plugin/ para Claude y un ZIP para ChatGPT
// @atlas: el programa es un solo archivo, mapacta.cjs, y funciona sin instalar nada y sin internet

import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { build } from 'esbuild';

import { PARTES } from '../src/pagina.mjs';
import { IDIOMAS, leerTexto } from '../src/textos.mjs';

const RAIZ = join(import.meta.dirname, '..');
// Para instalarla, la carpeta de una skill tiene que llamarse igual que ella.
const SKILL = 'plugin/skills/mapacta';
const CABECERA = '#!/usr/bin/env node\n'
  + '/* Mapacta. Su código, legible, está en la carpeta src de su repositorio. Incluye TypeScript,\n'
  + '   (c) Microsoft Corporation, licencia Apache 2.0: está entera al final. */';
// Una fecha fija: así el mismo contenido da siempre el mismo ZIP, y Git no ve cambios donde no los hay.
const FECHA = new Date('2026-01-01T00:00:00Z');
// Lo que Mapacta lee del disco y empaquetado tiene que llevar dentro.
const TEXTOS = [
  ...Object.keys(IDIOMAS).flatMap((idioma) => [`idiomas/${idioma}/pagina.js`, `idiomas/${idioma}/regla.md`]),
  ...PARTES.map((parte) => `pagina/${parte}`),
];

/** Prepara dentro de `destino` el plugin de Claude, la skill suelta para otras IA y el plugin de ChatGPT. */
async function empaquetar(destino = RAIZ) {
  const skill = join(destino, SKILL);
  await crearPrograma(join(skill, 'scripts/mapacta.cjs'));
  writeFileSync(join(skill, 'SKILL.md'), instrucciones('claude'));
  for (const archivo of ['README.md', 'README.es.md', 'LICENSE']) {
    copyFileSync(join(RAIZ, archivo), join(destino, 'plugin', archivo));
  }
  comprimir(join(destino, 'dist/mapacta.skill'), join(skill, '..'), ['mapacta']);
  empaquetarParaChatgpt(destino);
  return destino;
}

/** El plugin de ChatGPT lleva el mismo programa, con la ficha y las instrucciones que hacen falta allí. */
function empaquetarParaChatgpt(destino) {
  const plugin = join(destino, 'dist/chatgpt');
  const archivos = {
    'plugin.json': leerTexto('ia/chatgpt/plugin.json'),
    LICENSE: readFileSync(join(RAIZ, 'LICENSE')),
    'assets/icon.png': readFileSync(join(RAIZ, 'plugin/.claude-plugin/icon.png')),
    'skills/mapacta/SKILL.md': instrucciones('chatgpt'),
    'skills/mapacta/scripts/mapacta.cjs': readFileSync(join(destino, SKILL, 'scripts/mapacta.cjs')),
  };
  for (const [nombre, contenido] of Object.entries(archivos)) {
    const ruta = join(plugin, nombre);
    mkdirSync(dirname(ruta), { recursive: true });
    writeFileSync(ruta, contenido);
    utimesSync(ruta, FECHA, FECHA);
  }
  comprimir(join(destino, 'descargas/mapacta-chatgpt.zip'), plugin, Object.keys(archivos));
}

/** Crea el ZIP desde cero, para que no quede nada del anterior. */
function comprimir(zip, carpeta, contenido) {
  mkdirSync(dirname(zip), { recursive: true });
  rmSync(zip, { force: true });
  execFileSync('zip', ['-q', '-X', '-D', '-r', zip, ...contenido],
    { cwd: carpeta, env: { ...process.env, TZ: 'UTC' } });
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

/** Lo que lee cada IA: lo común, con la regla y lo propio de esa IA en sus huecos. Así nada se escribe dos veces. */
function instrucciones(ia) {
  return leerTexto('SKILL.md').replace(/\{\{(\w+)\}\}/g, (_, hueco) => (
    leerTexto(hueco === 'regla' ? 'idiomas/es/regla.md' : `ia/${ia}/${hueco}.md`).trim()));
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
