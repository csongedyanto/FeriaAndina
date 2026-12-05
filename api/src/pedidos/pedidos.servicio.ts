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
  cooperativaId: number,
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
    }>(
      `SELECT id, cooperativa_id, stock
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
      'INSERT INTO pedidos (cooperativa_id) VALUES ($1) RETURNING id',
      [cooperativaId],
    );
    const { id } = pedido.rows[0];

    for (const { productoId, cantidad } of items) {
      await cliente.query(
        'INSERT INTO items_pedido (pedido_id, producto_id, cantidad) VALUES ($1, $2, $3)',
        [id, productoId, cantidad],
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