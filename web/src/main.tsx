import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { Catalogo } from './catalogo/Catalogo';
import estilos from './catalogo/Catalogo.module.css';
import { crearStore } from './store';

const nodo = document.getElementById('root');
if (!nodo) throw new Error('No se encontró la raíz de la aplicación.');

const parametros = new URLSearchParams(window.location.search);
const cooperativaId = Number(parametros.get('cooperativaId') ?? '3');

createRoot(nodo).render(
  <StrictMode>
    <Provider store={crearStore()}>
      <main className={estilos.contenido}>
        <h1>Catálogo de productos</h1>
        <Catalogo cooperativaId={cooperativaId} />
      </main>
    </Provider>
  </StrictMode>,
);
