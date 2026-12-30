// @atlas pruebas.ayuda: crea proyectos de mentira en una carpeta temporal, para las demás pruebas

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createContext, Script } from 'node:vm';

import { leerProyecto } from '../src/codigo.mjs';
import { construirIndice } from '../src/indice.mjs';
import { recordar } from '../src/memoria.mjs';
import { textosDeLaPagina } from '../src/pagina.mjs';
import { leerTexto } from '../src/textos.mjs';

/** Una copia del índice de referencia, que cada prueba puede cambiar. */
export function gimnasio() {
  return JSON.parse(readFileSync(new URL('./fixtures/gimnasio.indice.json', import.meta.url)));
}

/** Lo que la página prepara antes de dibujar, sin navegador: cada cosa se pide por su nombre. */
export function paginaCon(indice) {
  const document = { getElementById: (id) => (id === 'datos' ? { textContent: JSON.stringify(indice) } : {}) };
  const pagina = createContext({ document, location: { hash: '' }, URLSearchParams });
  const partes = ['reglas', 'pasos', 'datos', 'direccion', 'piezas', 'mapa'];
  for (const codigo of [textosDeLaPagina(), ...partes.map((parte) => leerTexto(`pagina/${parte}.js`))]) {
    new Script(codigo).runInContext(pagina);
  }
  return new Proxy({}, { get: (_, nombre) => new Script(nombre).runInContext(pagina) });
}

/** Crea una carpeta con estos archivos, { ruta: contenido }, y la borra al terminar la prueba. */
export function carpetaCon(t, archivos) {
  const raiz = mkdtempSync(join(tmpdir(), 'mapacta-'));
  t.after(() => rmSync(raiz, { recursive: true, force: true }));
  escribir(raiz, archivos);
  return raiz;
}

export function escribir(raiz, archivos) {
  for (const [ruta, contenido] of Object.entries(archivos)) {
    mkdirSync(dirname(join(raiz, ruta)), { recursive: true });
    writeFileSync(join(raiz, ruta), contenido);
  }
}

/** Los grupos de marcas de un solo archivo. */
export function leerArchivo(t, ruta, contenido) {
  return leerProyecto(carpetaCon(t, { [ruta]: contenido })).grupos;
}

/** El índice después de pasar por varias versiones del proyecto. */
export function vida(t, ...versiones) {
  let indice = null;
  for (const archivos of versiones) {
    indice = recordar(construirIndice(leerProyecto(carpetaCon(t, archivos))), indice);
  }
  return indice;
}
