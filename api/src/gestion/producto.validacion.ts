import { ID_MAXIMO } from '../productos/productos.routes.js';
import type { ProductoNuevo } from '../productos/productos.servicio.js';

export const PRECIO_MAXIMO = 9_999_999_999.99;

function textoObligatorio(valor: unknown): string | null {
  if (typeof valor !== 'string') return null;
  const texto = valor.trim();
  return texto === '' ? null : texto;
}

function esPrecio(valor: unknown): valor is number {
  if (typeof valor !== 'number' || !Number.isFinite(valor) || valor < 0 || valor > PRECIO_MAXIMO) {
    return false;
  }
  // String() da el decimal más corto que representa al número, sin errores de redondeo.
  return /^\d+(\.\d{1,2})?$/.test(String(valor));
}

function esStock(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= 0 && valor <= ID_MAXIMO;
}

/**
 * Valida el body del alta con los tipos y límites de la tabla productos.
 * Toma solo nombre, precio, stock y categoría; cualquier otro campo se ignora.
 */
export function leerProductoNuevo(cuerpo: unknown): { producto: ProductoNuevo } | { error: string } {
  if (typeof cuerpo !== 'object' || cuerpo === null || Array.isArray(cuerpo)) {
    return { error: 'Los datos del producto son inválidos' };
  }
  const datos: Record<string, unknown> = { ...cuerpo };

  const nombre = textoObligatorio(datos.nombre);
  if (nombre === null) return { error: 'El nombre es obligatorio' };
  if (!esPrecio(datos.precio)) {
    return { error: 'El precio debe ser un número entre 0 y 9999999999.99 con hasta 2 decimales' };
  }
  if (!esStock(datos.stock)) {
    return { error: 'El stock debe ser un número entero entre 0 y 2147483647' };
  }
  const categoria = textoObligatorio(datos.categoria);
  if (categoria === null) return { error: 'La categoría es obligatoria' };

  return { producto: { nombre, precio: datos.precio, stock: datos.stock, categoria } };
}
