// Comprueba lo que devuelve la tienda, no cómo está escrita.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import * as tienda from './fixtures/tienda.mjs';

const FILAS = [
  { productos: [20, 80], despacho: 10, subtotal: 100, precioFinal: 100, facturaMensual: 100 },
  { productos: [20, 80], despacho: 0, subtotal: 100, precioFinal: 90, facturaMensual: 100 },
  { productos: [20, 80], despacho: 30, subtotal: 100, precioFinal: 120, facturaMensual: 100 },
  { productos: [], despacho: 10, subtotal: 0, precioFinal: 10, facturaMensual: 0 },
  { productos: [100, 100], despacho: 20, subtotal: 200, precioFinal: 200, facturaMensual: 200 },
];

// Cada salida es una prueba propia y recibe su propia copia de los productos:
// la factura se comprueba aunque el subtotal o el cobro ya hayan fallado.
for (const { productos, despacho, ...salidas } of FILAS) {
  for (const [salida, esperado] of Object.entries(salidas)) {
    test(`${salida} · productos [${productos.join(', ')}], despacho ${despacho} → ${esperado}`, () => {
      assert.equal(tienda[salida]([...productos], despacho), esperado);
    });
  }
}
