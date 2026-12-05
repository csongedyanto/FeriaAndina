---
name: entregar-bundle
description: Empaqueta ramas en un git bundle con instrucciones para importarlas sin cambiar los hashes. Usala cuando el agente no tiene permiso de push (403) o cuando una persona tiene que revisar antes de publicar.
---

1. Confirmá que la base (`origin/modulo6`) esté actualizada.
2. Creá el bundle solo con las ramas nuevas: `git bundle create <archivo>.bundle ^origin/modulo6 <rama1> <rama2> …`.
3. Verificalo con `git bundle verify` y `git bundle list-heads`.
4. Entregá una tabla con el issue, la rama, el commit, la rama previa y las pruebas ejecutadas.
5. Incluí los comandos de PowerShell para importarlo:

```powershell
git fetch origin modulo6
git bundle verify C:\ruta\a\archivo.bundle
git fetch C:\ruta\a\archivo.bundle "refs/heads/<rama>:refs/heads/<rama>"
git push -u origin <rama>
```

Si la rama ya existe en la copia local, antes de hacer el `fetch` cambiá a otra rama.

## Evidencia de uso real

- HU-01 a HU-03 (PR #16 a #18) y la cadena HU-04 a T-10 (PR #19 a #25). Los hashes publicados coinciden con los entregados, por ejemplo `b3a80c2` en el PR #25 y en la [corrida 47463580890](https://github.com/csongedyanto/FeriaAndina/actions/runs/47463580890).
