const addProductForm = document.getElementById("add-product-form");
const formPanelTitle = document.getElementById("form-panel-title");
const saveProductBtn = document.getElementById("save-product-btn");
const cancelEditBtn = document.getElementById("cancel-edit-btn");

const prodImageFileInput = document.getElementById("prod-image-file");
const prodImageUrlInput = document.getElementById("prod-image");
const prodImagePreviewBox = document.getElementById("prod-image-preview-box");
const prodImagePreview = document.getElementById("prod-image-preview");
const clearProdImageBtn = document.getElementById("clear-prod-image-btn");

const adminProdSearch = document.getElementById("admin-prod-search");
const adminProductList = document.getElementById("admin-product-list");
const adminOrderList = document.getElementById("admin-order-list");
const orderFilterBtns = document.querySelectorAll(".pill-btn");

const slipModal = document.getElementById("slip-modal");
const closeSlipModalBtn = document.getElementById("close-slip-modal");
const adminSlipFullImg = document.getElementById("admin-slip-full-img");

const statProducts = document.getElementById("stat-products");
const statOrders = document.getElementById("stat-orders");
const statRevenue = document.getElementById("stat-revenue");

let latestProducts = [];
let latestOrders = [];
let editingProductId = null;
let uploadedImageDataUrl = "";
let activeOrderFilter = "all";

function updateImagePreview(src) {
  if (src && src.trim()) {
    prodImagePreview.src = src.trim();
    prodImagePreviewBox.classList.remove("hidden");
  } else {
    prodImagePreview.src = "";
    prodImagePreviewBox.classList.add("hidden");
  }
}

prodImageFileInput.addEventListener("change", async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  try {
    uploadedImageDataUrl = await window.StoreDB.compressImageFile(file, 720, 0.75);
    prodImageUrlInput.value = "";
    updateImagePreview(uploadedImageDataUrl);
  } catch (err) {
    console.error("Image compress failed:", err);
    alert("មិនអាចអានរូបភាពបានទេ សូមជ្រើសរើសរូបភាពផ្សេង។");
  }
});

prodImageUrlInput.addEventListener("input", () => {
  uploadedImageDataUrl = "";
  prodImageFileInput.value = "";
  updateImagePreview(prodImageUrlInput.value);
});

clearProdImageBtn.addEventListener("click", () => {
  uploadedImageDataUrl = "";
  prodImageFileInput.value = "";
  prodImageUrlInput.value = "";
  updateImagePreview("");
});

window.viewOrderSlip = function(orderId) {
  const order = latestOrders.find((o) => o.id === orderId);
  if (!order || !order.paymentSlip) return;
  adminSlipFullImg.src = order.paymentSlip;
  slipModal.classList.remove("hidden");
};

closeSlipModalBtn.addEventListener("click", () => slipModal.classList.add("hidden"));
slipModal.addEventListener("click", (e) => {
  if (e.target === slipModal) slipModal.classList.add("hidden");
});

function getPaymentLabel(o) {
  if (o.paymentMethod === "KHQR") {
    return o.paymentStatus === "paid_confirmed"
      ? "KHQR (ភ្ញៀវបញ្ជាក់ថាចំណាយរួច)"
      : "KHQR";
  }
  return "COD (បង់ពេលទទួលឥវ៉ាន់)";
}

function resetProductForm() {
  editingProductId = null;
  uploadedImageDataUrl = "";
  addProductForm.reset();
  updateImagePreview("");
  formPanelTitle.textContent = "+ បន្ថែមឈុតផលិតផលថ្មី";
  saveProductBtn.textContent = "រក្សាទុកឈុតផលិតផល";
  cancelEditBtn.classList.add("hidden");
}

cancelEditBtn.addEventListener("click", resetProductForm);

window.startEditProduct = function(productId) {
  const prod = latestProducts.find((p) => p.id === productId);
  if (!prod) return;

  editingProductId = prod.id;
  document.getElementById("prod-name").value = prod.name || "";
  document.getElementById("prod-price").value = prod.price ?? "";
  document.getElementById("prod-port").value = prod.portType || "both";
  document.getElementById("prod-tag").value = prod.tag || "";
  document.getElementById("prod-items").value = (prod.items || []).join("\n");

  const existingImg = prod.imageUrl || "";
  if (existingImg.startsWith("data:image")) {
    uploadedImageDataUrl = existingImg;
    prodImageUrlInput.value = "";
  } else {
    uploadedImageDataUrl = "";
    prodImageUrlInput.value = existingImg;
  }
  updateImagePreview(existingImg);

  formPanelTitle.textContent = "✏️ កែសម្រួលឈុតផលិតផល";
  saveProductBtn.textContent = "រក្សាទុកការកែប្រែ";
  cancelEditBtn.classList.remove("hidden");
  addProductForm.scrollIntoView({ behavior: "smooth", block: "start" });
};

function renderAdminProducts(products) {
  latestProducts = products;
  statProducts.textContent = products.length;

  const q = adminProdSearch ? adminProdSearch.value.trim().toLowerCase() : "";
  const list = q
    ? products.filter((p) =>
        (p.name || "").toLowerCase().includes(q) ||
        (p.tag || "").toLowerCase().includes(q)
      )
    : products;

  if (list.length === 0) {
    adminProductList.innerHTML = `<p style="font-size:0.85rem; color:#64748b; grid-column:1/-1;">មិនមានឈុតផលិតផលដែលត្រូវគ្នាទេ។</p>`;
    return;
  }

  adminProductList.innerHTML = list.map((p) => `
    <div class="compact-prod-card">
      <div>
        <div class="compact-prod-top">
          ${p.imageUrl ? `<img src="${p.imageUrl}" alt="${p.name}" onerror="this.style.display='none'">` : ""}
          <div>
            <h4>${p.name} ${p.active !== false ? "" : "(លាក់)"}</h4>
            <span class="price-tag">$${Number(p.price).toFixed(2)}</span>
          </div>
        </div>
        <div class="compact-prod-meta" style="margin-top:6px;">
          រន្ធ៖ <b>${p.portType}</b> • ${p.tag || "Starter"}<br>
          ${(p.items || []).slice(0, 2).join(", ")}
        </div>
      </div>
      <div class="action-row">
        <button type="button" class="btn-sm btn-edit" onclick="startEditProduct('${p.id}')">កែ</button>
        <button type="button" class="btn-sm btn-toggle" onclick="toggleProduct('${p.id}', ${p.active !== false})">
          ${p.active !== false ? "លាក់" : "បង្ហាញ"}
        </button>
        <button type="button" class="btn-sm btn-delete" onclick="deleteProduct('${p.id}')">លុប</button>
      </div>
    </div>
  `).join("");
}

if (adminProdSearch) {
  adminProdSearch.addEventListener("input", () => renderAdminProducts(latestProducts));
}

function renderAdminOrders(orders) {
  latestOrders = orders;
  statOrders.textContent = orders.length;
  let totalCompletedRevenue = 0;

  orders.forEach((o) => {
    if (o.status === "completed") {
      totalCompletedRevenue += Number(o.totalPrice || 0);
    }
  });
  statRevenue.textContent = `$${totalCompletedRevenue.toFixed(2)}`;

  const filteredOrders = activeOrderFilter === "all"
    ? orders
    : orders.filter((o) => (o.status || "pending") === activeOrderFilter);

  if (filteredOrders.length === 0) {
    adminOrderList.innerHTML = `<p style="font-size:0.85rem; color:#64748b;">មិនមានការកម្ម៉ង់ក្នុងផ្នែកនេះទេ។</p>`;
    return;
  }

  adminOrderList.innerHTML = filteredOrders.map((o) => {
    const itemsSummary = (o.items || []).map((i) => `${i.name} (x${i.qty})`).join(", ");
    const tgHandle = o.telegramUsername || "គ្មាន";
    const tgIdText = o.telegramUserId ? ` | TG ID: <code>${o.telegramUserId}</code>` : "";

    return `
      <div class="item-card">
        <div class="item-card-header">
          <div>
            <h4>${o.customerName}</h4>
            <span class="tg-pill">TG: ${tgHandle}</span>${tgIdText}
          </div>
          <span class="status-badge ${o.status === "completed" ? "status-completed" : "status-pending"}">
            ${o.status === "completed" ? "បានដឹករួច" : "រង់ចាំដឹកជញ្ជូន"}
          </span>
        </div>
        <div class="item-meta">
          <strong>ឈុត៖</strong> ${itemsSummary}<br>
          <strong>សរុប៖</strong> <span class="price-tag">$${Number(o.totalPrice).toFixed(2)}</span> | <strong>ការទូទាត់៖</strong> ${getPaymentLabel(o)}<br>
          <strong>ទូរស័ព្ទ៖</strong> ${o.customerPhone}<br>
          <strong>ទីតាំង៖</strong> ${o.customerAddress}
        </div>
        <div class="action-row">
          ${o.paymentSlip ? `<button type="button" class="btn-sm btn-slip" onclick="viewOrderSlip('${o.id}')">មើលរូបភាព Slip</button>` : ""}
          ${o.status !== "completed" ? `<button type="button" class="btn-sm btn-done" onclick="markCompleted('${o.id}')">បញ្ជាក់ថាបានដឹករួច</button>` : ""}
          <button type="button" class="btn-sm btn-delete" onclick="deleteOrder('${o.id}')">លុប</button>
        </div>
      </div>
    `;
  }).join("");
}

orderFilterBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    orderFilterBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    activeOrderFilter = btn.dataset.orderFilter;
    renderAdminOrders(latestOrders);
  });
});

addProductForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const name = document.getElementById("prod-name").value.trim();
  const price = parseFloat(document.getElementById("prod-price").value);
  const portType = document.getElementById("prod-port").value;
  const tag = document.getElementById("prod-tag").value.trim() || "ឈុតចាប់ផ្តើម";
  const imageUrl = uploadedImageDataUrl || prodImageUrlInput.value.trim();
  const items = document.getElementById("prod-items").value
    .trim()
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  try {
    if (editingProductId) {
      await window.StoreDB.updateProduct(editingProductId, {
        name,
        price,
        portType,
        tag,
        imageUrl,
        items
      });
      resetProductForm();
      alert("បានកែសម្រួលឈុតផលិតផលរួចរាល់!");
    } else {
      await window.StoreDB.addProduct({
        name,
        price,
        portType,
        tag,
        imageUrl,
        items,
        active: true
      });
      resetProductForm();
      alert("បានរក្សាទុកឈុតផលិតផលរួចរាល់!");
    }
  } catch (err) {
    console.error("Save product failed:", err);
    alert("មានបញ្ហាក្នុងការរក្សាទុក សូមពិនិត្យ Firebase Config ក្នុង db.js!");
  }
});

window.toggleProduct = async function(id, currentActive) {
  await window.StoreDB.toggleProductActive(id, currentActive);
};

window.deleteProduct = async function(id) {
  if (!confirm("តើអ្នកពិតជាចង់លុបឈុតផលិតផលនេះមែនទេ?")) return;
  if (editingProductId === id) resetProductForm();
  await window.StoreDB.deleteProduct(id);
};

window.markCompleted = async function(id) {
  await window.StoreDB.completeOrder(id);
};

window.deleteOrder = async function(id) {
  if (!confirm("តើអ្នកចង់លុបកំណត់ត្រាកម្ម៉ង់នេះមែនទេ?")) return;
  await window.StoreDB.deleteOrder(id);
};

window.StoreDB.subscribeProducts(renderAdminProducts, false);
window.StoreDB.subscribeOrders(renderAdminOrders);
