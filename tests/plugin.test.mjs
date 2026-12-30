// Comprueba el plugin como se usa: ya instalado, y en un proyecto que va y vuelve.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { carpetaCon, escribir } from './ayuda.mjs';

const HUERTA = {
  'README.md': '<!-- @atlas proyecto: una huerta -->\n<!-- @atlas huerta.vecinos: (vecinos.json) -->\n',
  'vecinos.json': '{\n  "vecinos": ["Ana"]\n}\n',
  'riego.js': 'x();\n// @atlas! turnos.límite: máximo 2\nexport function regar() {\n  return 2;\n}\n',
};
const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const correr = (orden, argumentos, cwd) => (
  execFileSync(orden, argumentos, { cwd, encoding: 'utf8', maxBuffer: 1e8 }));
const node = (programa, cwd, ...mas) => correr(process.execPath, [programa, '.', ...mas], cwd);
const leer = (raiz, ruta) => readFileSync(join(raiz, ruta), 'utf8');

// Se empaqueta una sola vez, en una carpeta aparte.
const nuevo = mkdtempSync(join(tmpdir(), 'mapacta-plugin-'));
after(() => rmSync(nuevo, { recursive: true, force: true }));
correr(process.execPath, [join(RAIZ, 'herramientas/empaquetar.mjs'), nuevo]);
const SKILL = join(nuevo, 'plugin/skills/mapacta');
const MAPACTA = join(SKILL, 'scripts/mapacta.cjs');
// Lo que hay dentro del ZIP de ChatGPT, en uno de sus archivos o en todos.
const enChatgpt = (raiz, ...rutas) => correr('unzip', ['-p', 'descargas/mapacta-chatgpt.zip', ...rutas], raiz);

/** Un proyecto por el que ya pasó la skill. */
function proyectoConMapa(t, archivos = HUERTA) {
  const raiz = carpetaCon(t, archivos);
  node(MAPACTA, raiz);
  return raiz;
}

test('plugin/ y descargas/ están al día: si falla, falta «npm run empaquetar»', () => {
  const archivos = ['SKILL.md', 'scripts/mapacta.cjs'].map((ruta) => `plugin/skills/mapacta/${ruta}`);
  for (const ruta of [...archivos, 'plugin/README.md', 'plugin/README.es.md', 'plugin/LICENSE']) {
    assert.ok(leer(nuevo, ruta) === leer(RAIZ, ruta), ruta);
  }
  assert.ok(enChatgpt(nuevo) === enChatgpt(RAIZ), 'descargas/mapacta-chatgpt.zip');
  const { name, version } = JSON.parse(leer(RAIZ, 'package.json'));
  for (const texto of [leer(RAIZ, 'plugin/.claude-plugin/plugin.json'), enChatgpt(RAIZ, 'plugin.json')]) {
    const ficha = JSON.parse(texto);
    assert.deepEqual([ficha.name, ficha.version], [name, version]);
  }
});

test('cada paquete lleva lo suyo: la skill suelta y el plugin de ChatGPT, con el mismo programa', () => {
  assert.deepEqual(correr('unzip', ['-Z1', 'dist/mapacta.skill'], nuevo).trim().split('\n').sort(),
    ['mapacta/SKILL.md', 'mapacta/scripts/mapacta.cjs']);
  assert.deepEqual(correr('unzip', ['-Z1', 'descargas/mapacta-chatgpt.zip'], nuevo).trim().split('\n').sort(),
    ['LICENSE', 'assets/icon.png', 'plugin.json', 'skills/mapacta/SKILL.md', 'skills/mapacta/scripts/mapacta.cjs']);
  const programa = leer(SKILL, 'scripts/mapacta.cjs');
  assert.match(programa, /TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION/);
  assert.ok(enChatgpt(nuevo, 'skills/mapacta/scripts/mapacta.cjs') === programa);
});

test('las instrucciones de cada IA se pueden instalar, están completas y traen la regla palabra por palabra', () => {
  for (const texto of [leer(SKILL, 'SKILL.md'), enChatgpt(nuevo, 'skills/mapacta/SKILL.md')]) {
    const [, descripcion] = texto.match(/^---\nname: mapacta\ndescription: (.+)\n---\n/);
    assert.ok(descripcion.length <= 1024);
    // Los dos últimos signos cortan un texto sin comillas en YAML.
    assert.doesNotMatch(descripcion, /claude|anthropic|[<>]|: | #/i);
    assert.ok(texto.includes(`\n\n${leer(RAIZ, 'src/idiomas/es/regla.md').trim()}\n\n`));
    assert.doesNotMatch(texto, /\{\{|\}\}/);
  }
  // Esa variable solo la rellena Claude.
  assert.doesNotMatch(enChatgpt(nuevo, 'skills/mapacta/SKILL.md'), /CLAUDE_SKILL_DIR/);
});

test('los ejemplos de las instrucciones se leen sin avisos: de ellos aprende la IA', (t) => {
  const texto = leer(SKILL, 'SKILL.md');
  const ejemplos = (tipo) => texto.split(`\`\`\`${tipo}\n`).slice(1).map((trozo) => trozo.split('```')[0]);
  const [enIngles, enEspanol] = ejemplos('js').map((js) => ({ 'riego.js': `x();\n${js}` }));
  const raiz = carpetaCon(t, { ...enEspanol, 'README.md': ejemplos('html')[0], 'datos/vecinos.json': '{}' });
  assert.match(node(MAPACTA, raiz), /marcas: 2 · decisiones: 2 · por confirmar: 1\n$/);
  assert.match(node(MAPACTA, carpetaCon(t, enIngles), 'en'), /marks: 1 · decisions: 1 · to confirm: 1\n$/);
});

test('empaquetado y sin nada instalado, genera lo mismo que el código suelto y no deja ningún programa', (t) => {
  for (const idioma of ['es', 'en']) {
    const [raiz, suelta] = [carpetaCon(t, HUERTA), carpetaCon(t, HUERTA)];
    node(join(RAIZ, 'src/mapacta.mjs'), suelta, idioma);
    execFileSync(process.execPath, [MAPACTA, '.', idioma], { cwd: raiz, env: { PATH: '' } });
    assert.deepEqual(readdirSync(join(raiz, '.mapacta')), ['indice.json']);
    for (const ruta of ['.mapacta/indice.json', 'MAPACTA.html', 'MAPACTA.md']) {
      const nombres = [raiz, suelta].map((carpeta) => leer(carpeta, ruta).replaceAll(basename(carpeta), ''));
      assert.equal(nombres[0], nombres[1], `${idioma} ${ruta}`);
    }
  }
});

test('va en un ZIP a una IA que no tiene Mapacta y, al volver, el mapa cuenta lo que cambió allí', (t) => {
  const raiz = proyectoConMapa(t);
  const otra = carpetaCon(t, {});
  correr('zip', ['-qr', 'todo.zip', '.'], raiz);
  correr('unzip', ['-q', join(raiz, 'todo.zip')], otra);
  assert.doesNotMatch(node(MAPACTA, otra), /Cambió|Avisos|no sé/);
  for (const ruta of ['MAPACTA.html', 'MAPACTA.md', '.mapacta/indice.json']) {
    assert.equal(leer(otra, ruta), leer(raiz, ruta), ruta);
  }
  escribir(otra, { 'riego.js': HUERTA['riego.js'].replace('máximo 2', 'máximo 3') });
  node(MAPACTA, otra);
  assert.match(leer(otra, 'MAPACTA.md'), /antes «máximo 2»; ahora «máximo 3»/);
});

test('en un clon con los fines de línea de Windows, Git no ve ningún cambio', (t) => {
  const raiz = proyectoConMapa(t);
  const clon = join(carpetaCon(t, {}), 'clon');
  const git = (cwd, ...orden) => correr('git', ['-c', 'user.name=x', '-c', 'user.email=x', ...orden], cwd);
  git(raiz, 'init', '-q');
  git(raiz, 'add', '-A');
  git(raiz, 'commit', '-qm', 'uno');
  git(raiz, 'clone', '-q', '-c', 'core.autocrlf=true', raiz, clon);
  assert.match(leer(clon, 'riego.js'), /\r\n/);
  assert.doesNotMatch(node(MAPACTA, clon), /Cambió|Avisos|no sé/);
  assert.equal(git(clon, 'status', '--porcelain'), '');
});
