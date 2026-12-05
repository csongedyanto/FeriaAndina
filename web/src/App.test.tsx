import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { mesActualEnArgentina } from './sesion/VentasCooperativa';
import { CLAVE_TOKEN } from './sesion/sesionSlice';
import { crearStore } from './store';
import type { Producto, Usuario } from './types';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

const TOKEN = 'a'.repeat(43);
const cooperativa: Usuario = { id: 1, email: 'coop@example.com', rol: 'cooperativa', cooperativaId: 7 };
const comprador: Usuario = { id: 2, email: 'compra@example.com', rol: 'comprador', cooperativaId: null };
const miel: Producto = { id: 5, nombre: 'Miel de los Valles', precio: 3500, stock: 2, categoria: 'Alimentos' };

type Respuestas = Partial<Record<string, (url: string) => Response | Promise<Response>>>;

function simularApi(respuestas: Respuestas) {
  const api = vi.fn(async (url: string, opciones?: RequestInit) => {
    const clave = `${opciones?.method ?? 'GET'} ${url.split('?')[0]}`;
    const responder = respuestas[clave];
    if (!responder) throw new Error(`Solicitud inesperada: ${clave}`);
    return responder(url);
  });
  vi.stubGlobal('fetch', api);
  return api;
}

function renderizarApp() {
  render(
    <Provider store={crearStore()}>
      <App cooperativaIdCatalogo={3} />
    </Provider>,
  );
}

async function completarIngreso(email: string, clave: string) {
  fireEvent.change(await screen.findByLabelText('Email'), { target: { value: email } });
  fireEvent.change(screen.getByLabelText('Clave'), { target: { value: clave } });
  fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
}

function sesionCreada(usuario: Usuario) {
  return () => Response.json({ token: TOKEN, expiraEn: '2026-12-05T08:00:00.000Z', usuario }, { status: 201 });
}

describe('Ingreso', () => {
  it('muestra el formulario sin consultar la API si no hay token guardado', async () => {
    const api = simularApi({});

    renderizarApp();

    expect(await screen.findByRole('heading', { name: 'Ingresar' })).toBeTruthy();
    expect(api).not.toHaveBeenCalled();
  });

  it('el comprador ingresa, guarda el token y ve el catálogo actual', async () => {
    const api = simularApi({
      'POST /api/sesiones': sesionCreada(comprador),
      'GET /api/productos': () => Response.json([miel]),
    });
    renderizarApp();

    await completarIngreso('compra@example.com', 'clave-de-prueba');

    expect(await screen.findByRole('heading', { name: 'Catálogo de productos' })).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Agregar al pedido' })).toBeTruthy();
    expect(sessionStorage.getItem(CLAVE_TOKEN)).toBe(TOKEN);
    expect(api).toHaveBeenCalledWith('/api/sesiones', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ email: 'compra@example.com', clave: 'clave-de-prueba' }),
    }));
    expect(api).toHaveBeenCalledWith('/api/productos?cooperativaId=3', expect.anything());
  });

  it('la cooperativa ve en solo lectura los productos que la API toma de su sesión', async () => {
    const api = simularApi({
      'POST /api/sesiones': sesionCreada(cooperativa),
      'GET /api/gestion/productos': () => Response.json([miel]),
    });
    renderizarApp();

    await completarIngreso('coop@example.com', 'clave-de-prueba');

    expect(await screen.findByRole('heading', { name: 'Gestión de tu cooperativa' })).toBeTruthy();
    expect(await screen.findByRole('heading', { name: miel.nombre })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Agregar al pedido' })).toBeNull();
    expect(api).toHaveBeenCalledWith('/api/gestion/productos', expect.objectContaining({
      headers: { Authorization: `Bearer ${TOKEN}` },
    }));
    expect(api.mock.calls.some(([url]) => url.includes('cooperativaId'))).toBe(false);
  });

  it('la vista de gestión conserva la paginación', async () => {
    sessionStorage.setItem(CLAVE_TOKEN, TOKEN);
    const veinte = Array.from({ length: 20 }, (_, indice) => ({ ...miel, id: indice + 1, nombre: `Producto ${indice + 1}` }));
    const api = simularApi({
      'GET /api/sesiones/actual': () => Response.json({ usuario: cooperativa }),
      'GET /api/gestion/productos': () => Response.json(api.mock.calls.at(-1)?.[0].includes('pagina=2') ? [miel] : veinte),
    });
    renderizarApp();

    fireEvent.click(await screen.findByRole('button', { name: 'Siguiente' }));

    expect(await screen.findByText('Página 2')).toBeTruthy();
    expect(await screen.findByRole('heading', { name: miel.nombre })).toBeTruthy();
    expect(api).toHaveBeenCalledWith('/api/gestion/productos?pagina=2', expect.objectContaining({
      headers: { Authorization: `Bearer ${TOKEN}` },
    }));
    expect((screen.getByRole('button', { name: 'Siguiente' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('si la gestión responde 401, borra la sesión y vuelve al ingreso', async () => {
    sessionStorage.setItem(CLAVE_TOKEN, TOKEN);
    simularApi({
      'GET /api/sesiones/actual': () => Response.json({ usuario: cooperativa }),
      'GET /api/gestion/productos': () => Response.json({ error: 'Sesión ausente, inválida o vencida' }, { status: 401 }),
    });
    renderizarApp();

    expect(await screen.findByRole('heading', { name: 'Ingresar' })).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe('Tu sesión venció. Ingresá de nuevo.');
    expect(sessionStorage.getItem(CLAVE_TOKEN)).toBeNull();
  });

  it('con credenciales incorrectas muestra un error y no guarda token', async () => {
    simularApi({
      'POST /api/sesiones': () => Response.json({ error: 'Email o clave incorrectos' }, { status: 401 }),
    });
    renderizarApp();

    await completarIngreso('compra@example.com', 'otra-clave');

    expect((await screen.findByRole('alert')).textContent).toBe('Email o clave incorrectos.');
    expect(screen.getByRole('heading', { name: 'Ingresar' })).toBeTruthy();
    expect(sessionStorage.getItem(CLAVE_TOKEN)).toBeNull();
  });

  it('restaura la sesión guardada enviando el token', async () => {
    sessionStorage.setItem(CLAVE_TOKEN, TOKEN);
    const api = simularApi({
      'GET /api/sesiones/actual': () => Response.json({ usuario: cooperativa }),
      'GET /api/gestion/productos': () => Response.json([]),
    });

    renderizarApp();

    expect(await screen.findByRole('heading', { name: 'Gestión de tu cooperativa' })).toBeTruthy();
    expect(api).toHaveBeenCalledWith('/api/sesiones/actual', expect.objectContaining({
      headers: { Authorization: `Bearer ${TOKEN}` },
    }));
  });

  it('descarta el token si la sesión venció', async () => {
    sessionStorage.setItem(CLAVE_TOKEN, TOKEN);
    simularApi({
      'GET /api/sesiones/actual': () => Response.json({ error: 'Sesión ausente, inválida o vencida' }, { status: 401 }),
    });

    renderizarApp();

    expect(await screen.findByRole('heading', { name: 'Ingresar' })).toBeTruthy();
    expect(sessionStorage.getItem(CLAVE_TOKEN)).toBeNull();
  });

  it('cierra la sesión en la API y vuelve al formulario', async () => {
    sessionStorage.setItem(CLAVE_TOKEN, TOKEN);
    const api = simularApi({
      'GET /api/sesiones/actual': () => Response.json({ usuario: comprador }),
      'GET /api/productos': () => Response.json([]),
      'DELETE /api/sesiones/actual': () => new Response(null, { status: 204 }),
    });
    renderizarApp();

    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión' }));

    expect(await screen.findByRole('heading', { name: 'Ingresar' })).toBeTruthy();
    expect(sessionStorage.getItem(CLAVE_TOKEN)).toBeNull();
    expect(api).toHaveBeenCalledWith('/api/sesiones/actual', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${TOKEN}` },
    });
  });
});

describe('Alta de productos', () => {
  const yerba: Producto = { id: 9, nombre: 'Yerba agroecológica', precio: 4200.5, stock: 10, categoria: 'Alimentos' };

  function iniciarComoCooperativa(respuestas: Respuestas) {
    sessionStorage.setItem(CLAVE_TOKEN, TOKEN);
    const api = simularApi({
      'GET /api/sesiones/actual': () => Response.json({ usuario: cooperativa }),
      ...respuestas,
    });
    renderizarApp();
    return api;
  }

  async function completarAlta() {
    fireEvent.change(await screen.findByLabelText('Nombre'), { target: { value: yerba.nombre } });
    fireEvent.change(screen.getByLabelText('Precio'), { target: { value: '4200.5' } });
    fireEvent.change(screen.getByLabelText('Stock'), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText('Categoría'), { target: { value: yerba.categoria } });
  }

  function llamadasA(api: ReturnType<typeof simularApi>, metodo: string, url: string) {
    return api.mock.calls.filter(([destino, opciones]) => (opciones?.method ?? 'GET') === metodo && destino === url);
  }

  it('publica con el token, sin cooperativaId, avisa y actualiza el listado', async () => {
    let publicado = false;
    const api = iniciarComoCooperativa({
      'GET /api/gestion/productos': () => Response.json(publicado ? [miel, yerba] : [miel]),
      'POST /api/gestion/productos': () => {
        publicado = true;
        return Response.json(yerba, { status: 201 });
      },
    });
    expect(await screen.findByRole('heading', { name: miel.nombre })).toBeTruthy();

    await completarAlta();
    fireEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    expect(await screen.findByText('Se publicó «Yerba agroecológica».')).toBeTruthy();
    expect(await screen.findByRole('heading', { name: yerba.nombre })).toBeTruthy();
    expect(llamadasA(api, 'POST', '/api/gestion/productos')).toEqual([[
      '/api/gestion/productos',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TOKEN}` },
        body: JSON.stringify({ nombre: yerba.nombre, precio: 4200.5, stock: 10, categoria: yerba.categoria }),
      },
    ]]);
    expect(llamadasA(api, 'GET', '/api/gestion/productos')).toHaveLength(2);
    expect((screen.getByLabelText('Nombre') as HTMLInputElement).value).toBe('');
  });

  it('al cerrar sesión e ingresar con otra cooperativa no quedan avisos de la cuenta anterior', async () => {
    const otra: Usuario = { id: 3, email: 'otra@example.com', rol: 'cooperativa', cooperativaId: 8 };
    let usuarioActual: Usuario | null = cooperativa;
    iniciarComoCooperativa({
      'GET /api/gestion/productos': () => Response.json(usuarioActual === cooperativa ? [miel] : []),
      'POST /api/gestion/productos': () => Response.json(yerba, { status: 201 }),
      'DELETE /api/sesiones/actual': () => {
        usuarioActual = null;
        return new Response(null, { status: 204 });
      },
      'POST /api/sesiones': () => {
        usuarioActual = otra;
        return sesionCreada(otra)();
      },
    });
    await completarAlta();
    fireEvent.click(screen.getByRole('button', { name: 'Publicar' }));
    expect(await screen.findByText('Se publicó «Yerba agroecológica».')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    await completarIngreso(otra.email, 'clave-de-prueba');

    expect(await screen.findByText('Tu cooperativa todavía no tiene productos.')).toBeTruthy();
    expect(screen.queryByText(/Yerba agroecológica/)).toBeNull();
    expect(screen.queryByText(miel.nombre)).toBeNull();
  });

  it('muestra el error de la API, conserva los datos y no recarga el listado', async () => {
    const api = iniciarComoCooperativa({
      'GET /api/gestion/productos': () => Response.json([]),
      'POST /api/gestion/productos': () => Response.json(
        { error: 'El stock debe ser un número entero entre 0 y 2147483647' },
        { status: 400 },
      ),
    });

    await completarAlta();
    fireEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    expect((await screen.findByRole('alert')).textContent)
      .toBe('El stock debe ser un número entero entre 0 y 2147483647');
    expect((screen.getByLabelText('Nombre') as HTMLInputElement).value).toBe(yerba.nombre);
    expect(llamadasA(api, 'GET', '/api/gestion/productos')).toHaveLength(1);
  });

  it('con doble clic envía una sola solicitud mientras la primera está en curso', async () => {
    let responder: (respuesta: Response) => void = () => {};
    const api = iniciarComoCooperativa({
      'GET /api/gestion/productos': () => Response.json([]),
      'POST /api/gestion/productos': () => new Promise<Response>((resolver) => {
        responder = resolver;
      }),
    });
    await completarAlta();

    const boton = screen.getByRole('button', { name: 'Publicar' });
    fireEvent.click(boton);
    fireEvent.click(boton);

    const ocupado = await screen.findByRole('button', { name: 'Publicando…' });
    expect((ocupado as HTMLButtonElement).disabled).toBe(true);
    fireEvent.submit(ocupado.closest('form') as HTMLFormElement);
    expect(llamadasA(api, 'POST', '/api/gestion/productos')).toHaveLength(1);

    responder(Response.json(yerba, { status: 201 }));
    expect(await screen.findByText('Se publicó «Yerba agroecológica».')).toBeTruthy();
    expect(llamadasA(api, 'POST', '/api/gestion/productos')).toHaveLength(1);
  });

  it('si la sesión venció al publicar, vuelve al ingreso', async () => {
    iniciarComoCooperativa({
      'GET /api/gestion/productos': () => Response.json([]),
      'POST /api/gestion/productos': () => Response.json({ error: 'Sesión ausente, inválida o vencida' }, { status: 401 }),
    });
    await completarAlta();

    fireEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    expect(await screen.findByRole('heading', { name: 'Ingresar' })).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe('Tu sesión venció. Ingresá de nuevo.');
    expect(sessionStorage.getItem(CLAVE_TOKEN)).toBeNull();
  });
});

describe('Edición de productos', () => {
  function iniciar(respuestas: Respuestas) {
    sessionStorage.setItem(CLAVE_TOKEN, TOKEN);
    const api = simularApi({ 'GET /api/sesiones/actual': () => Response.json({ usuario: cooperativa }), ...respuestas });
    renderizarApp();
    return api;
  }

  async function abrirEdicion() {
    fireEvent.click(await screen.findByRole('button', { name: `Editar ${miel.nombre}` }));
    return within(screen.getByRole('form', { name: `Editar ${miel.nombre}` }));
  }

  function patches(api: ReturnType<typeof simularApi>) {
    return api.mock.calls.filter(([, opciones]) => opciones?.method === 'PATCH');
  }

  it('precarga los datos, envía una sola vez con doble clic, avisa y recarga el listado', async () => {
    const modificada = { ...miel, precio: 3900, stock: 5 };
    let responder: (respuesta: Response) => void = () => {};
    let guardado = false;
    const api = iniciar({
      'GET /api/gestion/productos': () => Response.json([guardado ? modificada : miel]),
      [`PATCH /api/gestion/productos/${miel.id}`]: () => new Promise<Response>((resolver) => {
        responder = (respuesta) => {
          guardado = true;
          resolver(respuesta);
        };
      }),
    });
    const formulario = await abrirEdicion();
    expect((formulario.getByLabelText('Precio') as HTMLInputElement).value).toBe('3500');

    fireEvent.change(formulario.getByLabelText('Precio'), { target: { value: '3900' } });
    fireEvent.change(formulario.getByLabelText('Stock'), { target: { value: '5' } });
    const boton = formulario.getByRole('button', { name: 'Guardar cambios' });
    fireEvent.click(boton);
    fireEvent.click(boton);

    expect(((await formulario.findByRole('button', { name: 'Guardando…' })) as HTMLButtonElement).disabled).toBe(true);
    expect(patches(api)).toEqual([[
      `/api/gestion/productos/${miel.id}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TOKEN}` },
        body: JSON.stringify({ nombre: miel.nombre, precio: 3900, stock: 5, categoria: miel.categoria }),
      },
    ]]);

    responder(Response.json(modificada));
    expect(await screen.findByText('Se guardaron los cambios de «Miel de los Valles».')).toBeTruthy();
    expect(await screen.findByText('Stock: 5')).toBeTruthy();
    expect(screen.queryByRole('form', { name: `Editar ${miel.nombre}` })).toBeNull();
    expect(patches(api)).toHaveLength(1);
  });

  it('muestra el error de la API, conserva el formulario y permite cancelar', async () => {
    iniciar({
      'GET /api/gestion/productos': () => Response.json([miel]),
      [`PATCH /api/gestion/productos/${miel.id}`]: () => Response.json(
        { error: 'El stock debe ser un número entero entre 0 y 2147483647' },
        { status: 400 },
      ),
    });
    const formulario = await abrirEdicion();

    fireEvent.click(formulario.getByRole('button', { name: 'Guardar cambios' }));

    expect((await formulario.findByRole('alert')).textContent)
      .toBe('El stock debe ser un número entero entre 0 y 2147483647');
    fireEvent.click(formulario.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('form', { name: `Editar ${miel.nombre}` })).toBeNull();
    expect(screen.getByText('Stock: 2')).toBeTruthy();
  });
});

describe('Agregar stock', () => {
  it('con 5 unidades, al sumar 3 envía una sola solicitud y el listado muestra 8', async () => {
    const conCinco = { ...miel, stock: 5 };
    let actual = conCinco;
    let responder: (respuesta: Response) => void = () => {};
    sessionStorage.setItem(CLAVE_TOKEN, TOKEN);
    const api = simularApi({
      'GET /api/sesiones/actual': () => Response.json({ usuario: cooperativa }),
      'GET /api/gestion/productos': () => Response.json([actual]),
      'POST /api/gestion/productos/5/stock': () => new Promise<Response>((resolver) => {
        responder = resolver;
      }),
    });
    renderizarApp();

    fireEvent.click(await screen.findByRole('button', { name: `Agregar stock a ${miel.nombre}` }));
    const formulario = within(screen.getByRole('form', { name: `Agregar stock a ${miel.nombre}` }));
    expect(formulario.getByText('Stock actual: 5')).toBeTruthy();
    fireEvent.change(formulario.getByLabelText('Unidades a sumar'), { target: { value: '3' } });
    fireEvent.click(formulario.getByRole('button', { name: 'Sumar al stock' }));
    fireEvent.click(formulario.getByRole('button', { name: 'Guardando…' }));

    const envios = api.mock.calls.filter(([url]) => url === '/api/gestion/productos/5/stock');
    expect(envios).toHaveLength(1);
    expect(envios[0][1]?.body).toBe(JSON.stringify({ unidades: 3 }));
    actual = { ...conCinco, stock: 8 };
    responder(Response.json(actual));

    expect(await screen.findByText(`Se actualizó el stock de «${miel.nombre}».`)).toBeTruthy();
    expect(await screen.findByText(/Stock: 8/)).toBeTruthy();
  });

  it('no envía unidades que no son enteros positivos', async () => {
    sessionStorage.setItem(CLAVE_TOKEN, TOKEN);
    const api = simularApi({
      'GET /api/sesiones/actual': () => Response.json({ usuario: cooperativa }),
      'GET /api/gestion/productos': () => Response.json([miel]),
    });
    renderizarApp();

    fireEvent.click(await screen.findByRole('button', { name: `Agregar stock a ${miel.nombre}` }));
    const formulario = within(screen.getByRole('form', { name: `Agregar stock a ${miel.nombre}` }));
    for (const valor of ['0', '-2', '1.5', '']) {
      fireEvent.change(formulario.getByLabelText('Unidades a sumar'), { target: { value: valor } });
      fireEvent.click(formulario.getByRole('button', { name: 'Sumar al stock' }));
      expect((await formulario.findByRole('alert')).textContent).toBe('Ingresá un número entero mayor a 0.');
    }
    expect(api.mock.calls.some(([, opciones]) => opciones?.method === 'POST')).toBe(false);
  });
});

describe('Baja de productos', () => {
  function iniciar(respuestas: Respuestas) {
    sessionStorage.setItem(CLAVE_TOKEN, TOKEN);
    const api = simularApi({ 'GET /api/sesiones/actual': () => Response.json({ usuario: cooperativa }), ...respuestas });
    renderizarApp();
    return api;
  }

  function bajas(api: ReturnType<typeof simularApi>) {
    return api.mock.calls.filter(([, opciones]) => opciones?.method === 'DELETE');
  }

  it('pide confirmación, envía una sola baja con doble clic y recarga el listado', async () => {
    let dadoDeBaja = false;
    let responder: () => void = () => {};
    const api = iniciar({
      'GET /api/gestion/productos': () => Response.json(dadoDeBaja ? [] : [miel]),
      [`DELETE /api/gestion/productos/${miel.id}`]: () => new Promise<Response>((resolver) => {
        responder = () => {
          dadoDeBaja = true;
          resolver(new Response(null, { status: 204 }));
        };
      }),
    });

    fireEvent.click(await screen.findByRole('button', { name: `Dar de baja ${miel.nombre}` }));
    expect(bajas(api)).toHaveLength(0);
    const confirmacion = within(screen.getByRole('group', { name: `Confirmar baja de ${miel.nombre}` }));
    const boton = confirmacion.getByRole('button', { name: 'Confirmar baja' });
    fireEvent.click(boton);
    fireEvent.click(boton);

    expect(((await confirmacion.findByRole('button', { name: 'Dando de baja…' })) as HTMLButtonElement).disabled).toBe(true);
    expect(bajas(api)).toEqual([[
      `/api/gestion/productos/${miel.id}`,
      { method: 'DELETE', headers: { Authorization: `Bearer ${TOKEN}` } },
    ]]);

    responder();
    expect(await screen.findByText('Se dio de baja «Miel de los Valles».')).toBeTruthy();
    expect(await screen.findByText('Tu cooperativa todavía no tiene productos.')).toBeTruthy();
  });

  it('cancelar no envía la baja y un 404 muestra el error', async () => {
    const api = iniciar({
      'GET /api/gestion/productos': () => Response.json([miel]),
      [`DELETE /api/gestion/productos/${miel.id}`]: () => Response.json({ error: 'Producto no encontrado' }, { status: 404 }),
    });

    fireEvent.click(await screen.findByRole('button', { name: `Dar de baja ${miel.nombre}` }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(bajas(api)).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: `Dar de baja ${miel.nombre}` }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar baja' }));
    expect((await screen.findByRole('alert')).textContent).toBe('El producto ya no está disponible.');
  });
});

describe('Pedidos de la cooperativa', () => {
  const pedido = {
    id: 9,
    estado: 'recibido',
    comprador: 'uno@example.com',
    entregadoEn: null,
    total: 9100.5,
    items: [
      { productoId: 1, nombre: 'Dulce de cayote', cantidad: 2, precioUnitario: 2800 },
      { productoId: 2, nombre: 'Miel de los Valles', cantidad: 1, precioUnitario: 3500.5 },
    ],
  };

  function iniciar(respuestas: Respuestas) {
    sessionStorage.setItem(CLAVE_TOKEN, TOKEN);
    const api = simularApi({
      'GET /api/sesiones/actual': () => Response.json({ usuario: cooperativa }),
      'GET /api/gestion/productos': () => Response.json([miel]),
      ...respuestas,
    });
    renderizarApp();
    return api;
  }

  it('lista los pedidos con ítems, cantidades y estado usando el token', async () => {
    const api = iniciar({ 'GET /api/gestion/pedidos': () => Response.json([pedido]) });

    fireEvent.click(await screen.findByRole('button', { name: 'Pedidos' }));

    const tarjeta = within(await screen.findByRole('article', { name: 'Pedido #9' }));
    expect(tarjeta.getByText('Estado: Recibido')).toBeTruthy();
    expect(tarjeta.getByText('Comprador: uno@example.com')).toBeTruthy();
    expect(tarjeta.getByText(/Dulce de cayote × 2/)).toBeTruthy();
    expect(tarjeta.getByText(/Miel de los Valles × 1/)).toBeTruthy();
    expect(api).toHaveBeenCalledWith('/api/gestion/pedidos?pagina=1', expect.objectContaining({
      headers: { Authorization: `Bearer ${TOKEN}` },
    }));
  });

  it('avisa cuando no hay pedidos y vuelve al ingreso con 401', async () => {
    iniciar({ 'GET /api/gestion/pedidos': () => Response.json([]) });
    fireEvent.click(await screen.findByRole('button', { name: 'Pedidos' }));
    expect(await screen.findByText('Todavía no recibiste pedidos.')).toBeTruthy();
    cleanup();

    iniciar({ 'GET /api/gestion/pedidos': () => Response.json({ error: 'x' }, { status: 401 }) });
    fireEvent.click(await screen.findByRole('button', { name: 'Pedidos' }));
    expect(await screen.findByText('Tu sesión venció. Ingresá de nuevo.')).toBeTruthy();
    expect(sessionStorage.getItem(CLAVE_TOKEN)).toBeNull();
  });

  it('avanza recibido → preparado → entregado, una sola vez por doble clic', async () => {
    const estados = [
      { ...pedido, estado: 'preparado' },
      { ...pedido, estado: 'entregado', entregadoEn: '2026-12-05T02:30:00.000Z' },
    ];
    const api = iniciar({
      'GET /api/gestion/pedidos': () => Response.json([pedido]),
      'PATCH /api/gestion/pedidos/9': () => Response.json(estados.shift()),
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Pedidos' }));

    const preparar = await screen.findByRole('button', { name: 'Marcar como preparado' });
    fireEvent.click(preparar);
    fireEvent.click(preparar);
    expect(await screen.findByText('Estado: Preparado')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como entregado' }));

    expect(await screen.findByText('Estado: Entregado')).toBeTruthy();
    expect(screen.getByText(/Entregado el 4\/12\/26,? 23:30/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Marcar como/ })).toBeNull();
    const cambios = api.mock.calls.filter(([, opciones]) => opciones?.method === 'PATCH');
    expect(cambios.map(([, opciones]) => opciones?.body)).toEqual([
      JSON.stringify({ estado: 'preparado' }),
      JSON.stringify({ estado: 'entregado' }),
    ]);
  });

  it('con 409 muestra el error y recarga los pedidos', async () => {
    const api = iniciar({
      'GET /api/gestion/pedidos': () => Response.json([pedido]),
      'PATCH /api/gestion/pedidos/9': () => Response.json(
        { error: 'El pedido está preparado y no puede pasar a preparado' },
        { status: 409 },
      ),
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Pedidos' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Marcar como preparado' }));

    expect((await screen.findByRole('alert')).textContent).toBe('El pedido está preparado y no puede pasar a preparado');
    await vi.waitFor(() => expect(
      api.mock.calls.filter(([url]) => url.startsWith('/api/gestion/pedidos?')),
    ).toHaveLength(2));
  });
});

describe('Ventas de la cooperativa', () => {
  function iniciar(respuestas: Respuestas) {
    sessionStorage.setItem(CLAVE_TOKEN, TOKEN);
    const api = simularApi({
      'GET /api/sesiones/actual': () => Response.json({ usuario: cooperativa }),
      'GET /api/gestion/productos': () => Response.json([miel]),
      ...respuestas,
    });
    renderizarApp();
    return api;
  }

  it('muestra el mes actual de Argentina y cambia de mes', async () => {
    const api = iniciar({
      'GET /api/gestion/ventas': (url) => {
        const mes = new URL(url, 'http://x').searchParams.get('mes') ?? '';
        return Response.json(mes === '2026-11'
          ? {
            mes,
            ventas: [{ productoId: 2, nombre: 'Miel de los Valles', unidades: 3, importe: 10501.5 }],
            total: 10501.5,
            mensaje: null,
          }
          : { mes, ventas: [], total: 0, mensaje: 'No hubo ventas en este mes.' });
      },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Ventas' }));

    expect(await screen.findByText('No hubo ventas en este mes.')).toBeTruthy();
    const mes = screen.getByLabelText<HTMLInputElement>('Mes de entrega');
    expect(mes.value).toBe(mesActualEnArgentina());
    expect(api).toHaveBeenCalledWith(`/api/gestion/ventas?mes=${mes.value}`, expect.objectContaining({
      headers: { Authorization: `Bearer ${TOKEN}` },
    }));

    fireEvent.change(mes, { target: { value: '2026-11' } });

    const fila = within(await screen.findByRole('row', { name: /Miel de los Valles/ }));
    expect(fila.getByText('3')).toBeTruthy();
    expect(screen.getByRole('row', { name: /Total/ }).textContent).toContain('10.501,50');
  });

  it('calcula el mes en hora de Argentina', () => {
    expect(mesActualEnArgentina(new Date('2026-12-01T02:59:59Z'))).toBe('2026-11');
    expect(mesActualEnArgentina(new Date('2026-12-01T03:00:00Z'))).toBe('2026-12');
  });
});
