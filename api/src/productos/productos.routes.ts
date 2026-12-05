import { Router } from 'express';
import {
  listarProductos,
  PRODUCTOS_POR_PAGINA,
  type BaseProductos,
} from './productos.servicio.js';

export const ID_MAXIMO = 2_147_483_647;

export function enteroPositivo(valor: unknown): number {
  if (typeof valor !== 'string' || !/^\d+$/.test(valor)) {
    return NaN;
  }
  const numero = Number(valor);
  return Number.isSafeInteger(numero) && numero > 0 ? numero : NaN;
}

export function desplazamientoDePagina(valor: unknown): number {
  const desplazamiento = (enteroPositivo(valor ?? '1') - 1) * PRODUCTOS_POR_PAGINA;
  return Number.isSafeInteger(desplazamiento) ? desplazamiento : NaN;
}

export function crearRouterProductos(db: BaseProductos): Router {
  const router = Router();

  router.get('/productos', async (req, res) => {
    const cooperativaId = enteroPositivo(req.query.cooperativaId);
    if (Number.isNaN(cooperativaId) || cooperativaId > ID_MAXIMO) {
      res.status(400).json({ error: 'cooperativaId inválido' });
      return;
    }

    const desplazamiento = desplazamientoDePagina(req.query.pagina);
    if (Number.isNaN(desplazamiento)) {
      res.status(400).json({ error: 'pagina inválida' });
      return;
    }

    res.json(await listarProductos(db, cooperativaId, desplazamiento));
  });

  return router;
}
