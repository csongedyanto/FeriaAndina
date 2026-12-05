import { useRef, useState, type FormEvent } from 'react';
import { useAppDispatch } from '../hooks';
import type { Producto } from '../types';
import { agregarStock } from './gestionSlice';

type Props = { token: string; producto: Producto; alGuardar: () => void; alCancelar: () => void };

export function AgregarStock({ token, producto, alGuardar, alCancelar }: Props) {
  const dispatch = useAppDispatch();
  const [unidades, setUnidades] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const enCurso = useRef(false);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (enCurso.current) return;
    const cantidad = Number(unidades);
    if (!/^\d+$/.test(unidades.trim()) || !Number.isSafeInteger(cantidad) || cantidad < 1) {
      setError('Ingresá un número entero mayor a 0.');
      return;
    }
    enCurso.current = true;
    setGuardando(true);
    setError(null);
    const resultado = await dispatch(agregarStock({ token, id: producto.id, unidades: cantidad }));
    enCurso.current = false;
    setGuardando(false);
    if (agregarStock.fulfilled.match(resultado)) {
      alGuardar();
      return;
    }
    setError(resultado.payload ?? 'No pudimos agregar el stock. Probá de nuevo.');
  }

  return (
    <form aria-label={`Agregar stock a ${producto.nombre}`} onSubmit={(evento) => void enviar(evento)} noValidate>
      <p>Stock actual: {producto.stock}</p>
      <label>
        Unidades a sumar
        <input
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          value={unidades}
          onChange={(evento) => setUnidades(evento.target.value)}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={guardando}>{guardando ? 'Guardando…' : 'Sumar al stock'}</button>
      <button type="button" onClick={alCancelar} disabled={guardando}>Cancelar</button>
    </form>
  );
}
