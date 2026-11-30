import { describe, expect, it } from "vitest";
import { calcularTotal } from "./calcularTotal";

describe("calcularTotal", () => {
  it("devuelve 0 cuando el carrito está vacío", () => {
    expect(calcularTotal([])).toBe(0);
  });

  it("aplica el descuento de un producto y redondea a 2 decimales", () => {
    const total = calcularTotal([
      { precio: 19.99, cantidad: 1, descuento: 0.15 },
    ]);

    expect(total).toBe(16.99);
  });

  it("lanza un error cuando la cantidad es negativa", () => {
    expect(() => calcularTotal([{ precio: 50, cantidad: -1 }])).toThrowError(
      "Cantidad inválida",
    );
  });
});
