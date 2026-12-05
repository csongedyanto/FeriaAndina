import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../hooks';
import { TarjetaProducto } from '../catalogo/TarjetaProducto';
import estilos from '../catalogo/Catalogo.module.css';
import { AgregarStock } from './AgregarStock';
import { AltaProducto } from './AltaProducto';
import { FormularioProducto } from './FormularioProducto';
import { cargarMisProductos, edicionCancelada, modificarProducto } from './gestionSlice';

export function Gestion({ token }: { token: string }) {
  const dispatch = useAppDispatch();
  const { productos, estado, edicion } = useAppSelector((state) => state.gestion);
  const [pagina, setPagina] = useState(1);
  const [recarga, setRecarga] = useState(0);
  const [editando, setEditando] = useState<number | null>(null);
  const [sumando, setSumando] = useState<number | null>(null);
  const [stockAgregado, setStockAgregado] = useState<string | null>(null);

  function editar(id: number | null) {
    dispatch(edicionCancelada());
    setStockAgregado(null);
    setSumando(null);
    setEditando(id);
  }

  function sumarStock(id: number | null) {
    dispatch(edicionCancelada());
    setStockAgregado(null);
    setEditando(null);
    setSumando(id);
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
