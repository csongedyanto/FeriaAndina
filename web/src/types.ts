export type Producto = {
  id: number;
  nombre: string;
  precio: number;
  stock: number;
  categoria: string;
};

export type Usuario =
  | { id: number; email: string; rol: 'cooperativa'; cooperativaId: number }
  | { id: number; email: string; rol: 'comprador'; cooperativaId: null };

export type EstadoPedido = 'recibido' | 'preparado' | 'entregado';

export type ItemPedidoCooperativa = {
  productoId: number;
  nombre: string;
  cantidad: number;
  precioUnitario: number;
};

export type PedidoCooperativa = {
  id: number;
  estado: EstadoPedido;
  comprador: string | null;
  entregadoEn: string | null;
  total: number;
  items: ItemPedidoCooperativa[];
};

export type VentaProducto = { productoId: number; nombre: string; unidades: number; importe: number };

export type VentasMes = { mes: string; ventas: VentaProducto[]; total: number; mensaje: string | null };
