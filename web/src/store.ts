import { configureStore } from '@reduxjs/toolkit';
import catalogo from './catalogo/catalogoSlice';
import gestion from './sesion/gestionSlice';
import pedidos from './sesion/pedidosSlice';
import ventas from './sesion/ventasSlice';
import sesion from './sesion/sesionSlice';

export function crearStore() {
  return configureStore({ reducer: { catalogo, gestion, pedidos, sesion, ventas } });
}

export type AppStore = ReturnType<typeof crearStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
