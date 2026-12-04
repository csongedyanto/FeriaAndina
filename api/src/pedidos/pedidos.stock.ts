export type ItemPedido = {
  productoId: number;
  cantidad: number;
};

type ProductoConStock = {
  id: number;
  stock: number;
};

export function sumarCantidades(items: readonly ItemPedido[]) {
  const cantidades = new Map<number, number>();

  for (const { productoId, cantidad } of items) {
    cantidades.set(productoId, (cantidades.get(productoId) ?? 0) + cantidad);
  }

  return cantidades;
}

export function hayStockSuficiente(
  cantidades: ReadonlyMap<number, number>,
  productos: readonly ProductoConStock[],
): boolean {
  return productos.every(
    ({ id, stock }) => (cantidades.get(id) ?? 0) <= stock,
  );
}