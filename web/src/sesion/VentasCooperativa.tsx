import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../hooks';
import { moneda } from './PedidosCooperativa';
import { cargarVentas } from './ventasSlice';

export function mesActualEnArgentina(fecha = new Date()): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    timeZone: 'America/Argentina/Buenos_Aires',
  }).formatToParts(fecha);
  const parte = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? '';
  return `${parte('year')}-${parte('month')}`;
}

export function VentasCooperativa({ token }: { token: string }) {
  const dispatch = useAppDispatch();
  const { resumen, estado } = useAppSelector((state) => state.ventas);
  const [mes, setMes] = useState(mesActualEnArgentina);

  useEffect(() => {
    if (!mes) return;
    const solicitud = dispatch(cargarVentas({ token, mes }));
    return () => solicitud.abort();
  }, [dispatch, token, mes]);

  return (
    <section aria-labelledby="titulo-ventas">
      <h2 id="titulo-ventas">Ventas</h2>
      <label>
        Mes de entrega
        <input type="month" value={mes} onChange={(evento) => setMes(evento.target.value)} />
      </label>
      {estado === 'cargando' && <p>Cargando ventas…</p>}
      {estado === 'error' && <p role="alert">No pudimos cargar las ventas.</p>}
      {estado === 'listo' && resumen && (
        resumen.ventas.length === 0
          ? <p>{resumen.mensaje ?? 'No hubo ventas en este mes.'}</p>
          : (
            <table>
              <caption>Pedidos entregados en {resumen.mes}</caption>
              <thead>
                <tr><th scope="col">Producto</th><th scope="col">Unidades</th><th scope="col">Importe</th></tr>
              </thead>
              <tbody>
                {resumen.ventas.map((venta) => (
                  <tr key={venta.productoId}>
                    <th scope="row">{venta.nombre}</th>
                    <td>{venta.unidades}</td>
                    <td>{moneda.format(venta.importe)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr><th scope="row">Total</th><td /><td>{moneda.format(resumen.total)}</td></tr>
              </tfoot>
            </table>
          )
      )}
    </section>
  );
}
