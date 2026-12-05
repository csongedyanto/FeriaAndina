import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CLAVE_TOKEN } from '../sesion/sesionSlice';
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

const TOKEN = 'token-de-comprador';

function renderizarCatalogo() {
  const store = crearStore();
  render(
    <Provider store={store}>
      <Catalogo cooperativaId={3} token={TOKEN} />
    </Provider>,
  );
  return store;
}

function simularPedido(respuestaPedido: () => Response | Promise<Response>, stock = [3]) {
  let consultas = 0;
  const api = vi.fn((url: string, opciones?: RequestInit) => {
    if (url === '/api/pedidos' && opciones?.method === 'POST') return Promise.resolve(respuestaPedido());
    const actual = stock[Math.min(consultas++, stock.length - 1)];
    return Promise.resolve(Response.json([{ ...poncho, stock: actual }]));
  });
  vi.stubGlobal('fetch', api);
  return api;
}

async function confirmarUnPoncho() {
  fireEvent.click(await screen.findByRole('button', { name: 'Agregar al pedido' }));
  fireEvent.click(screen.getByRole('button', { name: /Tu pedido/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar pedido' }));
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

  it('confirma el pedido con el token de la sesión y sin datos del comprador', async () => {
    const api = simularPedido(() => Response.json({ id: 7 }, { status: 201 }));
    renderizarCatalogo();

    await confirmarUnPoncho();

    expect(await screen.findByText('Pedido #7 confirmado.')).toBeTruthy();
    const envio = api.mock.calls.find(([, opciones]) => opciones?.method === 'POST');
    expect(envio).toEqual(['/api/pedidos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TOKEN}` },
      body: JSON.stringify({ cooperativaId: 3, items: [{ productoId: poncho.id, cantidad: 1 }] }),
    }]);
  });

  it('con 409 muestra el error y vuelve a pedir el stock', async () => {
    const api = simularPedido(
      () => Response.json({ error: 'Stock insuficiente para el producto solicitado' }, { status: 409 }),
      [3, 0],
    );
    renderizarCatalogo();

    await confirmarUnPoncho();

    expect((await screen.findByRole('alert')).textContent).toBe('Stock insuficiente para el producto solicitado');
    expect(await screen.findByText('Sin stock')).toBeTruthy();
    expect(api.mock.calls.filter(([url]) => url === '/api/productos?cooperativaId=3')).toHaveLength(2);
  });

  it('con 401 borra el token y marca la sesión como vencida', async () => {
    sessionStorage.setItem(CLAVE_TOKEN, TOKEN);
    simularPedido(() => Response.json({ error: 'Sesión ausente, inválida o vencida' }, { status: 401 }));
    const store = renderizarCatalogo();

    await confirmarUnPoncho();

    await vi.waitFor(() => expect(store.getState().sesion.error).toBe('Tu sesión venció. Ingresá de nuevo.'));
    expect(sessionStorage.getItem(CLAVE_TOKEN)).toBeNull();
  });
});
