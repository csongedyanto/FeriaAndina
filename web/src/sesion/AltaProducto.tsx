import { useAppDispatch, useAppSelector } from '../hooks';
import { FormularioProducto } from './FormularioProducto';
import { publicarProducto } from './gestionSlice';

export function AltaProducto({ token, alPublicar }: { token: string; alPublicar: () => void }) {
  const dispatch = useAppDispatch();
  const alta = useAppSelector((state) => state.gestion.alta);

  return (
    <FormularioProducto
      titulo="Publicar producto"
      etiqueta="Publicar"
      etiquetaEnviando="Publicando…"
      ocupado={alta.estado === 'enviando'}
      error={alta.estado === 'error' ? alta.error : undefined}
      aviso={alta.estado === 'creado' && alta.creado ? `Se publicó «${alta.creado.nombre}».` : undefined}
      limpiarAlGuardar
      alEnviar={async (producto) => {
        const resultado = await dispatch(publicarProducto({ token, producto }));
        if (!publicarProducto.fulfilled.match(resultado)) return false;
        alPublicar();
        return true;
      }}
    />
  );
}
