import { Router } from 'express';
import type { Pool } from 'pg';

type ItemPedido = {
  productoId: number;
  cantidad: number;
};

function esEnteroPositivo(valor: unknown): valor is number {
  return typeof valor === 'number'
    && Number.isInteger(valor)
    && valor > 0
    && valor <= 2_147_483_647;
}

function esItemPedido(valor: unknown): valor is ItemPedido {
  return typeof valor === 'object' && valor !== null
    && 'productoId' in valor && esEnteroPositivo(valor.productoId)
    && 'cantidad' in valor && esEnteroPositivo(valor.cantidad);
}

class ErrorPedido extends Error {
  constructor(readonly estadoHttp: number, mensaje: string) {
    super(mensaje);
  }
}

async function crearPedido(
  db: Pick<Pool, 'connect'>,
  cooperativaId: number,
  items: ItemPedido[],
): Promise<number> {
  const cantidades = new Map<number, number>();

  for (const { productoId, cantidad } of items) {
    cantidades.set(productoId, (cantidades.get(productoId) ?? 0) + cantidad);
  }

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
       WHERE id = ANY($1::int[])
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

    for (const producto of productos.rows) {
      if ((cantidades.get(producto.id) ?? 0) > producto.stock) {
        throw new ErrorPedido(409, 'Stock insuficiente para el producto solicitado');
      }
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

export function crearRouterPedidos(db: Pick<Pool, 'connect'>) {
  const router = Router();

  router.post('/pedidos', async (req, res, next) => {
    const { cooperativaId, items } = req.body ?? {};

    if (
      !esEnteroPositivo(cooperativaId)
      || !Array.isArray(items)
      || items.length === 0
      || !items.every(esItemPedido)
    ) {
      res.status(400).json({ error: 'Los datos del pedido son inválidos' });
      return;
    }

    try {
      const id = await crearPedido(db, cooperativaId, items);
      res.status(201).json({ id });
    } catch (error) {
      if (error instanceof ErrorPedido) {
        res.status(error.estadoHttp).json({ error: error.message });
        return;
      }
      next(error);
    }
  });

  return router;
}