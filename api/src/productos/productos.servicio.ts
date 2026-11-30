export type Producto = {
  id: number;
  nombre: string;
  precio: number;
  stock: number;
  categoria: string;
};

export type BaseProductos = {
  query: (sql: string, parametros: number[]) => Promise<{ rows: Producto[] }>;
};

export const PRODUCTOS_POR_PAGINA = 20;

export async function listarProductos(
  db: BaseProductos,
  cooperativaId: number,
  desplazamiento: number,
): Promise<Producto[]> {
  const { rows } = await db.query(
    `SELECT id, nombre, precio::double precision AS precio, stock, categoria
       FROM productos
      WHERE cooperativa_id = $1
      ORDER BY nombre, id
      LIMIT $2 OFFSET $3`,
    [cooperativaId, PRODUCTOS_POR_PAGINA, desplazamiento],
  );
  return rows;
}
