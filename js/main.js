import * as api from "./api.js";
import { $, toast, confirmAction, paginate, pagerHtml, showErrors, initTheme, toggleTheme } from "./ui.js";
import { statsHtml, chartHtml, recentRowsHtml, productRowsHtml, orderRowsHtml, orderDetailsHtml, orderTotal, stockStatus, validateProduct, formatDate } from "./views.js";

const ROUTES = ["dashboard", "products", "orders"];
const state = { products: [], orders: [], route: "dashboard", query: "", page: 1, category: "all", stock: "all", sort: "default", orderStatus: "all", ready: false };

/* ---------- Filtering and sorting ---------- */
function filteredProducts() {
  const list = state.products.filter((p) =>
    p.name.toLowerCase().includes(state.query) &&
    (state.category === "all" || p.category === state.category) &&
    (state.stock === "all" || stockStatus(p) === state.stock)
  );
  const sorters = {
    "price-asc": (a, b) => a.price - b.price,
    "price-desc": (a, b) => b.price - a.price,
    "qty-asc": (a, b) => a.quantity - b.quantity,
    "qty-desc": (a, b) => b.quantity - a.quantity
  };
  return state.sort in sorters ? list.sort(sorters[state.sort]) : list;
}

const sortedOrders = () => [...state.orders].sort((a, b) => new Date(b.date) - new Date(a.date));

function filteredOrders() {
  return sortedOrders().filter((o) =>
    (state.orderStatus === "all" || o.status === state.orderStatus) &&
    (o.customer.toLowerCase().includes(state.query) || String(o.id).includes(state.query))
  );
}

/* ---------- Rendering ---------- */
function renderDashboard() {
  $("stats").innerHTML = statsHtml(state.products, state.orders);
  $("chart").innerHTML = chartHtml(state.orders);
  $("recentOrders").innerHTML = recentRowsHtml(sortedOrders().slice(0, 5));
}

function renderProducts() {
  const categories = [...new Set(state.products.map((p) => p.category))].sort();
  if (state.category !== "all" && !categories.includes(state.category)) state.category = "all";
  $("categoryFilter").innerHTML = `<option value="all">All categories</option>` + categories.map((c) => `<option>${c}</option>`).join("");
  $("categoryFilter").value = state.category;
  $("categoryList").innerHTML = categories.map((c) => `<option value="${c}">`).join("");

  const { items, page, pages } = paginate(filteredProducts(), state.page);
  state.page = page;
  $("productRows").innerHTML = productRowsHtml(items);
  $("productPager").innerHTML = pagerHtml({ page, pages });
}

function renderOrders() {
  const { items, page, pages } = paginate(filteredOrders(), state.page);
  state.page = page;
  $("orderRows").innerHTML = orderRowsHtml(items);
  $("orderPager").innerHTML = pagerHtml({ page, pages });
}

const refresh = () => { renderDashboard(); renderProducts(); renderOrders(); };

async function reload() {
  [state.products, state.orders] = await Promise.all([api.getProducts(), api.getOrders()]);
  refresh();
}

/* ---------- Routing ---------- */
function route() {
  const name = location.hash.replace("#/", "");
  state.route = ROUTES.includes(name) ? name : "dashboard";
  state.query = "";
  state.page = 1;
  $("searchInput").value = "";
  $("searchInput").disabled = state.route === "dashboard";
  $("searchInput").placeholder = { dashboard: "Search is available in Products and Orders", products: "Search products by name...", orders: "Search orders by customer or number..." }[state.route];
  ROUTES.forEach((r) => {
    $(`view-${r}`).hidden = !state.ready || r !== state.route;
    document.querySelector(`[data-route="${r}"]`).classList.toggle("active", r === state.route);
  });
  if (window.matchMedia("(max-width: 900px)").matches) $("app").classList.add("sidebar-hidden");
  refresh();
}

/* ---------- Product CRUD ---------- */
function openProductForm(product) {
  const form = $("productForm");
  form.reset();
  showErrors(form, {});
  $("productTitle").textContent = product ? "Edit Product" : "Add Product";
  if (product) {
    form.elements.productId.value = product.id;
    form.elements.name.value = product.name;
    form.elements.image.value = product.image;
    form.elements.price.value = product.price;
    form.elements.quantity.value = product.quantity;
    form.elements.category.value = product.category;
    form.elements.available.value = product.available ? "yes" : "no";
  }
  $("productDialog").showModal();
}

async function removeProduct(id) {
  const product = state.products.find((p) => p.id === id);
  if (!(await confirmAction(`Delete "${product.name}"? This cannot be undone.`))) return;
  await api.deleteProduct(id);
  await reload();
  toast("Product deleted.");
}

$("productForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.target;
  const raw = Object.fromEntries(new FormData(form));
  const errors = validateProduct(raw);
  showErrors(form, errors);
  if (Object.keys(errors).length) return toast("Please fix the errors in the form.", "error");

  const data = { name: raw.name.trim(), image: raw.image.trim(), price: Number(raw.price), category: raw.category.trim(), quantity: Number(raw.quantity), available: raw.available === "yes" };
  try {
    if (raw.productId) await api.updateProduct(Number(raw.productId), data);
    else await api.createProduct(data);
    $("productDialog").close();
    await reload();
    toast(raw.productId ? "Product updated." : "Product added.");
  } catch (error) {
    console.error(error);
    toast("The operation failed. Please try again.", "error");
  }
});

/* ---------- Orders ---------- */
function exportCsv() {
  const rows = [["Order", "Customer", "Email", "Date", "Status", "Total"],
    ...sortedOrders().map((o) => [o.id, o.customer, o.email, formatDate(o.date), o.status, orderTotal(o).toFixed(2)])];
  const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  link.download = "orders.csv";
  link.click();
  URL.revokeObjectURL(link.href);
  toast("Orders exported to orders.csv.");
}

$("orderRows").addEventListener("change", async (event) => {
  const select = event.target.closest("select[data-id]");
  if (!select) return;
  try {
    await api.updateOrderStatus(Number(select.dataset.id), select.value);
    await reload();
    toast(`Order #${select.dataset.id} is now ${select.value}.`);
  } catch (error) {
    console.error(error);
    toast("Could not update the order status.", "error");
  }
});

/* ---------- Events ---------- */
const actions = {
  add: () => openProductForm(),
  edit: (id) => openProductForm(state.products.find((p) => p.id === id)),
  delete: removeProduct,
  details: (id) => { $("orderBody").innerHTML = orderDetailsHtml(state.orders.find((o) => o.id === id)); $("orderDialog").showModal(); },
  closeProduct: () => $("productDialog").close(),
  closeOrder: () => $("orderDialog").close(),
  export: exportCsv,
  retry: init,
  reset: async () => {
    if (!(await confirmAction("Restore the original demo data? Your changes will be lost."))) return;
    await api.resetDb();
    await reload();
    toast("Demo data restored.");
  }
};

document.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");
  if (button) {
    try {
      await actions[button.dataset.action](Number(button.dataset.id));
    } catch (error) {
      console.error(error);
      toast("Something went wrong. Please try again.", "error");
    }
    return;
  }
  const pageButton = event.target.closest("[data-page]");
  if (pageButton) {
    state.page = Number(pageButton.dataset.page);
    state.route === "products" ? renderProducts() : renderOrders();
  }
});

const onChange = (id, key) => $(id).addEventListener("change", (e) => { state[key] = e.target.value; state.page = 1; refresh(); });
onChange("categoryFilter", "category");
onChange("stockFilter", "stock");
onChange("sortProducts", "sort");
onChange("statusFilter", "orderStatus");

$("searchInput").addEventListener("input", (e) => { state.query = e.target.value.trim().toLowerCase(); state.page = 1; refresh(); });
$("themeToggle").addEventListener("click", toggleTheme);
$("menuToggle").addEventListener("click", () => {
  const hidden = $("app").classList.toggle("sidebar-hidden");
  $("menuToggle").setAttribute("aria-expanded", String(!hidden));
});
[$("productDialog"), $("orderDialog")].forEach((d) => d.addEventListener("click", (e) => e.target === d && d.close()));
window.addEventListener("hashchange", route);

/* ---------- Start ---------- */
async function init() {
  $("status").innerHTML = '<span class="spinner"></span> Loading dashboard...';
  try {
    await reload();
    state.ready = true;
    $("status").textContent = "";
    route();
  } catch (error) {
    console.error(error);
    $("status").innerHTML = '<p>Could not load the data. Please check that the project runs on a local server and try again.</p><button class="btn" data-action="retry">Try Again</button>';
  }
}

initTheme();
try { $("adminName").textContent = JSON.parse(localStorage.getItem("dafa-session"))?.name ?? "Admin (demo)"; } catch { $("adminName").textContent = "Admin (demo)"; }
init();
