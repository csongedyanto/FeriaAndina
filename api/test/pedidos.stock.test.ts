import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hayStockSuficiente, sumarCantidades } from '../src/pedidos/pedidos.stock.js';

test('acepta un pedido por exactamente el stock disponible', () => {
  const cantidades = sumarCantidades([{ productoId: 1, cantidad: 2 }]);

  assert.equal(hayStockSuficiente(cantidades, [{ id: 1, stock: 2 }]), false);
});

test('rechaza un pedido por una unidad más que el stock', () => {
  const cantidades = sumarCantidades([{ productoId: 1, cantidad: 3 }]);

  assert.equal(hayStockSuficiente(cantidades, [{ id: 1, stock: 2 }]), false);
});

test('rechaza una unidad cuando el stock es cero', () => {
  const cantidades = sumarCantidades([{ productoId: 1, cantidad: 1 }]);

  assert.equal(hayStockSuficiente(cantidades, [{ id: 1, stock: 0 }]), false);
});

test('suma las cantidades de un producto repetido antes de comparar el stock', () => {
  const cantidades = sumarCantidades([
    { productoId: 1, cantidad: 1 },
    { productoId: 1, cantidad: 2 },
  ]);

  assert.equal(cantidades.get(1), 3);
  assert.equal(hayStockSuficiente(cantidades, [{ id: 1, stock: 2 }]), false);
});