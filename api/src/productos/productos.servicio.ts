export type Producto = {
  id: number;
  nombre: string;
  precio: number;
  stock: number;
  categoria: string;
};

export type BaseProductos = {
  query: (sql: string, parametros: Array<number | string>) => Promise<{ rows: Producto[] }>;
};

export const PRODUCTOS_POR_PAGINA = 20;

const CAMPOS_PRODUCTO = 'id, nombre, precio::double precision AS precio, stock, categoria';
const COLUMNAS_PRODUCTO = `SELECT ${CAMPOS_PRODUCTO}
       FROM productos`;

export async function listarProductos(
  db: BaseProductos,
  cooperativaId: number,
  desplazamiento: number,
): Promise<Producto[]> {
  const { rows } = await db.query(
    `${COLUMNAS_PRODUCTO}
      WHERE cooperativa_id = $1 AND dado_de_baja_en IS NULL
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
      WHERE id = $1 AND cooperativa_id = $2 AND dado_de_baja_en IS NULL`,
    [productoId, cooperativaId],
  );
  return rows[0] ?? null;
}

export type ProductoNuevo = Omit<Producto, 'id'>;

export async function crearProducto(
  db: BaseProductos,
  cooperativaId: number,
  producto: ProductoNuevo,
): Promise<Producto> {
  const { rows } = await db.query(
    `INSERT INTO productos (cooperativa_id, nombre, precio, stock, categoria)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING ${CAMPOS_PRODUCTO}`,
    [cooperativaId, producto.nombre, producto.precio, producto.stock, producto.categoria],
  );
  return rows[0];
}

const CAMPOS_EDITABLES = ['nombre', 'precio', 'stock', 'categoria'] as const;

export async function modificarProducto(
  db: BaseProductos,
  cooperativaId: number,
  productoId: number,
  cambios: Partial<ProductoNuevo>,
): Promise<Producto | null> {
  const campos = CAMPOS_EDITABLES.filter((campo) => cambios[campo] !== undefined);
  const valores = campos.map((campo) => cambios[campo] as number | string);
  const asignaciones = campos.map((campo, indice) => `${campo} = $${indice + 3}`).join(', ');
  const { rows } = await db.query(
    `UPDATE productos
        SET ${asignaciones}
      WHERE id = $1 AND cooperativa_id = $2 AND dado_de_baja_en IS NULL
      RETURNING ${CAMPOS_PRODUCTO}`,
    [productoId, cooperativaId, ...valores],
  );
  return rows[0] ?? null;
}

/**
 * Suma en la misma sentencia para no pisar compras ni altas simultáneas.
 * Devuelve 'excede' si el resultado no entra en la columna integer.
 */
export async function agregarStock(
  db: BaseProductos,
  cooperativaId: number,
  productoId: number,
  unidades: number,
): Promise<Producto | 'excede' | null> {
  const { rows } = await db.query(
    `UPDATE productos
        SET stock = stock + $3
      WHERE id = $1 AND cooperativa_id = $2 AND dado_de_baja_en IS NULL AND stock <= 2147483647 - $3
      RETURNING ${CAMPOS_PRODUCTO}`,
    [productoId, cooperativaId, unidades],
  );
  if (rows[0]) return rows[0];
  const existe = await db.query(
    'SELECT 1 FROM productos WHERE id = $1 AND cooperativa_id = $2 AND dado_de_baja_en IS NULL',
    [productoId, cooperativaId],
  );
  return existe.rows.length > 0 ? 'excede' : null;
}

/** Baja lógica: el producto queda en la base para conservar los ítems de pedidos anteriores. */
export async function darDeBajaProducto(
  db: BaseProductos,
  cooperativaId: number,
  productoId: number,
): Promise<boolean> {
  const { rows } = await db.query(
    `UPDATE productos
        SET dado_de_baja_en = now()
      WHERE id = $1 AND cooperativa_id = $2 AND dado_de_baja_en IS NULL
      RETURNING ${CAMPOS_PRODUCTO}`,
    [productoId, cooperativaId],
  );
  return rows.length > 0;
}
