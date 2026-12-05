import { useState, type FormEvent } from 'react';
import { useAppDispatch, useAppSelector } from '../hooks';
import { iniciarSesion } from './sesionSlice';
import estilos from '../catalogo/Catalogo.module.css';

export function Ingreso() {
  const dispatch = useAppDispatch();
  const { estado, error } = useAppSelector((state) => state.sesion);
  const [email, setEmail] = useState('');
  const [clave, setClave] = useState('');
  const ingresando = estado === 'ingresando';

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (ingresando) return;
    void dispatch(iniciarSesion({ email, clave }));
  }

  return (
    <form className={`${estilos.tarjeta} ${estilos.formulario}`} onSubmit={enviar} aria-label="Ingresar">
      <label>
        Email
        <input type="email" autoComplete="username" required value={email}
          onChange={(evento) => setEmail(evento.target.value)} />
      </label>
      <label>
        Clave
        <input type="password" autoComplete="current-password" required maxLength={128} value={clave}
          onChange={(evento) => setClave(evento.target.value)} />
      </label>
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={ingresando}>{ingresando ? 'Ingresando…' : 'Ingresar'}</button>
    </form>
  );
}
