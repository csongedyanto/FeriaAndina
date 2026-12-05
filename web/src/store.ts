import { configureStore } from '@reduxjs/toolkit';
import catalogo from './catalogo/catalogoSlice';
import sesion from './sesion/sesionSlice';

export function crearStore() {
  return configureStore({ reducer: { catalogo, sesion } });
}

export type AppStore = ReturnType<typeof crearStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
