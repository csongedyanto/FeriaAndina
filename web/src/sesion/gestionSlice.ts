import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { esProducto } from '../catalogo/catalogoSlice';
import type { Producto } from '../types';
import { CLAVE_TOKEN, sesionVencida } from './sesionSlice';

export const cargarMisProductos = createAsyncThunk<
  Producto[],
  { token: string; pagina: number },
  { rejectValue: 'sesionVencida' }
>('gestion/cargarMisProductos', async ({ token, pagina }, { signal, dispatch, rejectWithValue }) => {
  const consulta = pagina > 1 ? `?${new URLSearchParams({ pagina: String(pagina) })}` : '';
  const respuesta = await fetch(`/api/gestion/productos${consulta}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });

  if (respuesta.status === 401) {
    sessionStorage.removeItem(CLAVE_TOKEN);
    dispatch(sesionVencida());
    return rejectWithValue('sesionVencida');
  }
  if (!respuesta.ok) {
    throw new Error('No pudimos cargar los productos de tu cooperativa.');
  }

  const datos: unknown = await respuesta.json();
  if (!Array.isArray(datos) || !datos.every(esProducto)) {
    throw new Error('La respuesta de productos tiene un formato inválido.');
  }
  return datos;
});

type EstadoGestion = {
  productos: Producto[];
  estado: 'inicial' | 'cargando' | 'listo' | 'error';
  solicitudActual?: string;
};

const estadoInicial: EstadoGestion = { productos: [], estado: 'inicial' };

const gestionSlice = createSlice({
  name: 'gestion',
  initialState: estadoInicial,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(cargarMisProductos.pending, (state, action) => {
        state.estado = 'cargando';
        state.productos = [];
        state.solicitudActual = action.meta.requestId;
      })
      .addCase(cargarMisProductos.fulfilled, (state, action) => {
        if (state.solicitudActual !== action.meta.requestId) return;
        state.estado = 'listo';
        state.productos = action.payload;
        state.solicitudActual = undefined;
      })
      .addCase(cargarMisProductos.rejected, (state, action) => {
        if (state.solicitudActual !== action.meta.requestId) return;
        state.estado = action.meta.aborted || action.payload === 'sesionVencida' ? 'inicial' : 'error';
        state.productos = [];
        state.solicitudActual = undefined;
      });
  },
});

export default gestionSlice.reducer;
