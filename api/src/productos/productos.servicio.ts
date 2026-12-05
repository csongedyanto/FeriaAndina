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

const COLUMNAS_PRODUCTO = `SELECT id, nombre, precio::double precision AS precio, stock, categoria
       FROM productos`;

export async function listarProductos(
  db: BaseProductos,
  cooperativaId: number,
  desplazamiento: number,
): Promise<Producto[]> {
  const { rows } = await db.query(
    `${COLUMNAS_PRODUCTO}
      WHERE cooperativa_id = $1
      ORDER BY nombre, id
      LIMIT $2 OFFSET $3`,
    [cooperativaId, PRODUCTOS_POR_PAGINA, desplazamiento],
  );
  return rows;
}

export async function buscarProductoDeCooperativa(
  db: BaseProductos,
  cooperativaId: number,
  productoId: number,
): Promise<Producto | null> {
  const { rows } = await db.query(
    `${COLUMNAS_PRODUCTO}
      WHERE id = $1 AND cooperativa_id = $2`,
    [productoId, cooperativaId],
  );
  return rows[0] ?? null;
}
