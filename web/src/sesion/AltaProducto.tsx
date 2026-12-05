import { useRef, useState, type FormEvent } from 'react';
import { useAppDispatch, useAppSelector } from '../hooks';
import estilos from '../catalogo/Catalogo.module.css';
import { publicarProducto } from './gestionSlice';

const vacio = { nombre: '', precio: '', stock: '', categoria: '' };

function aNumero(valor: string): number | null {
  return valor.trim() === '' ? null : Number(valor);
}

export function AltaProducto({ token, alPublicar }: { token: string; alPublicar: () => void }) {
  const dispatch = useAppDispatch();
  const alta = useAppSelector((state) => state.gestion.alta);
  const [campos, setCampos] = useState(vacio);
  const enviando = useRef(false);

  function cambiar(campo: keyof typeof vacio, valor: string) {
    setCampos((actuales) => ({ ...actuales, [campo]: valor }));
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando.current) return;
    enviando.current = true;
    try {
      const resultado = await dispatch(publicarProducto({
        token,
        producto: {
          nombre: campos.nombre,
          precio: aNumero(campos.precio),
          stock: aNumero(campos.stock),
          categoria: campos.categoria,
        },
      }));
      if (publicarProducto.fulfilled.match(resultado)) {
        setCampos(vacio);
        alPublicar();
      }
    } finally {
      enviando.current = false;
    }
  }

  const ocupado = alta.estado === 'enviando';

  return (
    <form className={`${estilos.tarjeta} ${estilos.formulario}`} onSubmit={enviar} aria-label="Publicar producto">
      <h2>Publicar producto</h2>
      <label>
        Nombre
        <input required value={campos.nombre} onChange={(evento) => cambiar('nombre', evento.target.value)} />
      </label>
      <label>
        Precio
        <input type="number" required min={0} max={9999999999.99} step={0.01} inputMode="decimal"
          value={campos.precio} onChange={(evento) => cambiar('precio', evento.target.value)} />
      </label>
      <label>
        Stock
        <input type="number" required min={0} max={2147483647} step={1} inputMode="numeric"
          value={campos.stock} onChange={(evento) => cambiar('stock', evento.target.value)} />
      </label>
      <label>
        Categoría
        <input required value={campos.categoria} onChange={(evento) => cambiar('categoria', evento.target.value)} />
      </label>
      {alta.estado === 'error' && <p role="alert">{alta.error}</p>}
      {alta.estado === 'creado' && alta.creado && <p role="status">Se publicó «{alta.creado.nombre}».</p>}
      <button type="submit" disabled={ocupado}>{ocupado ? 'Publicando…' : 'Publicar'}</button>
    </form>
  );
}
