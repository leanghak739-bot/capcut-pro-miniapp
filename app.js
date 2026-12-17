const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
if (tg) tg.expand();

const PRODUCTS_KEY = "CREATOR_GEAR_PRODUCTS_V1";
const ORDERS_KEY = "CREATOR_GEAR_ORDERS_V1";
const channel = new BroadcastChannel("creator_gear_sync");

let allProducts = [];
let cart = [];

const productListEl = document.getElementById("product-list");
const filterBtns = document.querySelectorAll(".filter-btn");
const cartBadge = document.getElementById("cart-badge");
const floatingCartBar = document.getElementById("floating-cart-bar");
const floatingCount = document.getElementById("floating-count");
const floatingTotal = document.getElementById("floating-total");

const cartModal = document.getElementById("cart-modal");
const openCartBtn = document.getElementById("open-cart-btn");
const viewCartBtn = document.getElementById("view-cart-btn");
const closeCartModalBtn = document.getElementById("close-cart-modal");
const cartItemsContainer = document.getElementById("cart-items-container");
const cartSummaryBox = document.getElementById("cart-summary-box");
const cartGrandTotal = document.getElementById("cart-grand-total");
const orderForm = document.getElementById("order-form");

if (tg && tg.initDataUnsafe && tg.initDataUnsafe.user) {
  const user = tg.initDataUnsafe.user;
  document.getElementById("customer-name").value = `${user.first_name || ""} ${user.last_name || ""}`.trim();
}

function getActiveFilter() {
  const activeBtn = document.querySelector(".filter-btn.active");
  return activeBtn ? activeBtn.dataset.filter : "all";
}

function loadProducts() {
  try {
    const saved = JSON.parse(localStorage.getItem(PRODUCTS_KEY)) || [];
    allProducts = saved.filter((p) => p.active !== false);
  } catch {
    allProducts = [];
  }
  renderProducts(getActiveFilter());
}

function renderEmptyState(title, desc) {
  productListEl.innerHTML = `
    <div class="empty-card">
      <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
        <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
        <line x1="12" y1="22.08" x2="12" y2="12"></line>
      </svg>
      <h3>${title}</h3>
      <p>${desc}</p>
    </div>
  `;
}

function getPortLabel(portType) {
  if (portType === "lightning") return "iPhone Lightning";
  if (portType === "type-c") return "Type-C";
  return "ប្រើបានគ្រប់ទូរស័ព្ទ";
}

function renderProducts(filterType) {
  const filtered = filterType === "all"
    ? allProducts
    : allProducts.filter((p) => p.portType === filterType || p.portType === "both");

  if (filtered.length === 0) {
    renderEmptyState(
      "មិនទាន់មានឈុតផលិតផលនៅឡើយទេ",
      "សូមបើកទំព័រ admin.html ដើម្បីបន្ថែមឈុតផលិតផលដំបូងរបស់អ្នក។"
    );
    return;
  }

  productListEl.innerHTML = filtered.map((product) => `
    <div class="product-card">
      <div class="card-top">
        <span class="product-badge">${product.tag || "ឈុតចាប់ផ្តើម"}</span>
        <span class="port-label">${getPortLabel(product.portType)}</span>
      </div>
      <h3 class="product-title">${product.name}</h3>
      <ul class="product-items">
        ${(product.items || []).map((item) => `<li>${item}</li>`).join("")}
      </ul>
      <div class="product-footer">
        <span class="product-price">$${Number(product.price).toFixed(2)}</span>
        <button type="button" class="add-cart-btn" onclick="addToCart('${product.id}')">+ ចូលកន្ត្រក</button>
      </div>
    </div>
  `).join("");
}

filterBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    filterBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    renderProducts(btn.dataset.filter);
  });
});

window.addToCart = function(productId) {
  const product = allProducts.find((p) => p.id === productId);
  if (!product) return;

  const existing = cart.find((item) => item.id === productId);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      price: Number(product.price),
      qty: 1
    });
  }

  if (tg && tg.HapticFeedback) {
    tg.HapticFeedback.impactOccurred("light");
  }
  updateCartUI();
};

window.updateQty = function(productId, change) {
  const index = cart.findIndex((item) => item.id === productId);
  if (index === -1) return;

  cart[index].qty += change;
  if (cart[index].qty <= 0) {
    cart.splice(index, 1);
  }
  updateCartUI();
};

function updateCartUI() {
  const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
  const totalPrice = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);

  if (totalQty > 0) {
    cartBadge.textContent = totalQty;
    cartBadge.classList.remove("hidden");
    floatingCartBar.classList.remove("hidden");
    floatingCount.textContent = `${totalQty} ឈុតក្នុងកន្ត្រក`;
    floatingTotal.textContent = `$${totalPrice.toFixed(2)}`;
  } else {
    cartBadge.classList.add("hidden");
    floatingCartBar.classList.add("hidden");
  }

  if (cart.length === 0) {
    cartItemsContainer.innerHTML = `
      <div class="empty-card">
        <h3>កន្ត្រកទំនិញនៅទទេ</h3>
        <p>សូមជ្រើសរើសឈុតថតវីដេអូដែលអ្នកពេញចិត្តជាមុនសិន។</p>
      </div>
    `;
    cartSummaryBox.classList.add("hidden");
  } else {
    cartItemsContainer.innerHTML = cart.map((item) => `
      <div class="cart-item">
        <div class="cart-item-details">
          <h4>${item.name}</h4>
          <span>$${(item.price * item.qty).toFixed(2)} ($${item.price.toFixed(2)}/ឈុត)</span>
        </div>
        <div class="qty-controls">
          <button type="button" class="qty-btn" onclick="updateQty('${item.id}', -1)">-</button>
          <span class="qty-value">${item.qty}</span>
          <button type="button" class="qty-btn" onclick="updateQty('${item.id}', 1)">+</button>
        </div>
      </div>
    `).join("");

    cartGrandTotal.textContent = `$${totalPrice.toFixed(2)}`;
    cartSummaryBox.classList.remove("hidden");
  }
}

openCartBtn.addEventListener("click", () => {
  updateCartUI();
  cartModal.classList.remove("hidden");
});

viewCartBtn.addEventListener("click", () => {
  updateCartUI();
  cartModal.classList.remove("hidden");
});

closeCartModalBtn.addEventListener("click", () => {
  cartModal.classList.add("hidden");
});

orderForm.addEventListener("submit", (e) => {
  e.preventDefault();
  if (cart.length === 0) return;

  const totalPrice = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
  const tgUser = tg && tg.initDataUnsafe ? tg.initDataUnsafe.user : null;

  const orderData = {
    id: "ord_" + Date.now(),
    items: [...cart],
    totalPrice,
    customerName: document.getElementById("customer-name").value.trim(),
    customerPhone: document.getElementById("customer-phone").value.trim(),
    customerAddress: document.getElementById("customer-address").value.trim(),
    paymentMethod: document.getElementById("payment-method").value,
    telegramUsername: tgUser && tgUser.username ? `@${tgUser.username}` : "គ្មាន",
    status: "pending",
    createdAt: new Date().toISOString()
  };

  const existingOrders = JSON.parse(localStorage.getItem(ORDERS_KEY)) || [];
  existingOrders.unshift(orderData);
  localStorage.setItem(ORDERS_KEY, JSON.stringify(existingOrders));
  channel.postMessage({ type: "ORDERS_UPDATED" });

  alert("ការកម្ម៉ង់របស់អ្នកបានជោគជ័យ! ទិន្នន័យត្រូវបានបញ្ជូនទៅ Admin ហើយ។");
  cart = [];
  updateCartUI();
  cartModal.classList.add("hidden");
  orderForm.reset();
});

channel.onmessage = (event) => {
  if (event.data && event.data.type === "PRODUCTS_UPDATED") {
    loadProducts();
  }
};

window.addEventListener("storage", (event) => {
  if (event.key === PRODUCTS_KEY) {
    loadProducts();
  }
});

loadProducts();
