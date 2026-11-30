import { configureStore } from '@reduxjs/toolkit';
import catalogo from './catalogo/catalogoSlice';

export function crearStore() {
  return configureStore({ reducer: { catalogo } });
}

export type AppStore = ReturnType<typeof crearStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
