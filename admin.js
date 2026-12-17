const PRODUCTS_KEY = "CREATOR_GEAR_PRODUCTS_V1";
const ORDERS_KEY = "CREATOR_GEAR_ORDERS_V1";
const channel = new BroadcastChannel("creator_gear_sync");

const addProductForm = document.getElementById("add-product-form");
const adminProductList = document.getElementById("admin-product-list");
const adminOrderList = document.getElementById("admin-order-list");

const statProducts = document.getElementById("stat-products");
const statOrders = document.getElementById("stat-orders");
const statRevenue = document.getElementById("stat-revenue");

function getProducts() {
  try {
    return JSON.parse(localStorage.getItem(PRODUCTS_KEY)) || [];
  } catch {
    return [];
  }
}

function saveProducts(products) {
  localStorage.setItem(PRODUCTS_KEY, JSON.stringify(products));
  channel.postMessage({ type: "PRODUCTS_UPDATED" });
  renderAdminProducts();
}

function getOrders() {
  try {
    return JSON.parse(localStorage.getItem(ORDERS_KEY)) || [];
  } catch {
    return [];
  }
}

function saveOrders(orders) {
  localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
  renderAdminOrders();
}

function renderAdminProducts() {
  const products = getProducts();
  statProducts.textContent = products.length;

  if (products.length === 0) {
    adminProductList.innerHTML = `<p style="font-size:0.85rem; color:#64748b;">មិនទាន់មានឈុតផលិតផលនៅឡើយទេ។ សូមបញ្ចូលនៅ Form ខាងលើ។</p>`;
    return;
  }

  adminProductList.innerHTML = products.map((p) => `
    <div class="item-card">
      <div class="item-card-header">
        <h4>${p.name} ${p.active ? "" : "(បានលាក់)"}</h4>
        <span class="price-tag">$${Number(p.price).toFixed(2)}</span>
      </div>
      <div class="item-meta">
        រន្ធសាក៖ <strong>${p.portType}</strong> | សម្ភារៈ៖ ${(p.items || []).join(", ")}
      </div>
      <div class="action-row">
        <button type="button" class="btn-sm btn-toggle" onclick="toggleProduct('${p.id}')">
          ${p.active ? "លាក់ពីហាង" : "បង្ហាញក្នុងហាង"}
        </button>
        <button type="button" class="btn-sm btn-delete" onclick="deleteProduct('${p.id}')">លុបចោល</button>
      </div>
    </div>
  `).join("");
}

function renderAdminOrders() {
  const orders = getOrders();
  statOrders.textContent = orders.length;

  let totalCompletedRevenue = 0;
  if (orders.length === 0) {
    adminOrderList.innerHTML = `<p style="font-size:0.85rem; color:#64748b;">មិនទាន់មានការកម្ម៉ង់នៅឡើយទេ។</p>`;
    statRevenue.textContent = "$0.00";
    return;
  }

  adminOrderList.innerHTML = orders.map((o) => {
    if (o.status === "completed") {
      totalCompletedRevenue += Number(o.totalPrice || 0);
    }
    const itemsSummary = (o.items || []).map((i) => `${i.name} (x${i.qty})`).join(", ");

    return `
      <div class="item-card">
        <div class="item-card-header">
          <h4>${o.customerName} (${o.telegramUsername || "គ្មាន"})</h4>
          <span class="status-badge ${o.status === "completed" ? "status-completed" : "status-pending"}">
            ${o.status === "completed" ? "បានដឹករួច" : "រង់ចាំដឹកជញ្ជូន"}
          </span>
        </div>
        <div class="item-meta">
          <strong>ឈុត៖</strong> ${itemsSummary}<br>
          <strong>សរុប៖</strong> <span class="price-tag">$${Number(o.totalPrice).toFixed(2)}</span> (${o.paymentMethod})<br>
          <strong>ទូរស័ព្ទ៖</strong> ${o.customerPhone}<br>
          <strong>ទីតាំង៖</strong> ${o.customerAddress}
        </div>
        <div class="action-row">
          ${o.status !== "completed" ? `<button type="button" class="btn-sm btn-done" onclick="markCompleted('${o.id}')">បញ្ជាក់ថាបានដឹករួច</button>` : ""}
          <button type="button" class="btn-sm btn-delete" onclick="deleteOrder('${o.id}')">លុប</button>
        </div>
      </div>
    `;
  }).join("");

  statRevenue.textContent = `$${totalCompletedRevenue.toFixed(2)}`;
}

addProductForm.addEventListener("submit", (e) => {
  e.preventDefault();

  const name = document.getElementById("prod-name").value.trim();
  const price = parseFloat(document.getElementById("prod-price").value);
  const portType = document.getElementById("prod-port").value;
  const tag = document.getElementById("prod-tag").value.trim() || "ឈុតចាប់ផ្តើម";
  const items = document.getElementById("prod-items").value
    .trim()
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const products = getProducts();
  products.unshift({
    id: "kit_" + Date.now(),
    name,
    price,
    portType,
    tag,
    items,
    active: true
  });

  saveProducts(products);
  addProductForm.reset();
  alert("បានបន្ថែមឈុតផលិតផលរួចរាល់! ទំនិញនឹងបង្ហាញក្នុង index.html ភ្លាមៗ។");
});

window.toggleProduct = function(id) {
  const products = getProducts().map((p) =>
    p.id === id ? { ...p, active: !p.active } : p
  );
  saveProducts(products);
};

window.deleteProduct = function(id) {
  if (!confirm("តើអ្នកពិតជាចង់លុបឈុតផលិតផលនេះមែនទេ?")) return;
  const products = getProducts().filter((p) => p.id !== id);
  saveProducts(products);
};

window.markCompleted = function(id) {
  const orders = getOrders().map((o) =>
    o.id === id ? { ...o, status: "completed" } : o
  );
  saveOrders(orders);
};

window.deleteOrder = function(id) {
  if (!confirm("តើអ្នកចង់លុបកំណត់ត្រាកម្ម៉ង់នេះមែនទេ?")) return;
  const orders = getOrders().filter((o) => o.id !== id);
  saveOrders(orders);
};

channel.onmessage = (event) => {
  if (event.data && event.data.type === "ORDERS_UPDATED") {
    renderAdminOrders();
  }
};

window.addEventListener("storage", (event) => {
  if (event.key === ORDERS_KEY) {
    renderAdminOrders();
  }
});

renderAdminProducts();
renderAdminOrders();