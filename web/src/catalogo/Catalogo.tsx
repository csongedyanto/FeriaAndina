import { useEffect, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../hooks';
import { cargarProductos } from './catalogoSlice';
import { TarjetaProducto } from './TarjetaProducto';
import estilos from './Catalogo.module.css';

const moneda = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' });

export function Catalogo({ cooperativaId }: { cooperativaId: number }) {
  return <CatalogoCooperativa key={cooperativaId} cooperativaId={cooperativaId} />;
}

function CatalogoCooperativa({ cooperativaId }: { cooperativaId: number }) {
  const dispatch = useAppDispatch();
  const { productos, estado } = useAppSelector((state) => state.catalogo);
  const [carrito, setCarrito] = useState<Record<number, number>>({});
  const [enviando, setEnviando] = useState(false);
  const [revision, setRevision] = useState(0);
  const [aviso, setAviso] = useState<{ texto: string; error: boolean }>();
  const envioEnCurso = useRef(false);

  useEffect(() => {
    const solicitud = dispatch(cargarProductos(cooperativaId));
    return () => solicitud.abort();
  }, [dispatch, cooperativaId, revision]);

  const seleccion = productos.flatMap((producto) => {
    const cantidad = carrito[producto.id] ?? 0;
    return cantidad > 0 ? [{ producto, cantidad }] : [];
  });
  const total = seleccion.reduce((suma, { producto, cantidad }) => suma + producto.precio * cantidad, 0);
  const disponible = seleccion.every(({ producto, cantidad }) => cantidad <= producto.stock);

  async function confirmarPedido() {
    if (envioEnCurso.current || seleccion.length === 0 || !disponible) return;
    envioEnCurso.current = true;
    setEnviando(true);
    setAviso(undefined);

    try {
      const respuesta = await fetch('/api/pedidos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cooperativaId,
          items: seleccion.map(({ producto, cantidad }) => ({ productoId: producto.id, cantidad })),
        }),
      });

      const datos: unknown = await respuesta.json();
      if (!respuesta.ok) {
        const texto = typeof datos === 'object' && datos !== null && 'error' in datos
          && typeof datos.error === 'string' ? datos.error : 'No se pudo confirmar el pedido.';
        setAviso({ texto, error: true });
        if (respuesta.status === 409) setRevision((actual) => actual + 1);
        return;
      }

      const id = typeof datos === 'object' && datos !== null && 'id' in datos
        && typeof datos.id === 'number' ? datos.id : undefined;
      setCarrito({});
      setAviso({ texto: id === undefined ? 'Pedido confirmado.' : `Pedido #${id} confirmado.`, error: false });
      setRevision((actual) => actual + 1);
    } catch {
      setAviso({ texto: 'No se pudo verificar el pedido. Revisá el stock antes de intentarlo de nuevo.', error: true });
      setRevision((actual) => actual + 1);
    } finally {
      envioEnCurso.current = false;
      setEnviando(false);
    }
  }

  return (
    <>
      {aviso && <p role={aviso.error ? 'alert' : 'status'}>{aviso.texto}</p>}
      {(estado === 'inicial' || estado === 'cargando') && <p role="status">Cargando productos…</p>}
      {estado === 'error' && <p role="alert">No pudimos cargar el catálogo.</p>}
      {estado === 'listo' && (productos.length === 0 ? (
        <p role="status">Esta cooperativa todavía no tiene productos.</p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 24rem), 1fr))', gap: '1.25rem', alignItems: 'start' }}>
          <ul className={estilos.grilla} aria-label="Productos">
            {productos.map((producto) => (
              <li key={producto.id} style={{ display: 'grid', gap: '0.5rem' }}>
                <TarjetaProducto producto={producto} />
                <button
                  type="button"
                  disabled={enviando || (carrito[producto.id] ?? 0) >= producto.stock}
                  onClick={() => setCarrito((actual) => ({
                    ...actual,
                    [producto.id]: Math.min((actual[producto.id] ?? 0) + 1, producto.stock),
                  }))}
                >
                  Agregar al pedido
                </button>
              </li>
            ))}
          </ul>
          <section className={estilos.tarjeta} aria-labelledby="titulo-pedido">
            <h2 id="titulo-pedido" className={estilos.nombre}>Tu pedido</h2>
            {seleccion.length === 0 ? <p>Todavía no agregaste productos.</p> : (
              <ul>
                {seleccion.map(({ producto, cantidad }) => (
                  <li key={producto.id}>
                    {producto.nombre} × {cantidad}{' '}
                    <button
                      type="button"
                      disabled={enviando}
                      aria-label={`Quitar una unidad de ${producto.nombre}`}
                      onClick={() => setCarrito((actual) => ({
                        ...actual,
                        [producto.id]: Math.max(0, (actual[producto.id] ?? 0) - 1),
                      }))}
                    >
                      Quitar
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p><strong>Total: {moneda.format(total)}</strong></p>
            {!disponible && <p role="alert">Quitá unidades para ajustar el pedido al stock actual.</p>}
            <button type="button" disabled={enviando || seleccion.length === 0 || !disponible} onClick={confirmarPedido}>
              {enviando ? 'Confirmando…' : 'Confirmar pedido'}
            </button>
          </section>
        </div>
      ))}
    </>
  );
}
