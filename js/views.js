// Pure rendering functions: data in, HTML string out
import { money, esc } from "./ui.js";

export const LOW_STOCK = 5;
export const ORDER_STATUSES = ["Pending", "Processing", "Delivered", "Cancelled"];
const STOCK_LABELS = { in: "In stock", low: "Low stock", out: "Out of stock", unavailable: "Unavailable" };

export const orderTotal = (order) => order.items.reduce((sum, item) => sum + item.price * item.qty, 0);
export const formatDate = (iso) => new Date(iso).toLocaleDateString("en-GB");

export function stockStatus(p) {
  if (!p.available) return "unavailable";
  if (p.quantity === 0) return "out";
  return p.quantity < LOW_STOCK ? "low" : "in";
}

export function statsHtml(products, orders) {
  const sales = orders.filter((o) => o.status !== "Cancelled").reduce((sum, o) => sum + orderTotal(o), 0);
  const lowStock = products.filter((p) => p.available && p.quantity < LOW_STOCK).length;
  const cards = [["Total Products", products.length], ["Total Orders", orders.length], ["Total Sales", money(sales)], ["Low Stock Items", lowStock]];
  return cards.map(([label, value]) => `<article class="stat"><span>${label}</span><strong>${value}</strong></article>`).join("");
}

export function chartHtml(orders) {
  const days = [...Array(7)].map((_, i) => new Date(Date.now() - (6 - i) * 86400000).toISOString().slice(0, 10));
  const sales = days.map((day) =>
    orders.filter((o) => o.status !== "Cancelled" && o.date.slice(0, 10) === day).reduce((sum, o) => sum + orderTotal(o), 0)
  );
  const max = Math.max(...sales, 1);
  return days.map((day, i) => `
    <div class="bar-col">
      <small>${money(sales[i])}</small>
      <div class="bar-area"><div class="bar" style="height:${(sales[i] / max) * 100}%"></div></div>
      <small>${new Date(day).toLocaleDateString("en", { weekday: "short", timeZone: "UTC" })}</small>
    </div>`).join("");
}

const empty = (cols, text) => `<tr><td colspan="${cols}" class="empty">${text}</td></tr>`;
const orderBadge = (status) => `<span class="badge ${status.toLowerCase()}">${status}</span>`;

export const recentRowsHtml = (orders) =>
  orders.length
    ? orders.map((o) => `<tr><td>#${o.id}</td><td>${esc(o.customer)}</td><td>${formatDate(o.date)}</td><td>${money(orderTotal(o))}</td><td>${orderBadge(o.status)}</td></tr>`).join("")
    : empty(5, "No orders yet.");

export const productRowsHtml = (products) =>
  products.length
    ? products.map((p) => {
        const status = stockStatus(p);
        return `<tr>
          <td><div class="pimg">${p.image ? `<img src="${esc(p.image)}" alt="" onerror="this.hidden=true">` : ""}<span>${esc(p.name[0].toUpperCase())}</span></div></td>
          <td>${esc(p.name)}</td><td>${esc(p.category)}</td><td>${money(p.price)}</td><td>${p.quantity}</td>
          <td><span class="badge ${status}">${STOCK_LABELS[status]}</span></td>
          <td class="actions">
            <button class="btn btn--ghost btn--sm" data-action="edit" data-id="${p.id}">Edit</button>
            <button class="btn btn--danger btn--sm" data-action="delete" data-id="${p.id}">Delete</button>
          </td></tr>`;
      }).join("")
    : empty(7, "No products match your filters.");

export const orderRowsHtml = (orders) =>
  orders.length
    ? orders.map((o) => `<tr>
        <td>#${o.id}</td><td>${esc(o.customer)}</td><td>${formatDate(o.date)}</td><td>${money(orderTotal(o))}</td>
        <td><select class="status-select" data-id="${o.id}" aria-label="Status of order ${o.id}">
          ${ORDER_STATUSES.map((s) => `<option ${s === o.status ? "selected" : ""}>${s}</option>`).join("")}
        </select></td>
        <td><button class="btn btn--ghost btn--sm" data-action="details" data-id="${o.id}">View</button></td></tr>`).join("")
    : empty(6, "No orders found.");

export const orderDetailsHtml = (o) => `
  <h2>Order #${o.id} ${orderBadge(o.status)}</h2>
  <p class="muted">${esc(o.customer)} &middot; ${esc(o.email)} &middot; ${formatDate(o.date)}</p>
  <ul class="items">
    ${o.items.map((i) => `<li><span>${esc(i.name)} &times; ${i.qty}</span><span>${money(i.price * i.qty)}</span></li>`).join("")}
    <li class="grand"><span>Total</span><span>${money(orderTotal(o))}</span></li>
  </ul>`;

export function validateProduct(d) {
  const errors = {};
  if (d.name.trim().length < 3) errors.name = "Name must be at least 3 characters.";
  if (d.image.trim() && !/^https?:\/\/\S+$/i.test(d.image.trim())) errors.image = "Enter a valid image URL (http or https).";
  if (!(Number(d.price) > 0)) errors.price = "Price must be greater than 0.";
  if (!d.category.trim()) errors.category = "Category is required.";
  if (String(d.quantity).trim() === "" || !Number.isInteger(Number(d.quantity)) || Number(d.quantity) < 0) {
    errors.quantity = "Quantity must be a whole number (0 or more).";
  }
  return errors;
}
