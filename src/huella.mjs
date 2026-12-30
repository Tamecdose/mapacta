// @atlas lector.huella: resume un contenido en 12 letras y números, para saber después si cambió

import { createHash } from 'node:crypto';

// ── Lo que usan los demás archivos ──

/** La huella de un texto: si cambia una sola letra, cambia la huella. */
export function huellaDe(texto) {
  return createHash('sha256').update(texto).digest('hex').slice(0, 12);
}

/** La huella de un trozo de código. No cambia por los espacios, el tipo de comillas ni las comas de sobra. */
export function huellaDeCodigo(codigo) {
  return huellaDe(codigo.replace(/[\s;]+/g, '').replace(/,(?=[)\]}])/g, '').replace(/["`]/g, "'"));
}
