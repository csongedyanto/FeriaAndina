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

export type DatosProducto = Omit<Producto, 'id'> | {
  nombre: string;
  precio: number | null;
  stock: number | null;
  categoria: string;
};

export const publicarProducto = createAsyncThunk<
  Producto,
  { token: string; producto: DatosProducto },
  { rejectValue: string }
>('gestion/publicarProducto', async ({ token, producto }, { dispatch, rejectWithValue }) => {
  let respuesta: Response;
  try {
    respuesta = await fetch('/api/gestion/productos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(producto),
    });
  } catch {
    return rejectWithValue('No pudimos conectar con el servidor.');
  }

  if (respuesta.status === 401) {
    sessionStorage.removeItem(CLAVE_TOKEN);
    dispatch(sesionVencida());
    return rejectWithValue('Tu sesión venció.');
  }

  const datos: unknown = await respuesta.json().catch(() => undefined);
  if (respuesta.status === 400) {
    const mensaje = typeof datos === 'object' && datos !== null && 'error' in datos
      && typeof datos.error === 'string' ? datos.error : 'Revisá los datos del producto.';
    return rejectWithValue(mensaje);
  }
  if (!respuesta.ok || !esProducto(datos)) {
    return rejectWithValue('No pudimos publicar el producto. Probá de nuevo.');
  }
  return datos;
});

type EstadoAlta = {
  estado: 'inactivo' | 'enviando' | 'error' | 'creado';
  error?: string;
  creado?: Producto;
};

type EstadoGestion = {
  productos: Producto[];
  estado: 'inicial' | 'cargando' | 'listo' | 'error';
  solicitudActual?: string;
  alta: EstadoAlta;
};

const estadoInicial: EstadoGestion = { productos: [], estado: 'inicial', alta: { estado: 'inactivo' } };

const gestionSlice = createSlice({
  name: 'gestion',
  initialState: estadoInicial,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(publicarProducto.pending, (state) => {
        state.alta = { estado: 'enviando' };
      })
      .addCase(publicarProducto.fulfilled, (state, action) => {
        state.alta = { estado: 'creado', creado: action.payload };
      })
      .addCase(publicarProducto.rejected, (state, action) => {
        state.alta = { estado: 'error', error: action.payload ?? 'No pudimos publicar el producto. Probá de nuevo.' };
      })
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
