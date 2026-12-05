export type Producto = {
  id: number;
  nombre: string;
  precio: number;
  stock: number;
  categoria: string;
};

export type Usuario =
  | { id: number; email: string; rol: 'cooperativa'; cooperativaId: number }
  | { id: number; email: string; rol: 'comprador'; cooperativaId: null };
