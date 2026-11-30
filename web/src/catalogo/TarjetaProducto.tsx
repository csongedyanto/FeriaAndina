import type { Producto } from '../types';
import estilos from './Catalogo.module.css';

const formatoPrecio = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
});

/**
 * Muestra el nombre, el precio en pesos argentinos y las unidades disponibles.
 * Cuando el stock es cero, muestra «Sin stock» y oculta el precio.
 *
 * @example
 * <TarjetaProducto producto={producto} />
 */
export function TarjetaProducto({ producto }: { producto: Producto }) {
  return (
    <article className={estilos.tarjeta}>
      <h2 className={estilos.nombre}>{producto.nombre}</h2>
      {producto.stock === 0 ? (
        <p className={estilos.stock}>Sin stock</p>
      ) : (
        <>
          <p className={estilos.precio}>{formatoPrecio.format(producto.precio)}</p>
          <p className={estilos.stock}>Stock: {producto.stock}</p>
        </>
      )}
    </article>
  );
}
