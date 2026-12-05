import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../hooks';
import { TarjetaProducto } from '../catalogo/TarjetaProducto';
import estilos from '../catalogo/Catalogo.module.css';
import { AltaProducto } from './AltaProducto';
import { cargarMisProductos } from './gestionSlice';

export function Gestion({ token }: { token: string }) {
  const dispatch = useAppDispatch();
  const { productos, estado } = useAppSelector((state) => state.gestion);
  const [pagina, setPagina] = useState(1);
  const [recarga, setRecarga] = useState(0);

  useEffect(() => {
    const solicitud = dispatch(cargarMisProductos({ token, pagina }));
    return () => solicitud.abort();
  }, [dispatch, token, pagina, recarga]);

  return (
    <section aria-label="Productos de tu cooperativa">
      <AltaProducto token={token} alPublicar={() => setRecarga((actual) => actual + 1)} />
      <h2>Productos publicados</h2>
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
                <TarjetaProducto producto={producto} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
