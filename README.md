# Feria Andina

MVP para consultar el catálogo de una cooperativa y crear pedidos. El frontend usa React, TypeScript y Redux. La API usa Express y PostgreSQL.

## Requisitos

- Node.js 24 y npm.
- PostgreSQL en ejecución.
- Una cuenta de PostgreSQL que pueda crear bases y tablas.
- pgAdmin o un cliente SQL para ejecutar los scripts.

Los comandos de este README están escritos para PowerShell en Windows y se ejecutan desde la raíz del repositorio.

## Instalación

```powershell
npm.cmd --prefix api ci
npm.cmd --prefix web ci
```

## Base de desarrollo

1. Creá una base vacía llamada `feriaAndina`. Si ya existe en tu máquina, para un ensayo limpio podés crear `feria_andina_m5` y usar ese nombre en `DATABASE_URL`.
2. Abrí Query Tool en la base nueva y ejecutá, en este orden, `api/sql/productos.sql` y `api/sql/pedidos.sql`.
3. Cargá estos datos de demostración:

```sql
INSERT INTO cooperativas (id, nombre)
VALUES (3, 'Cooperativa de prueba');

INSERT INTO productos (cooperativa_id, nombre, precio, stock, categoria)
VALUES
    (3, 'Miel de los Valles', 3500, 2, 'Alimentos'),
    (3, 'Quinoa andina', 2800, 0, 'Alimentos');
```

## Iniciar la aplicación

`.env.example` muestra las variables que usa el proyecto. Configurá la conexión de desarrollo en PowerShell. Ajustá el usuario o el puerto si tu instalación usa otros valores.

```powershell
$clave = Read-Host 'Contraseña de PostgreSQL' -AsSecureString
$credencial = [System.Management.Automation.PSCredential]::new('postgres', $clave)
$claveCodificada = [Uri]::EscapeDataString($credencial.GetNetworkCredential().Password)
$baseDesarrollo = 'feriaAndina'
$env:DATABASE_URL = "postgresql://postgres:${claveCodificada}@127.0.0.1:5432/$baseDesarrollo"
$env:PORT = '3000'
```

En esa terminal, compilá e iniciá la API:

```powershell
npm.cmd --prefix api run build
npm.cmd --prefix api start
```

Dejá la API abierta. En otra terminal, desde la raíz del repositorio, iniciá el frontend:

```powershell
npm.cmd --prefix web run dev -- --host 127.0.0.1
```

Dejá las dos terminales abiertas y entrá a la dirección que Vite muestra junto a `Local:`. La pantalla carga el catálogo de la cooperativa `3`.

Si el catálogo muestra un error de conexión, abrí `http://127.0.0.1:3000/productos?cooperativaId=3` para comprobar que la API devuelve los productos.

## Ejecutar las pruebas

Creá una base vacía llamada `feria_andina_test`. La suite de integración crea sus propias tablas en un esquema temporal y lo elimina al terminar.

En una terminal con `$claveCodificada` ya configurada, ejecutá:

```powershell
$env:DATABASE_URL_TEST = "postgresql://postgres:${claveCodificada}@127.0.0.1:5432/feria_andina_test"
npm.cmd --prefix api test
npm.cmd --prefix web test
```

## Estructura

- `api/src/` contiene la API de productos y pedidos.
- `api/sql/` contiene los scripts de la base de desarrollo.
- `api/test/` contiene las pruebas unitarias y de integración de la API.
- `web/` contiene el catálogo y las pruebas del frontend.
- `docs/` contiene la documentación y las bitácoras de los módulos.