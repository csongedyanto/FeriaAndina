import { Pool } from 'pg';
import { crearApp } from './app.js';

const db = new Pool({ connectionString: process.env.DATABASE_URL });
const puerto = Number(process.env.PORT ?? 3000);

crearApp(db, db, db).listen(puerto, () => {
  console.log(`API de Feria Andina escuchando en el puerto ${puerto}`);
});