import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Producto } from '../types';
import { TarjetaProducto } from './TarjetaProducto';

afterEach(cleanup);

const poncho: Producto = {
  id: 1,
  nombre: 'Poncho de llama',
  precio: 45000,
  stock: 3,
  categoria: 'textil',
};

describe('TarjetaProducto', () => {
  it('muestra el nombre como encabezado', () => {
    render(<TarjetaProducto producto={poncho} />);
    expect(screen.getByRole('heading', { name: 'Poncho de llama' })).toBeTruthy();
  });

  it('muestra el precio en pesos y las unidades disponibles', () => {
    render(<TarjetaProducto producto={poncho} />);
    expect(screen.getByText(/^\$\s*45\.000,00$/)).toBeTruthy();
    expect(screen.getByText('Stock: 3')).toBeTruthy();
  });

  it('muestra Sin stock y oculta el precio cuando se agota', () => {
    render(<TarjetaProducto producto={{ ...poncho, stock: 0 }} />);
    expect(screen.getByText('Sin stock')).toBeTruthy();
    expect(screen.queryByText(/\$/)).toBeNull();
  });
});
