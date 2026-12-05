import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../hooks';
import estilos from '../catalogo/Catalogo.module.css';
import type { EstadoPedido } from '../types';
import { cargarPedidos } from './pedidosSlice';

export const moneda = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' });

export const NOMBRE_ESTADO: Record<EstadoPedido, string> = {
  pendiente: 'Pendiente',
  recibido: 'Recibido',
  preparado: 'Preparado',
  entregado: 'Entregado',
};

export function PedidosCooperativa({ token }: { token: string }) {
  const dispatch = useAppDispatch();
  const { pedidos, estado } = useAppSelector((state) => state.pedidos);
  const [pagina, setPagina] = useState(1);

  useEffect(() => {
    const solicitud = dispatch(cargarPedidos({ token, pagina }));
    return () => solicitud.abort();
  }, [dispatch, token, pagina]);

  return (
    <section aria-label="Pedidos de tu cooperativa">
      <h2>Pedidos</h2>
      {(estado === 'inicial' || estado === 'cargando') && <p role="status">Cargando pedidos…</p>}
      {estado === 'error' && <p role="alert">No pudimos cargar los pedidos.</p>}
      {estado === 'listo' && (
        <>
          <div className={estilos.paginacion}>
            <button type="button" disabled={pagina === 1} onClick={() => setPagina((actual) => actual - 1)}>Anterior</button>
            <span>Página {pagina}</span>
            <button type="button" disabled={pedidos.length < 20} onClick={() => setPagina((actual) => actual + 1)}>Siguiente</button>
          </div>
          {pedidos.length === 0 && <p role="status">{pagina === 1 ? 'Todavía no recibiste pedidos.' : 'No hay pedidos en esta página.'}</p>}
          <ul className={estilos.grilla} aria-label="Pedidos">
            {pedidos.map((pedido) => (
              <li key={pedido.id} className={estilos.tarjeta}>
                <article aria-label={`Pedido #${pedido.id}`}>
                  <h3>Pedido #{pedido.id}</h3>
                  <p>Estado: {NOMBRE_ESTADO[pedido.estado]}</p>
                  <p>Comprador: {pedido.comprador ?? 'sin datos'}</p>
                  <ul>
                    {pedido.items.map((item) => (
                      <li key={item.productoId}>
                        {item.nombre} × {item.cantidad} · {moneda.format(item.precioUnitario)} c/u
                      </li>
                    ))}
                  </ul>
                  <p>Total: {moneda.format(pedido.total)}</p>
                </article>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
