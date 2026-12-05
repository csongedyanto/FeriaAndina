import { useEffect, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../hooks';
import { TarjetaProducto } from '../catalogo/TarjetaProducto';
import type { Producto } from '../types';
import estilos from '../catalogo/Catalogo.module.css';
import { AgregarStock } from './AgregarStock';
import { AltaProducto } from './AltaProducto';
import { FormularioProducto } from './FormularioProducto';
import { PedidosCooperativa } from './PedidosCooperativa';
import { VentasCooperativa } from './VentasCooperativa';
import { avisosLimpios, cargarMisProductos, darDeBajaProducto, modificarProducto } from './gestionSlice';

type Vista = 'productos' | 'pedidos' | 'ventas';

const VISTAS: Array<[Vista, string]> = [['productos', 'Productos'], ['pedidos', 'Pedidos'], ['ventas', 'Ventas']];

export function Gestion({ token }: { token: string }) {
  const [vista, setVista] = useState<Vista>('productos');

  return (
    <>
      <nav className={estilos.navegacion} aria-label="Gestión de la cooperativa">
        {VISTAS.map(([clave, nombre]) => (
          <button key={clave} type="button" aria-pressed={vista === clave} onClick={() => setVista(clave)}>
            {nombre}
          </button>
        ))}
      </nav>
      {vista === 'productos' && <ProductosGestion token={token} />}
      {vista === 'pedidos' && <PedidosCooperativa token={token} />}
      {vista === 'ventas' && <VentasCooperativa token={token} />}
    </>
  );
}

function ProductosGestion({ token }: { token: string }) {
  const dispatch = useAppDispatch();
  const { productos, estado, edicion, baja } = useAppSelector((state) => state.gestion);
  const [pagina, setPagina] = useState(1);
  const [recarga, setRecarga] = useState(0);
  const [editando, setEditando] = useState<number | null>(null);
  const [sumando, setSumando] = useState<number | null>(null);
  const [stockAgregado, setStockAgregado] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState<number | null>(null);
  const bajando = useRef(false);

  function editar(id: number | null) {
    dispatch(avisosLimpios());
    setConfirmando(null);
    setStockAgregado(null);
    setSumando(null);
    setEditando(id);
  }

  function sumarStock(id: number | null) {
    dispatch(avisosLimpios());
    setStockAgregado(null);
    setConfirmando(null);
    setEditando(null);
    setSumando(id);
  }

  function preguntarBaja(id: number | null) {
    dispatch(avisosLimpios());
    setStockAgregado(null);
    setSumando(null);
    setEditando(null);
    setConfirmando(id);
  }

  async function confirmarBaja(producto: Producto) {
    if (bajando.current) return;
    bajando.current = true;
    try {
      const resultado = await dispatch(darDeBajaProducto({ token, producto }));
      setConfirmando(null);
      if (darDeBajaProducto.fulfilled.match(resultado) || resultado.payload === 'El producto ya no está disponible.') {
        setRecarga((actual) => actual + 1);
      }
    } finally {
      bajando.current = false;
    }
  }

  useEffect(() => {
    const solicitud = dispatch(cargarMisProductos({ token, pagina }));
    return () => solicitud.abort();
  }, [dispatch, token, pagina, recarga]);

  return (
    <section aria-label="Productos de tu cooperativa">
      <AltaProducto token={token} alPublicar={() => setRecarga((actual) => actual + 1)} />
      <h2>Productos publicados</h2>
      {edicion.estado === 'guardado' && edicion.guardado && (
        <p role="status">Se guardaron los cambios de «{edicion.guardado.nombre}».</p>
      )}
      {stockAgregado && <p role="status">{stockAgregado}</p>}
      {baja.estado === 'listo' && baja.producto && (
        <p role="status">Se dio de baja «{baja.producto.nombre}».</p>
      )}
      {baja.estado === 'error' && <p role="alert">{baja.error}</p>}
      {(estado === 'inicial' || estado === 'cargando') && <p role="status">Cargando productos…</p>}
      {estado === 'error' && <p role="alert">No pudimos cargar los productos de tu cooperativa.</p>}
      {estado === 'listo' && (
        <>
          <div className={estilos.paginacion}>
            <button type="button" disabled={pagina === 1} onClick={() => setPagina((actual) => actual - 1)}>Anterior</button>
            <span>Página {pagina}</span>
            <button type="button" disabled={productos.length < 20} onClick={() => setPagina((actual) => actual + 1)}>Siguiente</button>
          </div>
          {productos.length === 0 && <p role="status">Tu cooperativa todavía no tiene productos.</p>}
          <ul className={estilos.grilla} aria-label="Productos">
            {productos.map((producto) => (
              <li key={producto.id} className={estilos.ficha}>
                {editando === producto.id ? (
                  <FormularioProducto
                    titulo={`Editar ${producto.nombre}`}
                    etiqueta="Guardar cambios"
                    etiquetaEnviando="Guardando…"
                    inicial={{
                      nombre: producto.nombre,
                      precio: String(producto.precio),
                      stock: String(producto.stock),
                      categoria: producto.categoria,
                    }}
                    ocupado={edicion.estado === 'enviando'}
                    error={edicion.estado === 'error' ? edicion.error : undefined}
                    alEnviar={async (datos) => {
                      const resultado = await dispatch(modificarProducto({ token, id: producto.id, producto: datos }));
                      if (!modificarProducto.fulfilled.match(resultado)) return false;
                      setEditando(null);
                      setRecarga((actual) => actual + 1);
                      return true;
                    }}
                    alCancelar={() => editar(null)}
                  />
                ) : (
                  <>
                    <TarjetaProducto producto={producto} />
                    <button type="button" aria-label={`Editar ${producto.nombre}`} onClick={() => editar(producto.id)}>
                      Editar
                    </button>
                    {sumando === producto.id ? (
                      <AgregarStock
                        token={token}
                        producto={producto}
                        alGuardar={() => {
                          setSumando(null);
                          setStockAgregado(`Se actualizó el stock de «${producto.nombre}».`);
                          setRecarga((actual) => actual + 1);
                        }}
                        alCancelar={() => sumarStock(null)}
                      />
                    ) : (
                      <button
                        type="button"
                        aria-label={`Agregar stock a ${producto.nombre}`}
                        onClick={() => sumarStock(producto.id)}
                      >
                        Agregar stock
                      </button>
                    )}
                    {confirmando === producto.id ? (
                      <div role="group" aria-label={`Confirmar baja de ${producto.nombre}`}>
                        <p>¿Dar de baja «{producto.nombre}»? Deja de aparecer en el catálogo.</p>
                        <button type="button" disabled={baja.estado === 'enviando'} onClick={() => confirmarBaja(producto)}>
                          {baja.estado === 'enviando' ? 'Dando de baja…' : 'Confirmar baja'}
                        </button>
                        <button type="button" disabled={baja.estado === 'enviando'} onClick={() => preguntarBaja(null)}>
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button type="button" aria-label={`Dar de baja ${producto.nombre}`} onClick={() => preguntarBaja(producto.id)}>
                        Dar de baja
                      </button>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
