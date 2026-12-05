import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { cambioDeCuenta } from './sesionSlice';
import type { VentasMes } from '../types';
import { pedirConSesion } from './pedidosSlice';

function esVentas(valor: unknown): valor is VentasMes {
  return typeof valor === 'object' && valor !== null && 'mes' in valor && 'ventas' in valor
    && Array.isArray(valor.ventas) && 'total' in valor && typeof valor.total === 'number';
}

export const cargarVentas = createAsyncThunk<VentasMes, { token: string; mes: string }, { rejectValue: string }>(
  'ventas/cargar',
  async ({ token, mes }, { dispatch, rejectWithValue, signal }) => {
    const respuesta = await pedirConSesion(`/api/gestion/ventas?mes=${encodeURIComponent(mes)}`, token, dispatch, { signal });
    if (respuesta === 'sin-sesion') return rejectWithValue('Tu sesión venció.');
    if (respuesta === 'sin-conexion' || !respuesta.ok) return rejectWithValue('No pudimos cargar las ventas.');
    const datos: unknown = await respuesta.json().catch(() => undefined);
    if (!esVentas(datos)) return rejectWithValue('No pudimos cargar las ventas.');
    return datos;
  },
);

type EstadoVentas = { resumen: VentasMes | null; estado: 'inicial' | 'cargando' | 'listo' | 'error' };

const estadoInicial: EstadoVentas = { resumen: null, estado: 'inicial' };

const ventasSlice = createSlice({
  name: 'ventas',
  initialState: estadoInicial,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(cargarVentas.pending, (state) => {
        state.estado = 'cargando';
      })
      .addCase(cargarVentas.fulfilled, (state, action) => {
        state.resumen = action.payload;
        state.estado = 'listo';
      })
      .addCase(cargarVentas.rejected, (state, action) => {
        if (action.meta.aborted) return;
        state.estado = 'error';
      })
      .addMatcher(cambioDeCuenta, () => estadoInicial);
  },
});

export default ventasSlice.reducer;
