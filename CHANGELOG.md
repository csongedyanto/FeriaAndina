# Changelog

Los cambios importantes de Feria Andina se documentan en este archivo.
El formato sigue Keep a Changelog y el proyecto usa Semantic Versioning.

## [Unreleased]

## [1.1.0] - 2026-12-04

### Added

- Creación de pedidos con validación de stock y actualización en PostgreSQL.
- Pruebas unitarias de stock y pruebas de integración para pedidos.
- Documentación OpenAPI para productos y pedidos.
- Comando `check` y workflow de CI para ejecutar lint y tests.
- Comando de Copilot `/describir-pr` para preparar la descripción del PR.

### Changed

- README con instrucciones de instalación verificadas desde un clon limpio.

### Fixed

- El registro de errores de la API dejó de incluir el detalle interno de las excepciones.