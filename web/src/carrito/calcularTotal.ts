export interface ItemCarrito {
  precio: number;
  cantidad: number;
  descuento?: number;
}

/**
 * Calcula el total a pagar de una lista de artículos en el carrito.
 *
 * @param items Lista de artículos del carrito.
 * @returns Total redondeado a 2 decimales.
 * @throws {Error} Si alguna cantidad es negativa, con el mensaje "Cantidad inválida".
 */
export function calcularTotal(items: ItemCarrito[]): number {
  let total = 0;

  for (const item of items) {
    if (item.cantidad < 0) {
      throw new Error("Cantidad inválida");
    }

    const descuento = item.descuento ?? 0;
    const subtotal = item.precio * item.cantidad * (1 - descuento);
    total += subtotal;
  }

  return Math.round((total + Number.EPSILON) * 100) / 100;
}
