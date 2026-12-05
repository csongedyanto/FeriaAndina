import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { cambioDeCuenta } from '../sesion/sesionSlice';
import type { Producto } from '../types';

export function esProducto(valor: unknown): valor is Producto {
  return typeof valor === 'object' && valor !== null
    && 'id' in valor && typeof valor.id === 'number'
    && 'nombre' in valor && typeof valor.nombre === 'string'
    && 'precio' in valor && typeof valor.precio === 'number' && Number.isFinite(valor.precio)
    && 'stock' in valor && typeof valor.stock === 'number'
    && 'categoria' in valor && typeof valor.categoria === 'string';
}

export const cargarProductos = createAsyncThunk(
  'catalogo/cargarProductos',
  async (
    consulta: number | { cooperativaId: number; pagina: number },
    { signal },
  ): Promise<Producto[]> => {
    const { cooperativaId, pagina } = typeof consulta === 'number'
      ? { cooperativaId: consulta, pagina: 1 }
      : consulta;
    const parametros = new URLSearchParams({ cooperativaId: String(cooperativaId) });
    if (pagina > 1) parametros.set('pagina', String(pagina));
    const respuesta = await fetch(`/api/productos?${parametros}`, { signal });

    if (!respuesta.ok) {
      throw new Error('No pudimos cargar el catálogo.');
    }

    const datos: unknown = await respuesta.json();
    if (!Array.isArray(datos) || !datos.every(esProducto)) {
      throw new Error('La respuesta de productos tiene un formato inválido.');
    }
    return datos;
  },
);

type EstadoCatalogo = {
  productos: Producto[];
  estado: 'inicial' | 'cargando' | 'listo' | 'error';
  solicitudActual?: string;
};

const estadoInicial: EstadoCatalogo = {
  productos: [],
  estado: 'inicial',
};

const catalogoSlice = createSlice({
  name: 'catalogo',
  initialState: estadoInicial,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(cargarProductos.pending, (state, action) => {
        state.estado = 'cargando';
        state.productos = [];
        state.solicitudActual = action.meta.requestId;
      })
      .addCase(cargarProductos.fulfilled, (state, action) => {
        if (state.solicitudActual !== action.meta.requestId) return;
        state.estado = 'listo';
        state.productos = action.payload;
        state.solicitudActual = undefined;
      })
      .addCase(cargarProductos.rejected, (state, action) => {
        if (state.solicitudActual !== action.meta.requestId) return;
        state.estado = action.meta.aborted ? 'inicial' : 'error';
        state.solicitudActual = undefined;
      })
      .addMatcher(cambioDeCuenta, () => estadoInicial);
  },
});

export default catalogoSlice.reducer;
