import { useEffect, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../hooks';
import estilos from '../catalogo/Catalogo.module.css';
import type { EstadoPedido } from '../types';
import { avanzarPedido, cargarPedidos } from './pedidosSlice';

export const moneda = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' });

export const NOMBRE_ESTADO: Record<EstadoPedido, string> = {
  recibido: 'Recibido',
  preparado: 'Preparado',
  entregado: 'Entregado',
};

const SIGUIENTE: Partial<Record<EstadoPedido, 'preparado' | 'entregado'>> = {
  recibido: 'preparado',
  preparado: 'entregado',
};

const fechaArgentina = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'short',
  timeStyle: 'short',
  hourCycle: 'h23',
  timeZone: 'America/Argentina/Buenos_Aires',
});

export function PedidosCooperativa({ token }: { token: string }) {
  const dispatch = useAppDispatch();
  const { pedidos, estado, cambio } = useAppSelector((state) => state.pedidos);
  const [pagina, setPagina] = useState(1);
  const [recarga, setRecarga] = useState(0);
  const cambiando = useRef(false);

  async function avanzar(id: number, destino: 'preparado' | 'entregado') {
    if (cambiando.current) return;
    cambiando.current = true;
    try {
      const resultado = await dispatch(avanzarPedido({ token, id, estado: destino }));
      if (avanzarPedido.rejected.match(resultado)) setRecarga((actual) => actual + 1);
    } finally {
      cambiando.current = false;
    }
  }

  useEffect(() => {
    const solicitud = dispatch(cargarPedidos({ token, pagina }));
    return () => solicitud.abort();
  }, [dispatch, token, pagina, recarga]);

  return (
    <section aria-label="Pedidos de tu cooperativa">
      <h2>Pedidos</h2>
      {cambio.estado === 'error' && <p role="alert">{cambio.error}</p>}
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
                  {pedido.entregadoEn && <p>Entregado el {fechaArgentina.format(new Date(pedido.entregadoEn))}</p>}
                  {SIGUIENTE[pedido.estado] && (
                    <button
                      type="button"
                      disabled={cambio.estado === 'enviando'}
                      onClick={() => void avanzar(pedido.id, SIGUIENTE[pedido.estado] ?? 'preparado')}
                    >
                      {cambio.estado === 'enviando' && cambio.pedidoId === pedido.id
                        ? 'Guardando…'
                        : `Marcar como ${SIGUIENTE[pedido.estado]}`}
                    </button>
                  )}
                </article>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
