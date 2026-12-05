import type { Pool } from 'pg';
import {
  hayStockSuficiente,
  sumarCantidades,
  type ItemPedido,
} from './pedidos.stock.js';

export class ErrorPedido extends Error {
  constructor(readonly estadoHttp: number, mensaje: string) {
    super(mensaje);
  }
}

export async function crearPedido(
  db: Pick<Pool, 'connect'>,
  { cooperativaId, compradorId }: { cooperativaId: number; compradorId: number },
  items: ItemPedido[],
): Promise<number> {
  const cantidades = sumarCantidades(items);
  const cliente = await db.connect();

  try {
    await cliente.query('BEGIN');

    const cooperativa = await cliente.query(
      'SELECT id FROM cooperativas WHERE id = $1 FOR KEY SHARE',
      [cooperativaId],
    );

    if (cooperativa.rows.length === 0) {
      throw new ErrorPedido(404, 'La cooperativa no existe');
    }

    const productos = await cliente.query<{
      id: number;
      cooperativa_id: number;
      stock: number;
      precio: string;
    }>(
      `SELECT id, cooperativa_id, stock, precio
       FROM productos
       WHERE id = ANY($1::int[]) AND dado_de_baja_en IS NULL
       ORDER BY id
       FOR UPDATE`,
      [[...cantidades.keys()]],
    );

    if (productos.rows.length !== cantidades.size) {
      throw new ErrorPedido(404, 'Uno de los productos no existe');
    }

    if (productos.rows.some((producto) => producto.cooperativa_id !== cooperativaId)) {
      throw new ErrorPedido(400, 'Uno de los productos pertenece a otra cooperativa');
    }

    if (!hayStockSuficiente(cantidades, productos.rows)) {
      throw new ErrorPedido(409, 'Stock insuficiente para el producto solicitado');
    }

    const pedido = await cliente.query<{ id: number }>(
      `INSERT INTO pedidos (cooperativa_id, comprador_id, estado)
       VALUES ($1, $2, 'recibido') RETURNING id`,
      [cooperativaId, compradorId],
    );
    const { id } = pedido.rows[0];
    const precios = new Map(productos.rows.map((producto) => [producto.id, producto.precio]));

    for (const { productoId, cantidad } of items) {
      await cliente.query(
        `INSERT INTO items_pedido (pedido_id, producto_id, cantidad, precio_unitario)
         VALUES ($1, $2, $3, $4)`,
        [id, productoId, cantidad, precios.get(productoId)],
      );
    }

    for (const [productoId, cantidad] of cantidades) {
      await cliente.query(
        'UPDATE productos SET stock = stock - $1 WHERE id = $2',
        [cantidad, productoId],
      );
    }

    await cliente.query('COMMIT');
    return id;
  } catch (error) {
    await cliente.query('ROLLBACK');
    throw error;
  } finally {
    cliente.release();
  }
}