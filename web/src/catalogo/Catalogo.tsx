import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../hooks';
import { cargarProductos } from './catalogoSlice';
import { TarjetaProducto } from './TarjetaProducto';
import estilos from './Catalogo.module.css';

export function Catalogo({ cooperativaId }: { cooperativaId: number }) {
  const dispatch = useAppDispatch();
  const { productos, estado } = useAppSelector((state) => state.catalogo);

  useEffect(() => {
    const solicitud = dispatch(cargarProductos(cooperativaId));
    return () => solicitud.abort();
  }, [dispatch, cooperativaId]);

  if (estado === 'inicial' || estado === 'cargando') {
    return <p role="status">Cargando productos…</p>;
  }

  if (estado === 'error') {
    return <p role="alert">No pudimos cargar el catálogo.</p>;
  }

  if (productos.length === 0) {
    return <p role="status">Esta cooperativa todavía no tiene productos.</p>;
  }

  return (
    <ul className={estilos.grilla} aria-label="Productos">
      {productos.map((producto) => (
        <li key={producto.id}>
          <TarjetaProducto producto={producto} />
        </li>
      ))}
    </ul>
  );
}
