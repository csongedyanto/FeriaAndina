import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import type { PedidoCooperativa } from '../types';
import { CLAVE_TOKEN, cambioDeCuenta, sesionVencida } from './sesionSlice';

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

export const avanzarPedido = createAsyncThunk<
  PedidoCooperativa,
  { token: string; id: number; estado: 'preparado' | 'entregado' },
  { rejectValue: string }
>('pedidos/avanzar', async ({ token, id, estado }, { dispatch, rejectWithValue }) => {
  const respuesta = await pedirConSesion(`/api/gestion/pedidos/${id}`, token, dispatch, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ estado }),
  });
  if (respuesta === 'sin-sesion') return rejectWithValue('Tu sesión venció.');
  if (respuesta === 'sin-conexion') return rejectWithValue('No pudimos conectar con el servidor.');
  const datos: unknown = await respuesta.json().catch(() => undefined);
  if (respuesta.ok && esPedido(datos)) return datos;
  const mensaje = typeof datos === 'object' && datos !== null && 'error' in datos
    && typeof datos.error === 'string' ? datos.error : 'No pudimos cambiar el estado del pedido.';
  return rejectWithValue(mensaje);
});

type EstadoPedidos = {
  pedidos: PedidoCooperativa[];
  estado: 'inicial' | 'cargando' | 'listo' | 'error';
  cambio: { estado: 'inactivo' | 'enviando' | 'error' | 'listo'; pedidoId?: number; error?: string };
};

const estadoInicial: EstadoPedidos = { pedidos: [], estado: 'inicial', cambio: { estado: 'inactivo' } };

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
      })
      .addCase(avanzarPedido.pending, (state, action) => {
        state.cambio = { estado: 'enviando', pedidoId: action.meta.arg.id };
      })
      .addCase(avanzarPedido.fulfilled, (state, action) => {
        state.pedidos = state.pedidos.map((pedido) => (pedido.id === action.payload.id ? action.payload : pedido));
        state.cambio = { estado: 'listo', pedidoId: action.payload.id };
      })
      .addCase(avanzarPedido.rejected, (state, action) => {
        state.cambio = {
          estado: 'error',
          pedidoId: action.meta.arg.id,
          error: action.payload ?? 'No pudimos cambiar el estado del pedido.',
        };
      })
      .addMatcher(cambioDeCuenta, () => estadoInicial);
  },
});

export default pedidosSlice.reducer;
