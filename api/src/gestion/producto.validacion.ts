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

const ERROR_NOMBRE = 'El nombre es obligatorio';
const ERROR_PRECIO = 'El precio debe ser un número entre 0 y 9999999999.99 con hasta 2 decimales';
const ERROR_STOCK = 'El stock debe ser un número entero entre 0 y 2147483647';
const ERROR_CATEGORIA = 'La categoría es obligatoria';

function aDatos(cuerpo: unknown): Record<string, unknown> | null {
  if (typeof cuerpo !== 'object' || cuerpo === null || Array.isArray(cuerpo)) return null;
  return { ...cuerpo };
}

/**
 * Valida el body del alta con los tipos y límites de la tabla productos.
 * Toma solo nombre, precio, stock y categoría; cualquier otro campo se ignora.
 */
export function leerProductoNuevo(cuerpo: unknown): { producto: ProductoNuevo } | { error: string } {
  const datos = aDatos(cuerpo);
  if (!datos) return { error: 'Los datos del producto son inválidos' };

  const nombre = textoObligatorio(datos.nombre);
  if (nombre === null) return { error: ERROR_NOMBRE };
  if (!esPrecio(datos.precio)) return { error: ERROR_PRECIO };
  if (!esStock(datos.stock)) return { error: ERROR_STOCK };
  const categoria = textoObligatorio(datos.categoria);
  if (categoria === null) return { error: ERROR_CATEGORIA };

  return { producto: { nombre, precio: datos.precio, stock: datos.stock, categoria } };
}

/**
 * Valida los campos enviados en una modificación con las mismas reglas del alta.
 * Exige al menos uno de nombre, precio, stock o categoría; el resto se ignora.
 */
export function leerCambiosProducto(cuerpo: unknown): { cambios: Partial<ProductoNuevo> } | { error: string } {
  const datos = aDatos(cuerpo);
  if (!datos) return { error: 'Los datos del producto son inválidos' };

  const cambios: Partial<ProductoNuevo> = {};
  if (datos.nombre !== undefined) {
    const nombre = textoObligatorio(datos.nombre);
    if (nombre === null) return { error: ERROR_NOMBRE };
    cambios.nombre = nombre;
  }
  if (datos.precio !== undefined) {
    if (!esPrecio(datos.precio)) return { error: ERROR_PRECIO };
    cambios.precio = datos.precio;
  }
  if (datos.stock !== undefined) {
    if (!esStock(datos.stock)) return { error: ERROR_STOCK };
    cambios.stock = datos.stock;
  }
  if (datos.categoria !== undefined) {
    const categoria = textoObligatorio(datos.categoria);
    if (categoria === null) return { error: ERROR_CATEGORIA };
    cambios.categoria = categoria;
  }
  if (Object.keys(cambios).length === 0) {
    return { error: 'Enviá al menos un campo para modificar: nombre, precio, stock o categoría' };
  }
  return { cambios };
}

const ERROR_UNIDADES = 'Las unidades deben ser un número entero mayor a 0';

export function leerUnidades(cuerpo: unknown): { unidades: number } | { error: string } {
  const unidades = aDatos(cuerpo)?.unidades;
  if (!esStock(unidades) || unidades === 0) return { error: ERROR_UNIDADES };
  return { unidades };
}
