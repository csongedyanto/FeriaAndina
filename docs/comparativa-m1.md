\# Comparativa M1 · calcularTotal



**## Herramientas usadas**



\- Herramienta A: Antigravity (`m1-antigravity`).

\- Herramienta B: Cursor (`m1-cursor`).



Usé el mismo prompt de Alkemy en ambas ramas.



**## Comparación**

|CRITERIO|ANTIGRAVITY|CURSOR|
|-|-|-|
|Tiempo hasta una versión aceptable|Aproximadamente 4 minutos. La primera propuesta tardó 2 minutos y la configuración y ejecución de los tests tomó otros 2.|Aproximadamente 1,29|
|Correcciones necesarias|Autoricé instalar Vitest y pedí configurar npm test para poder ejecutar las pruebas.|ara repetir las pruebas en PowerShell, tuve que cambiar el comando a npm.cmd porque npm.ps1 estaba bloqueado.|
|Tests (¿pasan? ¿cubren casos borde?)|Vitest mostró 3 de 3 aprobados. Se probó carrito vacío, producto con descuento y cantidad negativa.|Cursor reportó 3 de 3 aprobados para esos mismos casos. El test con descuento también comprobó el redondeo de 16.9915 a 16.99|
|Fidelidad a AGENTS.md|Avisó antes de instalar Vitest y esperó mi autorización.|Instaló Vitest y lo informó recién en el resumen final. La regla pedía avisar antes.|

**ANTIGRAVITY**

**Salida completa de npm test:**                                                              

> feria-andina-web@1.0.0 test

> vitest run

&#x20;RUN  v5.1.2 C:/Users/cenga/Documents/FeriaAndina/web

&#x20;✓ src/carrito/calcularTotal.test.ts (3 tests) 6ms

&#x20;Test Files  1 passed (1)

&#x20;     Tests  3 passed (3)

&#x20;  Start at  15:50:37

&#x20;  Duration  342ms (transform 57%, import 27%, worker 10%, tests 5%)

**CURSOR** 

**Salida completa de npm test:**

&#x20;✓ src/carrito/calcularTotal.test.ts (3 tests) 4ms

&#x20;  ✓ calcularTotal > devuelve 0 cuando el carrito está vacío 1ms

&#x20;  ✓ calcularTotal > aplica el descuento de un producto y redondea a 2 decimales 0ms

&#x20;  ✓ calcularTotal > lanza un error cuando la cantidad es negativa 1ms



&#x20;Test Files  1 passed (1)

&#x20;     Tests  3 passed (3)

&#x20;  Start at  16:05:56

&#x20;  Duration  814ms (transform 137ms, setup 0ms, collect 124ms, tests 4ms, environment 0ms, prepare 311ms)



**## Qué acepté, qué corregí y por qué**



Acepté el cálculo del descuento y la validación de cantidades negativas porque

coinciden con la consigna y están cubiertos por los tests. En Antigravity pedí

configurar Vitest para poder comprobar el resultado. En Cursor, el ajuste

identificado fue usar `npm.cmd` para ejecutar las pruebas desde PowerShell.



**## Un caso borde que el prompt no contemplaba**



La consigna indica que el descuento va de 0 a 1, pero deja sin definir qué

hacer si se recibe un valor fuera de ese rango. Por ejemplo, un descuento de

`1.5` aplicado a un producto de 100 daría un importe de -50. Rechazaría ese

valor con un error y agregaría un test para comprobarlo.



**## Para qué tarea usaría cada herramienta**



Usaría Antigravity para cambios que quiero revisar por etapas, como incorporar una librería o configurar las pruebas de un proyecto. En esta práctica pude decidir si instalaba Vitest antes de que lo agregara.



Usaría Cursor para cambios puntuales con un resultado fácil de verificar, como ajustar el cálculo del carrito y agregar una prueba de redondeo. En esta práctica eligió un ejemplo que comprobaba el descuento y el redondeo en el mismo test. Antes de aceptar los cambios, revisaría los archivos de configuración que modificó

