"use strict";
console.log(document);
/* =====================================================================
   PRODUCT CATALOG EXPLORER
   Sections:  1. Config & state   2. DOM references   3. Helpers
              4. API layer        5. Loaders          6. Renderers
              7. Actions (CRUD)   8. Event listeners  9. Start
   ===================================================================== */

/* ---------- 1. CONFIG & STATE ---------- */
const BASE_URL = "https://dummyjson.com/products";
const PER_PAGE = 12;

// One object that holds everything the UI depends on.
// Rule: change state first, then call loadProducts() to redraw.
const state = {
  search: "",
  category: "",   // "" means All categories
  sort: "",       // e.g. "price-asc"
  page: 1,
  total: 0,
  categories: [], // list of category slugs from the API
};

// Used to ignore outdated responses (see loadProducts).
let latestRequestId = 0;

/* ---------- 2. DOM REFERENCES ---------- */
const $ = (id) => document.getElementById(id);

const searchInput    = $("searchInput");
const categorySelect = $("categorySelect");
const sortSelect     = $("sortSelect"); 
const grid           = $("grid");
const statsBox       = $("stats");
const loader         = $("loader");
const emptyState     = $("emptyState");
const errorBox       = $("errorBox");
const errorText      = $("errorText");
const messageArea    = $("messageArea");
const prevBtn        = $("prevBtn");
const nextBtn        = $("nextBtn");
const pageLabel      = $("pageLabel");
const detailsDialog  = $("detailsDialog");
const detailsBody    = $("detailsBody");
const formDialog     = $("formDialog");
const productForm    = $("productForm");
const formTitle      = $("formTitle");
const formCategory   = $("formCategory");

/* ---------- 3. HELPERS ---------- */

// Debounce: returns a new function that waits `delay` ms after the LAST call.
// Typing "phone" fires 5 keystrokes, but only ONE API call (300 ms after the last).
function debounce(fn, delay) {
  let timerId;
  return (...args) => {
    clearTimeout(timerId);                       // cancel the previous pending call
    timerId = setTimeout(() => fn(...args), delay);
  };
}

// Never put API text into innerHTML directly (could contain HTML/scripts).
function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const money = (n) => "$" + Number(n).toFixed(2);

// "mens-shirts" -> "Mens Shirts"
const prettify = (slug) =>
  slug.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

// price after discount: 100 with 20% off -> 80
const finalPrice = (price, discount) => price * (1 - discount / 100);

/* ---------- 4. API LAYER ---------- */

// One function for ALL requests, so loading/error logic lives in one place.
// IMPORTANT: fetch() only rejects on NETWORK failure. A 404 or 500 still
// "succeeds", so we must check response.ok ourselves and throw.
async function request(url, options) {
  let response;
  try {
    response = await fetch(url, options);
  } catch (networkError) {
    throw new Error("Network error: could not reach the server. Check your internet connection.");
  }

  if (!response.ok) {
    let detail = "";
    try {
      const body = await response.json();   // DummyJSON sends { message: "..." }
      detail = body.message || "";
    } catch { /* body wasn't JSON, ignore */ }
    throw new Error(`HTTP ${response.status} ${response.statusText} - ${detail || "Request failed"}`);
  }
  return response.json();
}

// Builds the list URL from the current state.
// DummyJSON has 3 different endpoints, we pick one:
//   /products/search?q=...      (search)
//   /products/category/<slug>   (category)
//   /products                   (everything)
// NOTE: the API cannot combine search + category in one call, so the UI
// treats them as mutually exclusive (picking one clears the other).
function buildListUrl({ limit, skip, select }) {
  let url;
  const params = new URLSearchParams();

  if (state.search) {
    url = `${BASE_URL}/search`;
    params.set("q", state.search);
  } else if (state.category) {
    url = `${BASE_URL}/category/${encodeURIComponent(state.category)}`;
  } else {
    url = BASE_URL;
  }

  params.set("limit", limit);
  params.set("skip", skip);
  if (select) params.set("select", select);

  if (state.sort) {
    const [sortBy, order] = state.sort.split("-");
    params.set("sortBy", sortBy);
    params.set("order", order);
  }
  return `${url}?${params.toString()}`;
}

/* ---------- 5. LOADERS ---------- */

async function loadCategories() {
  try {
    const slugs = await request(`${BASE_URL}/category-list`);
    state.categories = slugs;

    for (const slug of slugs) {
      categorySelect.insertAdjacentHTML(
        "beforeend", `<option value="${escapeHtml(slug)}">${escapeHtml(prettify(slug))}</option>`);
      formCategory.insertAdjacentHTML(
        "beforeend", `<option value="${escapeHtml(slug)}">${escapeHtml(prettify(slug))}</option>`);
    }
  } catch (err) {
    showError("Could not load categories. " + err.message);
  }
}

async function loadProducts() {
  const requestId = ++latestRequestId;   // number this request
  showLoading(true);
  hideError();

  try {
    const skip = (state.page - 1) * PER_PAGE;

    // Two requests in parallel (Promise.all):
    //  1) the current page (12 products, full data) -> the grid
    //  2) ALL matching products, only price+rating+title -> accurate stats
    // limit=0 means "no limit" in DummyJSON.
    const [pageData, allData] = await Promise.all([
      request(buildListUrl({ limit: PER_PAGE, skip })),
      request(buildListUrl({ limit: 0, skip: 0, select: "title,price,rating" })),
    ]);

    // If the user already triggered a newer request, drop this stale answer.
    if (requestId !== latestRequestId) return;

    state.total = pageData.total;
    renderGrid(pageData.products);
    renderStats(allData.products);
    renderPagination();
  } catch (err) {
    if (requestId !== latestRequestId) return;
    grid.innerHTML = "";
    statsBox.innerHTML = "";
    showError(err.message);
  } finally {
    // finally ALWAYS runs, so the loader can never get stuck.
    if (requestId === latestRequestId) showLoading(false);
  }
}

/* ---------- 6. RENDERERS ---------- */

function renderGrid(products) {
  emptyState.classList.toggle("hidden", products.length > 0);

  grid.innerHTML = products.map((p) => `
    <article class="card" data-id="${p.id}">
      ${p.availabilityStatus === "Low Stock" ? '<span class="badge">Low Stock</span>' : ""}
      <img src="${escapeHtml(p.thumbnail)}" alt="${escapeHtml(p.title)}" loading="lazy" />
      <h3>${escapeHtml(p.title)}</h3>
      <span class="muted">${escapeHtml(p.brand || "No brand")} &middot; ${escapeHtml(prettify(p.category))}</span>
      <div>
        <span class="old-price">${money(p.price)}</span>
        <span class="discount">-${p.discountPercentage}%</span>
      </div>
      <div class="final-price">${money(finalPrice(p.price, p.discountPercentage))}</div>
      <span class="muted">&#9733; ${p.rating}</span>
      <div class="card-actions">
        <button class="btn" data-action="edit" data-id="${p.id}">Edit</button>
        <button class="btn danger" data-action="delete" data-id="${p.id}">Delete</button>
      </div>
    </article>
  `).join("");
}

function renderStats(products) {
  if (products.length === 0) {
    statsBox.innerHTML = "";
    return;
  }
  const count = products.length;
  const avgPrice  = products.reduce((sum, p) => sum + p.price, 0) / count;
  const avgRating = products.reduce((sum, p) => sum + p.rating, 0) / count;
  const cheapest  = products.reduce((min, p) => (p.price < min.price ? p : min));

  statsBox.innerHTML = `
    <div class="stat"><small>Products</small><strong>${count}</strong></div>
    <div class="stat"><small>Average price</small><strong>${money(avgPrice)}</strong></div>
    <div class="stat"><small>Average rating</small><strong>${avgRating.toFixed(2)}</strong></div>
    <div class="stat"><small>Cheapest</small><strong>${escapeHtml(cheapest.title)} (${money(cheapest.price)})</strong></div>
  `;
}

function renderPagination() {
  const totalPages = Math.max(1, Math.ceil(state.total / PER_PAGE));
  pageLabel.textContent = `Page ${state.page} of ${totalPages}`;
  prevBtn.disabled = state.page <= 1;
  nextBtn.disabled = state.page >= totalPages;
}

function showLoading(isLoading) {
  loader.classList.toggle("hidden", !isLoading);
  if (isLoading) {
    emptyState.classList.add("hidden");
  }
}

function showError(message) {
  errorText.textContent = message;
  errorBox.classList.remove("hidden");
}
function hideError() {
  errorBox.classList.add("hidden");
}

// Shows what the API sent back for add/edit/delete.
function showMessage(title, data) {
  messageArea.innerHTML =
    `<strong>${escapeHtml(title)}</strong><pre>${escapeHtml(JSON.stringify(data, null, 2))}</pre>`;
  messageArea.classList.remove("hidden");
}

/* ---------- Details modal (REQ 6) ---------- */

async function openDetails(id) {
  detailsBody.innerHTML = '<div class="loader">Loading...</div>';
  detailsDialog.showModal();

  try {
    // Fetching by id (instead of reusing list data) shows the real
    // error path: products/99999 -> "HTTP 404 Not Found - Product with id '99999' not found"
    const p = await request(`${BASE_URL}/${id}`);

    const reviews = (p.reviews || []).map((r) => `
      <div class="review">
        <strong>${escapeHtml(r.reviewerName)}</strong> &#9733; ${r.rating}
        <span class="muted"> &middot; ${new Date(r.date).toLocaleDateString()}</span>
        <div>${escapeHtml(r.comment)}</div>
      </div>`).join("");

    detailsBody.innerHTML = `
      <img class="details-img" src="${escapeHtml(p.thumbnail)}" alt="${escapeHtml(p.title)}" />
      <h2>${escapeHtml(p.title)}</h2>
      <p>${escapeHtml(p.description)}</p>
      <ul class="details-list">
        <li><b>Dimensions:</b> ${p.dimensions.width} x ${p.dimensions.height} x ${p.dimensions.depth}</li>
        <li><b>Warranty:</b> ${escapeHtml(p.warrantyInformation)}</li>
        <li><b>Shipping:</b> ${escapeHtml(p.shippingInformation)}</li>
        <li><b>Return policy:</b> ${escapeHtml(p.returnPolicy)}</li>
      </ul>
      <h3>Reviews (${(p.reviews || []).length})</h3>
      ${reviews || '<p class="muted">No reviews yet.</p>'}
    `;
  } catch (err) {
    // The modal never stays stuck on "Loading...": we replace it with the error.
    detailsBody.innerHTML = `<div class="error" role="alert">${escapeHtml(err.message)}</div>`;
  }
}

/* ---------- 7. ACTIONS: ADD / EDIT / DELETE (REQ 8) ----------
   WHY DOESN'T THE CHANGE PERSIST AFTER RELOADING THE LIST?
   DummyJSON is a fake/demo API. POST, PUT and DELETE requests are only
   SIMULATED: the server replies as if the change happened (it even returns
   a new id or isDeleted: true) but it never writes anything to its database.
   So when we call loadProducts() again, the server returns the original,
   unchanged data. In a real backend, the server would save the change.
   --------------------------------------------------------------------- */

let editingId = null; // null = adding, a number = editing that product

function openForm(product) {
  editingId = product ? product.id : null;
  formTitle.textContent = product ? `Edit product #${product.id}` : "Add product";
  productForm.reset();
  if (product) {
    productForm.title.value = product.title;
    productForm.price.value = product.price;
    productForm.category.value = product.category;
  }
  formDialog.showModal();
}

async function submitForm(event) {
  event.preventDefault();   // stop the browser from reloading the page
  const payload = {
    title: productForm.title.value.trim(),
    price: Number(productForm.price.value),
    category: productForm.category.value,
  };

  try {
    let result;
    if (editingId === null) {
      result = await request(`${BASE_URL}/add`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      showMessage("Product added (simulated, response from API):", result);
    } else {
      result = await request(`${BASE_URL}/${editingId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      showMessage(`Product #${editingId} updated (simulated, response from API):`, result);
    }
    formDialog.close();
  } catch (err) {
    showMessage("Request failed:", { error: err.message });
  }
}

async function deleteProduct(id) {
  if (!confirm(`Delete product #${id}?`)) return;
  try {
    const result = await request(`${BASE_URL}/${id}`, { method: "DELETE" });
    showMessage(`Product #${id} deleted (simulated, response from API):`, result);
  } catch (err) {
    showMessage("Delete failed:", { error: err.message });
  }
}

// Edit needs the product's current values, so we fetch it first.
async function startEdit(id) {
  try {
    const product = await request(`${BASE_URL}/${id}`);
    openForm(product);
  } catch (err) {
    showMessage("Could not load product to edit:", { error: err.message });
  }
}

/* ---------- 8. EVENT LISTENERS ---------- */

// Search (debounced 300 ms). Typing a search clears the category (see buildListUrl).
searchInput.addEventListener("input", debounce(() => {
  state.search = searchInput.value.trim();
  if (state.search) {
    state.category = "";
    categorySelect.value = "";
  }
  state.page = 1;           // always go back to page 1 when filters change
  loadProducts();
}, 300));

categorySelect.addEventListener("change", () => {
  state.category = categorySelect.value;
  if (state.category) {
    state.search = "";
    searchInput.value = "";
  }
  state.page = 1;
  loadProducts();
});

sortSelect.addEventListener("change", () => {
  state.sort = sortSelect.value;
  state.page = 1;
  loadProducts();
});

prevBtn.addEventListener("click", () => { state.page--; loadProducts(); });
nextBtn.addEventListener("click", () => { state.page++; loadProducts(); });
$("retryBtn").addEventListener("click", loadProducts);
$("addBtn").addEventListener("click", () => openForm(null));
productForm.addEventListener("submit", submitForm);

// EVENT DELEGATION: one listener on the grid handles clicks for ALL cards,
// including cards created later by renderGrid(). Much better than adding
// a listener to every button.
grid.addEventListener("click", (event) => {
  const actionBtn = event.target.closest("[data-action]");
  if (actionBtn) {
    const id = Number(actionBtn.dataset.id);
    if (actionBtn.dataset.action === "edit") startEdit(id);
    if (actionBtn.dataset.action === "delete") deleteProduct(id);
    return;                                  // don't also open the details modal
  }
  const card = event.target.closest(".card");
  if (card) openDetails(card.dataset.id);
});

// Close buttons for both dialogs (data-close holds the dialog's id).
document.querySelectorAll("[data-close]").forEach((btn) => {
  btn.addEventListener("click", () => $(btn.dataset.close).close());
});

/* ---------- 9. START ---------- */
loadCategories();
loadProducts();
