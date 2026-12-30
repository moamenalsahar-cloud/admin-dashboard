// Data layer: data/db.json is fetched once, then CRUD works on a LocalStorage copy
const DB_KEY = "dafa-admin-db";
const wait = (ms = 150) => new Promise((resolve) => setTimeout(resolve, ms));
let db = null; // in-memory cache, so the data is never fetched twice

const save = () => localStorage.setItem(DB_KEY, JSON.stringify(db));
const nextId = (list) => Math.max(0, ...list.map((item) => item.id)) + 1;

function readSaved() {
  try {
    return JSON.parse(localStorage.getItem(DB_KEY));
  } catch {
    return null;
  }
}

async function loadDb() {
  if (db) return db;
  db = readSaved();
  if (db) return db;

  const response = await fetch("data/db.json");
  if (!response.ok) throw new Error(`Could not load data/db.json (${response.status})`);
  const seed = await response.json();
  db = {
    products: seed.products,
    orders: seed.orders.map(({ daysAgo, ...order }) => ({
      ...order,
      date: new Date(Date.now() - daysAgo * 86400000).toISOString()
    }))
  };
  save();
  return db;
}

export async function resetDb() {
  localStorage.removeItem(DB_KEY);
  db = null;
  await loadDb();
}

export const getProducts = async () => (await loadDb()).products;
export const getOrders = async () => (await loadDb()).orders;

export async function createProduct(data) {
  await loadDb();
  await wait();
  const product = { id: nextId(db.products), ...data };
  db.products.push(product);
  save();
  return product;
}

export async function updateProduct(id, data) {
  await loadDb();
  await wait();
  const index = db.products.findIndex((p) => p.id === id);
  if (index === -1) throw new Error("Product not found");
  db.products[index] = { ...db.products[index], ...data };
  save();
  return db.products[index];
}

export async function deleteProduct(id) {
  await loadDb();
  await wait();
  db.products = db.products.filter((p) => p.id !== id);
  save();
}

export async function updateOrderStatus(id, status) {
  await loadDb();
  await wait();
  const order = db.orders.find((o) => o.id === id);
  if (!order) throw new Error("Order not found");
  order.status = status;
  save();
  return order;
}
