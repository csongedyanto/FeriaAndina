import type { BaseSesiones } from '../sesiones/sesiones.servicio.js';

export type BaseConsultas = BaseSesiones;

export type ItemPedidoCooperativa = {
  productoId: number;
  nombre: string;
  cantidad: number;
  precioUnitario: number;
};

export type PedidoCooperativa = {
  id: number;
  estado: string;
  comprador: string | null;
  entregadoEn: Date | null;
  total: number;
  items: ItemPedidoCooperativa[];
};

export const PEDIDOS_POR_PAGINA = 20;

const CONSULTA_PEDIDOS = `
  SELECT pedido.id,
         pedido.estado,
         usuario.email AS comprador,
         pedido.entregado_en AS "entregadoEn",
         sum(item.cantidad * item.precio_unitario)::double precision AS total,
         json_agg(json_build_object(
           'productoId', item.producto_id,
           'nombre', producto.nombre,
           'cantidad', item.cantidad,
           'precioUnitario', item.precio_unitario::double precision
         ) ORDER BY item.id) AS items
    FROM pedidos AS pedido
    JOIN items_pedido AS item ON item.pedido_id = pedido.id
    JOIN productos AS producto ON producto.id = item.producto_id
    LEFT JOIN usuarios AS usuario ON usuario.id = pedido.comprador_id`;

export async function listarPedidosDeCooperativa(
  db: BaseConsultas,
  cooperativaId: number,
  desplazamiento: number,
): Promise<PedidoCooperativa[]> {
  const { rows } = await db.query<PedidoCooperativa>(
    `${CONSULTA_PEDIDOS}
      WHERE pedido.cooperativa_id = $1
      GROUP BY pedido.id, usuario.email
      ORDER BY pedido.id DESC
      LIMIT $2 OFFSET $3`,
    [cooperativaId, PEDIDOS_POR_PAGINA, desplazamiento],
  );
  return rows;
}

export type EstadoDestino = 'preparado' | 'entregado';

const ESTADO_PREVIO: Record<EstadoDestino, string> = { preparado: 'recibido', entregado: 'preparado' };

export function esEstadoDestino(valor: unknown): valor is EstadoDestino {
  return valor === 'preparado' || valor === 'entregado';
}

/**
 * El UPDATE solo cambia el pedido si sigue en el estado previo, así dos solicitudes
 * simultáneas no pueden aplicar la misma transición dos veces.
 */
export async function avanzarEstadoPedido(
  db: BaseConsultas,
  cooperativaId: number,
  pedidoId: number,
  estado: EstadoDestino,
): Promise<PedidoCooperativa | { error: 'no-encontrado' } | { error: 'transicion'; actual: string }> {
  const cambio = await db.query<{ id: number }>(
    `UPDATE pedidos
        SET estado = $3::text,
            entregado_en = CASE WHEN $3::text = 'entregado' THEN now() ELSE entregado_en END
      WHERE id = $1 AND cooperativa_id = $2 AND estado = $4
      RETURNING id`,
    [pedidoId, cooperativaId, estado, ESTADO_PREVIO[estado]],
  );

  if (cambio.rows.length === 0) {
    const { rows } = await db.query<{ estado: string }>(
      'SELECT estado FROM pedidos WHERE id = $1 AND cooperativa_id = $2',
      [pedidoId, cooperativaId],
    );
    return rows[0] ? { error: 'transicion', actual: rows[0].estado } : { error: 'no-encontrado' };
  }

  const { rows } = await db.query<PedidoCooperativa>(
    `${CONSULTA_PEDIDOS}
      WHERE pedido.id = $1 AND pedido.cooperativa_id = $2
      GROUP BY pedido.id, usuario.email`,
    [pedidoId, cooperativaId],
  );
  return rows[0];
}

export type VentaProducto = { productoId: number; nombre: string; unidades: number; importe: number };

export type VentasMes = { mes: string; ventas: VentaProducto[]; total: number; mensaje: string | null };

export const ZONA_HORARIA = 'America/Argentina/Buenos_Aires';

export function esMes(valor: unknown): valor is string {
  return typeof valor === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(valor);
}

/** Agrupa los pedidos entregados por producto en el mes de entrega, en hora de Argentina. */
export async function ventasDelMes(db: BaseConsultas, cooperativaId: number, mes: string): Promise<VentasMes> {
  const { rows } = await db.query<VentaProducto>(
    `SELECT item.producto_id AS "productoId",
            producto.nombre,
            sum(item.cantidad)::integer AS unidades,
            sum(item.cantidad * item.precio_unitario)::double precision AS importe
       FROM pedidos AS pedido
       JOIN items_pedido AS item ON item.pedido_id = pedido.id
       JOIN productos AS producto ON producto.id = item.producto_id
      WHERE pedido.cooperativa_id = $1
        AND pedido.estado = 'entregado'
        AND pedido.entregado_en >= (($2 || '-01')::timestamp AT TIME ZONE $3)
        AND pedido.entregado_en < ((($2 || '-01')::timestamp + interval '1 month') AT TIME ZONE $3)
      GROUP BY item.producto_id, producto.nombre
      ORDER BY producto.nombre, item.producto_id`,
    [cooperativaId, mes, ZONA_HORARIA],
  );
  const total = Math.round(rows.reduce((suma, venta) => suma + venta.importe * 100, 0)) / 100;
  return { mes, ventas: rows, total, mensaje: rows.length === 0 ? 'No hubo ventas en este mes.' : null };
}
