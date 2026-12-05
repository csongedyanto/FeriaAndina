import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import type { PedidoCooperativa } from '../types';
import { CLAVE_TOKEN, sesionVencida } from './sesionSlice';

export type Despachar = (accion: ReturnType<typeof sesionVencida>) => unknown;

/** Llama a la API con el token y, si responde 401, borra la sesión local. */
export async function pedirConSesion(
  url: string,
  token: string,
  dispatch: Despachar,
  opciones: RequestInit = {},
): Promise<Response | 'sin-sesion' | 'sin-conexion'> {
  let respuesta: Response;
  try {
    respuesta = await fetch(url, {
      ...opciones,
      headers: { ...opciones.headers, Authorization: `Bearer ${token}` },
    });
  } catch {
    return 'sin-conexion';
  }
  if (respuesta.status === 401) {
    sessionStorage.removeItem(CLAVE_TOKEN);
    dispatch(sesionVencida());
    return 'sin-sesion';
  }
  return respuesta;
}

function esPedido(valor: unknown): valor is PedidoCooperativa {
  return typeof valor === 'object' && valor !== null
    && 'id' in valor && typeof valor.id === 'number'
    && 'estado' in valor && typeof valor.estado === 'string'
    && 'total' in valor && typeof valor.total === 'number'
    && 'items' in valor && Array.isArray(valor.items);
}

export const cargarPedidos = createAsyncThunk<
  PedidoCooperativa[],
  { token: string; pagina: number },
  { rejectValue: string }
>('pedidos/cargar', async ({ token, pagina }, { dispatch, rejectWithValue }) => {
  const respuesta = await pedirConSesion(`/api/gestion/pedidos?pagina=${pagina}`, token, dispatch);
  if (typeof respuesta === 'string' || !respuesta.ok) return rejectWithValue('No pudimos cargar los pedidos.');
  const datos: unknown = await respuesta.json().catch(() => undefined);
  if (!Array.isArray(datos) || !datos.every(esPedido)) return rejectWithValue('No pudimos cargar los pedidos.');
  return datos;
});

type EstadoPedidos = {
  pedidos: PedidoCooperativa[];
  estado: 'inicial' | 'cargando' | 'listo' | 'error';
};

const estadoInicial: EstadoPedidos = { pedidos: [], estado: 'inicial' };

const pedidosSlice = createSlice({
  name: 'pedidos',
  initialState: estadoInicial,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(cargarPedidos.pending, (state) => {
        state.estado = 'cargando';
      })
      .addCase(cargarPedidos.fulfilled, (state, action) => {
        state.pedidos = action.payload;
        state.estado = 'listo';
      })
      .addCase(cargarPedidos.rejected, (state, action) => {
        if (action.meta.aborted) return;
        state.estado = 'error';
      });
  },
});

export default pedidosSlice.reducer;
