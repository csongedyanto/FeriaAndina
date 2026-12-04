import { Router } from 'express';
import type { Pool } from 'pg';
import { crearPedido, ErrorPedido } from './pedidos.servicio.js';
import type { ItemPedido } from './pedidos.stock.js';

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