// General UI helpers: shortcuts, toast, theme, dialogs and pagination
export const $ = (id) => document.getElementById(id);
export const money = (n) => `$${Number(n).toFixed(2)}`;
export const esc = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function toast(message, type = "success") {
  const el = $("toast");
  el.textContent = message;
  el.className = `toast show ${type}`;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 2500);
}

export function showErrors(form, errors) {
  form.querySelectorAll(".error").forEach((el) => {
    el.textContent = errors[el.dataset.for] ?? "";
  });
}

export function confirmAction(message) {
  return new Promise((resolve) => {
    const dialog = $("confirmDialog");
    $("confirmText").textContent = message;
    dialog.returnValue = "";
    dialog.addEventListener("close", () => resolve(dialog.returnValue === "yes"), { once: true });
    dialog.showModal();
  });
}

export function paginate(list, page, size = 6) {
  const pages = Math.max(1, Math.ceil(list.length / size));
  const current = Math.min(Math.max(page, 1), pages);
  return { items: list.slice((current - 1) * size, current * size), page: current, pages };
}

export const pagerHtml = ({ page, pages }) =>
  pages > 1
    ? `<button class="btn btn--ghost btn--sm" data-page="${page - 1}" ${page === 1 ? "disabled" : ""}>Previous</button>
       <span>Page ${page} of ${pages}</span>
       <button class="btn btn--ghost btn--sm" data-page="${page + 1}" ${page === pages ? "disabled" : ""}>Next</button>`
    : "";

export function initTheme() {
  const saved = localStorage.getItem("dafa-theme");
  const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = saved ?? (dark ? "dark" : "light");
}

export function toggleTheme() {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  localStorage.setItem("dafa-theme", next);
}
