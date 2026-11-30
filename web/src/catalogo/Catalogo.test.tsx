import { cleanup, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { crearStore } from '../store';
import type { Producto } from '../types';
import { Catalogo } from './Catalogo';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const poncho: Producto = {
  id: 1,
  nombre: 'Poncho de llama',
  precio: 45000,
  stock: 3,
  categoria: 'textil',
};

function renderizarCatalogo() {
  render(
    <Provider store={crearStore()}>
      <Catalogo cooperativaId={3} />
    </Provider>,
  );
}

describe('Catalogo', () => {
  it('muestra la carga y después los productos de la cooperativa pedida', async () => {
    const pedirProductos = vi.fn().mockResolvedValue(Response.json([poncho]));
    vi.stubGlobal('fetch', pedirProductos);

    renderizarCatalogo();

    expect(screen.getByRole('status').textContent).toBe('Cargando productos…');
    expect(await screen.findByRole('heading', { name: poncho.nombre })).toBeTruthy();
    expect(pedirProductos).toHaveBeenCalledWith(
      '/api/productos?cooperativaId=3',
      { signal: expect.any(AbortSignal) },
    );
  });

  it('avisa cuando la cooperativa no tiene productos', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json([])));

    renderizarCatalogo();

    expect(await screen.findByText('Esta cooperativa todavía no tiene productos.')).toBeTruthy();
  });

  it('avisa cuando la API devuelve un error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 500 })));

    renderizarCatalogo();

    expect((await screen.findByRole('alert')).textContent).toBe('No pudimos cargar el catálogo.');
  });
});
