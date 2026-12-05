import { createAsyncThunk, createSlice, isAnyOf } from '@reduxjs/toolkit';
import type { Usuario } from '../types';

export const CLAVE_TOKEN = 'feriaAndina.token';

type SesionIniciada = { token: string; usuario: Usuario };

function esUsuario(valor: unknown): valor is Usuario {
  if (typeof valor !== 'object' || valor === null) return false;
  if (!('id' in valor) || typeof valor.id !== 'number') return false;
  if (!('email' in valor) || typeof valor.email !== 'string') return false;
  if (!('rol' in valor) || !('cooperativaId' in valor)) return false;
  return (valor.rol === 'cooperativa' && typeof valor.cooperativaId === 'number')
    || (valor.rol === 'comprador' && valor.cooperativaId === null);
}

function encabezadoDe(token: string) {
  return { Authorization: `Bearer ${token}` };
}

export const restaurarSesion = createAsyncThunk(
  'sesion/restaurar',
  async (_: void, { signal }): Promise<SesionIniciada | null> => {
    const token = sessionStorage.getItem(CLAVE_TOKEN);
    if (!token) return null;

    const respuesta = await fetch('/api/sesiones/actual', { headers: encabezadoDe(token), signal });
    if (respuesta.status === 401) {
      sessionStorage.removeItem(CLAVE_TOKEN);
      return null;
    }
    const datos: unknown = await respuesta.json();
    if (!respuesta.ok || typeof datos !== 'object' || datos === null
      || !('usuario' in datos) || !esUsuario(datos.usuario)) {
      throw new Error('No pudimos verificar la sesión.');
    }
    return { token, usuario: datos.usuario };
  },
);

export const iniciarSesion = createAsyncThunk<
  SesionIniciada,
  { email: string; clave: string },
  { rejectValue: string }
>('sesion/iniciar', async (credenciales, { rejectWithValue }) => {
  let respuesta: Response;
  try {
    respuesta = await fetch('/api/sesiones', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credenciales),
    });
  } catch {
    return rejectWithValue('No pudimos conectar con el servidor.');
  }

  if (respuesta.status === 401) return rejectWithValue('Email o clave incorrectos.');
  if (respuesta.status === 400) return rejectWithValue('Revisá el email y la clave.');

  const datos: unknown = await respuesta.json().catch(() => undefined);
  if (!respuesta.ok || typeof datos !== 'object' || datos === null
    || !('token' in datos) || typeof datos.token !== 'string'
    || !('usuario' in datos) || !esUsuario(datos.usuario)) {
    return rejectWithValue('No pudimos iniciar sesión. Probá de nuevo.');
  }

  sessionStorage.setItem(CLAVE_TOKEN, datos.token);
  return { token: datos.token, usuario: datos.usuario };
});

export const cerrarSesion = createAsyncThunk('sesion/cerrar', async (token: string) => {
  sessionStorage.removeItem(CLAVE_TOKEN);
  try {
    await fetch('/api/sesiones/actual', { method: 'DELETE', headers: encabezadoDe(token) });
  } catch {
    // La sesión ya se borró del navegador y vence en el servidor.
  }
});

type EstadoSesion = {
  estado: 'verificando' | 'anonimo' | 'ingresando' | 'autenticado';
  token?: string;
  usuario?: Usuario;
  error?: string;
};

const estadoInicial: EstadoSesion = { estado: 'verificando' };

const sesionSlice = createSlice({
  name: 'sesion',
  initialState: estadoInicial,
  reducers: {
    sesionVencida: (): EstadoSesion => ({ estado: 'anonimo', error: 'Tu sesión venció. Ingresá de nuevo.' }),
  },
  extraReducers: (builder) => {
    builder
      .addCase(restaurarSesion.fulfilled, (_state, action) => (
        action.payload
          ? { estado: 'autenticado', ...action.payload }
          : { estado: 'anonimo' }
      ))
      .addCase(restaurarSesion.rejected, (state, action) => {
        if (action.meta.aborted) return state;
        return { estado: 'anonimo', error: 'No pudimos verificar la sesión. Ingresá de nuevo.' };
      })
      .addCase(iniciarSesion.pending, () => ({ estado: 'ingresando' }))
      .addCase(iniciarSesion.fulfilled, (_state, action) => ({ estado: 'autenticado', ...action.payload }))
      .addCase(iniciarSesion.rejected, (_state, action) => ({
        estado: 'anonimo',
        error: action.payload ?? 'No pudimos iniciar sesión. Probá de nuevo.',
      }))
      .addCase(cerrarSesion.pending, () => ({ estado: 'anonimo' }));
  },
});

export const { sesionVencida } = sesionSlice.actions;

/** Los datos de una cuenta no deben quedar a la vista de la siguiente en la misma pestaña. */
export const cambioDeCuenta = isAnyOf(iniciarSesion.fulfilled, cerrarSesion.pending, sesionVencida);
export default sesionSlice.reducer;
