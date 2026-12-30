// Muestra sintética: importes enteros, sin moneda ni redondeo.

// @atlas ventas.subtotal: precio base compartido con los convenios
export function subtotal(productos) {
  return productos.reduce((suma, precio) => suma + precio, 0);
}

// @atlas ventas.cobro: descuento del 10 % solo en productos del carrito, despacho completo
export function precioFinal(productos, despacho) {
  return subtotal(productos) * 0.9 + despacho;
}

export function facturaMensual(productos) {
  return subtotal(productos);
}
