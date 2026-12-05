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
  total: number;
  items: ItemPedidoCooperativa[];
};

export const PEDIDOS_POR_PAGINA = 20;

const CONSULTA_PEDIDOS = `
  SELECT pedido.id,
         pedido.estado,
         usuario.email AS comprador,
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
