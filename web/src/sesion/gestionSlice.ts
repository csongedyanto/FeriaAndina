import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { esProducto } from '../catalogo/catalogoSlice';
import type { Producto } from '../types';
import { CLAVE_TOKEN, cambioDeCuenta, sesionVencida } from './sesionSlice';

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

async function enviarProducto(
  url: string,
  method: 'POST' | 'PATCH',
  token: string,
  producto: DatosProducto,
  error: string,
  dispatch: (accion: ReturnType<typeof sesionVencida>) => unknown,
): Promise<Producto | { error: string }> {
  let respuesta: Response;
  try {
    respuesta = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(producto),
    });
  } catch {
    return { error: 'No pudimos conectar con el servidor.' };
  }

  if (respuesta.status === 401) {
    sessionStorage.removeItem(CLAVE_TOKEN);
    dispatch(sesionVencida());
    return { error: 'Tu sesión venció.' };
  }

  const datos: unknown = await respuesta.json().catch(() => undefined);
  if (respuesta.status === 400 || respuesta.status === 404) {
    const mensaje = typeof datos === 'object' && datos !== null && 'error' in datos
      && typeof datos.error === 'string' ? datos.error : 'Revisá los datos del producto.';
    return { error: mensaje };
  }
  if (!respuesta.ok || !esProducto(datos)) return { error };
  return datos;
}

export const publicarProducto = createAsyncThunk<
  Producto,
  { token: string; producto: DatosProducto },
  { rejectValue: string }
>('gestion/publicarProducto', async ({ token, producto }, { dispatch, rejectWithValue }) => {
  const resultado = await enviarProducto(
    '/api/gestion/productos', 'POST', token, producto,
    'No pudimos publicar el producto. Probá de nuevo.', dispatch,
  );
  return 'error' in resultado ? rejectWithValue(resultado.error) : resultado;
});

export const modificarProducto = createAsyncThunk<
  Producto,
  { token: string; id: number; producto: DatosProducto },
  { rejectValue: string }
>('gestion/modificarProducto', async ({ token, id, producto }, { dispatch, rejectWithValue }) => {
  const resultado = await enviarProducto(
    `/api/gestion/productos/${id}`, 'PATCH', token, producto,
    'No pudimos guardar los cambios. Probá de nuevo.', dispatch,
  );
  return 'error' in resultado ? rejectWithValue(resultado.error) : resultado;
});

export const agregarStock = createAsyncThunk<
  Producto,
  { token: string; id: number; unidades: number },
  { rejectValue: string }
>('gestion/agregarStock', async ({ token, id, unidades }, { dispatch, rejectWithValue }) => {
  let respuesta: Response;
  try {
    respuesta = await fetch(`/api/gestion/productos/${id}/stock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ unidades }),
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
  if (respuesta.ok && esProducto(datos)) return datos;
  const mensaje = typeof datos === 'object' && datos !== null && 'error' in datos
    && typeof datos.error === 'string' ? datos.error : 'No pudimos agregar el stock. Probá de nuevo.';
  return rejectWithValue(mensaje);
});

type EstadoAlta = {
  estado: 'inactivo' | 'enviando' | 'error' | 'creado';
  error?: string;
  creado?: Producto;
};

export const darDeBajaProducto = createAsyncThunk<
  Producto,
  { token: string; producto: Producto },
  { rejectValue: string }
>('gestion/darDeBajaProducto', async ({ token, producto }, { dispatch, rejectWithValue }) => {
  let respuesta: Response;
  try {
    respuesta = await fetch(`/api/gestion/productos/${producto.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    return rejectWithValue('No pudimos conectar con el servidor.');
  }
  if (respuesta.status === 401) {
    sessionStorage.removeItem(CLAVE_TOKEN);
    dispatch(sesionVencida());
    return rejectWithValue('Tu sesión venció.');
  }
  if (respuesta.status === 404) return rejectWithValue('El producto ya no está disponible.');
  if (respuesta.status !== 204) return rejectWithValue('No pudimos dar de baja el producto. Probá de nuevo.');
  return producto;
});

type EstadoBaja = {
  estado: 'inactivo' | 'enviando' | 'error' | 'listo';
  error?: string;
  producto?: Producto;
};

type EstadoEdicion = {
  estado: 'inactivo' | 'enviando' | 'error' | 'guardado';
  error?: string;
  guardado?: Producto;
};

type EstadoGestion = {
  productos: Producto[];
  estado: 'inicial' | 'cargando' | 'listo' | 'error';
  solicitudActual?: string;
  alta: EstadoAlta;
  edicion: EstadoEdicion;
  baja: EstadoBaja;
};

const estadoInicial: EstadoGestion = { productos: [], estado: 'inicial', alta: { estado: 'inactivo' },
  edicion: { estado: 'inactivo' },
  baja: { estado: 'inactivo' },
};

const gestionSlice = createSlice({
  name: 'gestion',
  initialState: estadoInicial,
  reducers: {
    avisosLimpios: (state) => {
      state.edicion = { estado: 'inactivo' };
      state.baja = { estado: 'inactivo' };
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(darDeBajaProducto.pending, (state) => {
        state.baja = { estado: 'enviando' };
      })
      .addCase(darDeBajaProducto.fulfilled, (state, action) => {
        state.baja = { estado: 'listo', producto: action.payload };
      })
      .addCase(darDeBajaProducto.rejected, (state, action) => {
        state.baja = { estado: 'error', error: action.payload ?? 'No pudimos dar de baja el producto. Probá de nuevo.' };
      })
      .addCase(modificarProducto.pending, (state) => {
        state.edicion = { estado: 'enviando' };
      })
      .addCase(modificarProducto.fulfilled, (state, action) => {
        state.edicion = { estado: 'guardado', guardado: action.payload };
      })
      .addCase(modificarProducto.rejected, (state, action) => {
        state.edicion = { estado: 'error', error: action.payload ?? 'No pudimos guardar los cambios. Probá de nuevo.' };
      })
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
      })
      .addMatcher(cambioDeCuenta, () => estadoInicial);
  },
});

export const { avisosLimpios } = gestionSlice.actions;
export default gestionSlice.reducer;
