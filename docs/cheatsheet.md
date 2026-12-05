# Cheatsheet · Feria Andina con IA

## Los cinco prompts o skills más usados

Las skills completas están en `.agents/skills/`, cada una con su evidencia de uso.

| Skill | Cuándo | Pedido base |
|---|---|---|
| `implementar-historia` | Cada issue HU-xx, PR #18 a #24 | «Implementá #N en su rama. OpenAPI primero, autorización de sesión reutilizada, pruebas con dos cooperativas, `npm run check` y `Refs #N`.» |
| `entregar-bundle` | Cada entrega de HU-01 a T-10, porque el push da 403 | «Si el push sigue dando 403, adjuntá el bundle con el commit final.» |
| `disenar-antes-de-codificar` | HU-01 y HU-02 | «Devolveme el diseño en el chat, sin editar archivos: OpenAPI, casos de prueba y qué queda para después.» |
| `verificacion-final` | T-10 | «Verificá la instalación limpia con el README, el recorrido en el navegador y la compra concurrente. Separá lo verificado de lo pendiente.» |
| `describir-pr` | PR #3 del Módulo 5 y formato de los PR del Módulo 6 | `/describir-pr` en Copilot: qué cambia, por qué, cómo probarlo y riesgos. |

## Comandos del proyecto (PowerShell)

| Para | Comando |
|---|---|
| Instalar dependencias | `npm.cmd ci`, `npm.cmd --prefix api ci` y `npm.cmd --prefix web ci` |
| Lint y tests, igual que en CI | `npm.cmd run check`, con `$env:DATABASE_URL_TEST` apuntando a `feria_andina_test` |
| Aplicar el esquema, en orden | `productos.sql`, `pedidos.sql`, `usuarios.sql`, `productos-baja.sql`, `pedidos-comprador.sql` y `pedidos-estados.sql` (en `api/sql/`) |
| Crear una cuenta | `npm.cmd --prefix api run crear-usuario -- --email <email> --rol cooperativa --cooperativa 3` o `--rol comprador`. La clave se pide oculta |
| Levantar la API | `$env:DATABASE_URL = …`, `$env:PORT = '3000'`, `npm.cmd --prefix api run build` y `npm.cmd --prefix api start` |
| Levantar la web | `npm.cmd --prefix web run dev -- --host 127.0.0.1` |
| Importar un bundle | `git fetch C:\ruta\archivo.bundle "refs/heads/<rama>:refs/heads/<rama>"` y `git push -u origin <rama>` |

## Reglas de AGENTS.md

- El frontend va en `web/` (React, TypeScript y Redux Toolkit) y el backend en `api/` (Node.js, Express y PostgreSQL).
- `npm install` se corre en la carpeta que tiene el `package.json`. Hay que usar `npm test` y `npm run lint`.
- TypeScript estricto, sin `any` y con nombres del dominio en español.
- No leer ni editar `.env`, no agregar dependencias sin avisar y no reorganizar carpetas.
- Acuerdo del plan: Devin propone e implementa, pero no aprueba, no fusiona ni cierra issues.

## Errores típicos que encontramos

| Error | Dónde | Cómo se evita |
|---|---|---|
| `npm.ps1` bloqueado en PowerShell | M1 | Usar `npm.cmd` |
| Dependencia con vulnerabilidades al instalar | M3, Vitest | Revisar `npm audit` antes de aceptar código generado |
| Precio validado con tolerancia de punto flotante | HU-03, PR #18 | Probar valores límite reales (`0.000000001` y `9999999999.03`) en integración |
| Avisos de una cuenta visibles para la siguiente en la misma pestaña | T-10, PR #25 | Reiniciar el estado de Redux al iniciar, cerrar o vencer la sesión, y probar el cambio de cuenta en el navegador |
| Sumar stock leyendo en la web y escribiendo el total | HU-04, diseño | Hacer la suma relativa en un solo `UPDATE` en la API |
| Comando que lee la clave por tubería pierde la repetición | HU-01, `crear-usuario` | Probar el comando real, no solo sus funciones |
| `Authorization: Bearer` sin comillas en el YAML | HU-01, OpenAPI | Pasar Redocly lint después de editar el contrato |
| La hora con `Intl` cambia de formato según el entorno | HU-08 | Fijar `hourCycle: 'h23'` y la zona horaria |
| Redocly marca `security-defined` en `GET /productos` | OpenAPI | Es público a propósito. No es un error nuevo |

## Cuándo conviene revisar sin IA

- **Permisos y aislamiento:** quién puede ver o modificar qué. La IA cubre los casos que conoce, pero el defecto de avisos entre cuentas apareció recién en el navegador.
- **Dinero y redondeo:** precios, importes y validaciones numéricas. El error de `esPrecio` lo encontró la revisión humana.
- **Migraciones sobre datos reales:** antes de aplicarlas en una base con datos, revisar el SQL y tener un respaldo.
- **Concurrencia y stock:** confirmar que la operación es atómica, no solo que pasa una prueba.
- **Criterios de aceptación y merge:** marcar criterios, cerrar issues y fusionar son decisiones humanas.
- **Secretos y `.env`:** nunca delegarlos.
- **Cambios de alcance:** decidir si van en la misma rama, como pasó con «Agregar stock» en #8.
