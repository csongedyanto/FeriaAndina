import { useEffect } from 'react';
import { Catalogo } from './catalogo/Catalogo';
import estilos from './catalogo/Catalogo.module.css';
import { useAppDispatch, useAppSelector } from './hooks';
import { Gestion } from './sesion/Gestion';
import { Ingreso } from './sesion/Ingreso';
import { cerrarSesion, restaurarSesion } from './sesion/sesionSlice';

export function App({ cooperativaIdCatalogo }: { cooperativaIdCatalogo: number }) {
  const dispatch = useAppDispatch();
  const { estado, usuario, token } = useAppSelector((state) => state.sesion);

  useEffect(() => {
    const solicitud = dispatch(restaurarSesion());
    return () => solicitud.abort();
  }, [dispatch]);

  if (estado === 'verificando') {
    return <p role="status">Verificando la sesión…</p>;
  }

  if (estado !== 'autenticado' || !usuario || !token) {
    return (
      <>
        <h1>Ingresar</h1>
        <Ingreso />
      </>
    );
  }

  return (
    <>
      <header className={estilos.encabezado}>
        <p>{usuario.email} · {usuario.rol === 'cooperativa' ? 'Cooperativa' : 'Comprador'}</p>
        <button type="button" onClick={() => void dispatch(cerrarSesion(token))}>Cerrar sesión</button>
      </header>
      {usuario.rol === 'cooperativa' ? (
        <>
          <h1>Gestión de tu cooperativa</h1>
          <Gestion cooperativaId={usuario.cooperativaId} />
        </>
      ) : (
        <>
          <h1>Catálogo de productos</h1>
          <Catalogo cooperativaId={cooperativaIdCatalogo} />
        </>
      )}
    </>
  );
}
