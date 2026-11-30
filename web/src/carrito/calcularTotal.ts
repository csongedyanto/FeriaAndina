export interface ItemCarrito {
  precio: number;
  cantidad: number;
  descuento?: number;
}

function redondearADosDecimales(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

export function calcularTotal(items: ItemCarrito[]): number {
  const total = items.reduce((acumulado, item) => {
    if (item.cantidad < 0) {
      throw new Error("Cantidad inválida");
    }

    const descuento = item.descuento ?? 0;
    const precioUnitario = item.precio * (1 - descuento);
    return acumulado + precioUnitario * item.cantidad;
  }, 0);

  return redondearADosDecimales(total);
}
