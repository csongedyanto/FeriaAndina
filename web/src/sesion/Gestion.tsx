import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../hooks';
import { cargarProductos } from '../catalogo/catalogoSlice';
import { TarjetaProducto } from '../catalogo/TarjetaProducto';
import estilos from '../catalogo/Catalogo.module.css';

export function Gestion({ cooperativaId }: { cooperativaId: number }) {
  const dispatch = useAppDispatch();
  const { productos, estado } = useAppSelector((state) => state.catalogo);
  const [pagina, setPagina] = useState(1);

  useEffect(() => {
    const solicitud = dispatch(cargarProductos({ cooperativaId, pagina }));
    return () => solicitud.abort();
  }, [dispatch, cooperativaId, pagina]);

  return (
    <section aria-label="Productos de tu cooperativa">
      <p>Vista de solo lectura de los productos de tu cooperativa.</p>
      {(estado === 'inicial' || estado === 'cargando') && <p role="status">Cargando productos…</p>}
      {estado === 'error' && <p role="alert">No pudimos cargar el catálogo.</p>}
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
                <TarjetaProducto producto={producto} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
