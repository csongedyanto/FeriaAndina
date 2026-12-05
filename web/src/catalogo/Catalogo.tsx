import { useEffect, useRef, useState } from 'react';
import type { Producto } from '../types';
import { useAppDispatch, useAppSelector } from '../hooks';
import { CLAVE_TOKEN, sesionVencida } from '../sesion/sesionSlice';
import { cargarProductos } from './catalogoSlice';
import { TarjetaProducto } from './TarjetaProducto';
import estilos from './Catalogo.module.css';

const moneda = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' });

type Propiedades = { cooperativaId: number; token: string };

export function Catalogo({ cooperativaId, token }: Propiedades) {
  return <CatalogoCooperativa key={cooperativaId} cooperativaId={cooperativaId} token={token} />;
}

function CatalogoCooperativa({ cooperativaId, token }: Propiedades) {
  const dispatch = useAppDispatch();
  const { productos, estado } = useAppSelector((state) => state.catalogo);
  const [carrito, setCarrito] = useState<Record<number, { producto: Producto; cantidad: number }>>({});
  const [pagina, setPagina] = useState(1);
  const [vista, setVista] = useState<'catalogo' | 'pedido'>('catalogo');
  const [enviando, setEnviando] = useState(false);
  const [revision, setRevision] = useState(0);
  const [aviso, setAviso] = useState<{ texto: string; error: boolean }>();
  const envioEnCurso = useRef(false);

  useEffect(() => {
    const solicitud = dispatch(cargarProductos({ cooperativaId, pagina }));
    return () => solicitud.abort();
  }, [dispatch, cooperativaId, pagina, revision]);

  const productosVisibles = new Map(productos.map((producto) => [producto.id, producto]));
  const seleccion = Object.values(carrito)
    .filter(({ cantidad }) => cantidad > 0)
    .map(({ producto, cantidad }) => ({
      producto: productosVisibles.get(producto.id) ?? producto,
      cantidad,
    }));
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
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          cooperativaId,
          items: seleccion.map(({ producto, cantidad }) => ({ productoId: producto.id, cantidad })),
        }),
      });

      if (respuesta.status === 401) {
        sessionStorage.removeItem(CLAVE_TOKEN);
        dispatch(sesionVencida());
        return;
      }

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
      <nav className={estilos.navegacion} aria-label="Navegación de Feria Andina">
        <button type="button" aria-pressed={vista === 'catalogo'} onClick={() => setVista('catalogo')}>
          Catálogo
        </button>
        <button type="button" aria-pressed={vista === 'pedido'} onClick={() => setVista('pedido')}>
          Tu pedido ({seleccion.reduce((suma, item) => suma + item.cantidad, 0)})
        </button>
      </nav>
      {aviso && <p role={aviso.error ? 'alert' : 'status'}>{aviso.texto}</p>}
      {(estado === 'inicial' || estado === 'cargando') && <p role="status">Cargando productos…</p>}
      {estado === 'error' && <p role="alert">No pudimos cargar el catálogo.</p>}
      {estado === 'listo' && (
        <div className={estilos.distribucion}>
          <section id="productos" aria-label="Catálogo" hidden={vista !== 'catalogo'}>
            <div className={estilos.paginacion}>
              <button type="button" disabled={enviando || pagina === 1} onClick={() => setPagina((actual) => actual - 1)}>Anterior</button>
              <span>Página {pagina}</span>
              <button type="button" disabled={enviando || productos.length < 20} onClick={() => setPagina((actual) => actual + 1)}>Siguiente</button>
            </div>
            {productos.length === 0 && (
              <p role="status">{pagina === 1
                ? 'Esta cooperativa todavía no tiene productos.'
                : 'No hay productos en esta página.'}</p>
            )}
            <ul className={estilos.grilla} aria-label="Productos">
            {productos.map((producto) => (
              <li key={producto.id} className={estilos.ficha}>
                <TarjetaProducto producto={producto} />
                <button
                  type="button"
                  disabled={enviando || (carrito[producto.id]?.cantidad ?? 0) >= producto.stock}
                  onClick={() => setCarrito((actual) => ({
                    ...actual,
                    [producto.id]: {
                      producto,
                      cantidad: Math.min((actual[producto.id]?.cantidad ?? 0) + 1, producto.stock),
                    },
                  }))}
                >
                  Agregar al pedido
                </button>
              </li>
            ))}
            </ul>
          </section>
          <section id="pedido" className={estilos.tarjeta} aria-labelledby="titulo-pedido" hidden={vista !== 'pedido'}>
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
                        [producto.id]: {
                          producto,
                          cantidad: Math.max(0, (actual[producto.id]?.cantidad ?? 0) - 1),
                        },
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
      )}
    </>
  );
}
