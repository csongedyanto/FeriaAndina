import { useRef, useState, type FormEvent } from 'react';
import estilos from '../catalogo/Catalogo.module.css';
import type { DatosProducto } from './gestionSlice';

export type CamposProducto = { nombre: string; precio: string; stock: string; categoria: string };

export const CAMPOS_VACIOS: CamposProducto = { nombre: '', precio: '', stock: '', categoria: '' };

function aNumero(valor: string): number | null {
  return valor.trim() === '' ? null : Number(valor);
}

type Propiedades = {
  titulo: string;
  etiqueta: string;
  etiquetaEnviando: string;
  inicial?: CamposProducto;
  ocupado: boolean;
  error?: string;
  aviso?: string;
  limpiarAlGuardar?: boolean;
  alEnviar: (producto: DatosProducto) => Promise<boolean>;
  alCancelar?: () => void;
};

/** Formulario de alta y edición. Ignora los envíos mientras hay una solicitud en curso. */
export function FormularioProducto({
  titulo, etiqueta, etiquetaEnviando, inicial = CAMPOS_VACIOS, ocupado, error, aviso,
  limpiarAlGuardar = false, alEnviar, alCancelar,
}: Propiedades) {
  const [campos, setCampos] = useState(inicial);
  const enviando = useRef(false);

  function cambiar(campo: keyof CamposProducto, valor: string) {
    setCampos((actuales) => ({ ...actuales, [campo]: valor }));
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando.current) return;
    enviando.current = true;
    try {
      const guardado = await alEnviar({
        nombre: campos.nombre,
        precio: aNumero(campos.precio),
        stock: aNumero(campos.stock),
        categoria: campos.categoria,
      });
      if (guardado && limpiarAlGuardar) setCampos(CAMPOS_VACIOS);
    } finally {
      enviando.current = false;
    }
  }

  return (
    <form className={`${estilos.tarjeta} ${estilos.formulario}`} onSubmit={enviar} aria-label={titulo}>
      <h2>{titulo}</h2>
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
      {error && <p role="alert">{error}</p>}
      {aviso && <p role="status">{aviso}</p>}
      <button type="submit" disabled={ocupado}>{ocupado ? etiquetaEnviando : etiqueta}</button>
      {alCancelar && <button type="button" disabled={ocupado} onClick={alCancelar}>Cancelar</button>}
    </form>
  );
}
