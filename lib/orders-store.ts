import type { Order } from "./types";
import { seedDemoData } from "./seed";

const globalKey = Symbol.for("souk.orders-store");
type GlobalWithStore = typeof globalThis & { [globalKey]?: Map<string, Order> };
const g = globalThis as GlobalWithStore;

if (!g[globalKey]) {
  g[globalKey] = new Map();
  seedDemoData(g[globalKey]!);
}

const orders: Map<string, Order> = g[globalKey]!;

export function listOrders(): Order[] {
  return Array.from(orders.values()).sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
}

export function getOrder(id: string): Order | undefined {
  return orders.get(id);
}

export function saveOrder(order: Order): Order {
  orders.set(order.id, order);
  return order;
}

export function createPendingOrder(description: string, totalMinor: number): Order {
  const order: Order = {
    id: `ord_${Math.random().toString(36).slice(2, 10)}`,
    description,
    totalMinor,
    currency: "MAD",
    status: "pending",
    legs: [],
    createdAt: new Date().toISOString(),
  };
  orders.set(order.id, order);
  return order;
}

export function resetOrdersStore(): void {
  orders.clear();
  seedDemoData(orders);
}
