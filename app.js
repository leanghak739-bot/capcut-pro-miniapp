const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
if (tg) tg.expand();

// កំណត់ URL របស់ Python Payment Server (bot_payment.py)
const PYTHON_PAYMENT_API = "http://127.0.0.1:5000";

const DEFAULT_KIT_IMAGE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300" viewBox="0 0 480 300">
      <rect width="480" height="300" fill="#e2e8f0"/>
      <rect x="185" y="88" width="110" height="78" rx="14" fill="#0284c7"/>
      <polygon points="295,108 332,88 332,166 295,146" fill="#38bdf8"/>
      <polygon points="228,108 258,127 228,146" fill="#ffffff"/>
      <text x="240" y="205" text-anchor="middle" fill="#475569" font-size="16" font-weight="bold" font-family="sans-serif">Creator Starter Kit</text>
    </svg>`
  );

let allProducts = [];
let cart = [];
let paymentSlipDataUrl = "";
let currentAccountNumber = "012 345 678";

const productListEl = document.getElementById("product-list");
const searchInputEl = document.getElementById("search-input");
const visibleCountEl = document.getElementById("visible-count");
const filterBtns = document.querySelectorAll(".filter-btn");
const cartBadge = document.getElementById("cart-badge");
const floatingCartBar = document.getElementById("floating-cart-bar");
const floatingCount = document.getElementById("floating-count");
const floatingTotal = document.getElementById("floating-total");

const imageLightbox = document.getElementById("image-lightbox");
const closeLightboxBtn = document.getElementById("close-lightbox-btn");
const lightboxImg = document.getElementById("lightbox-img");
const lightboxTitle = document.getElementById("lightbox-title");
const lightboxPrice = document.getElementById("lightbox-price");

const cartModal = document.getElementById("cart-modal");
const openCartBtn = document.getElementById("open-cart-btn");
const viewCartBtn = document.getElementById("view-cart-btn");
const closeCartModalBtn = document.getElementById("close-cart-modal");
const cartItemsContainer = document.getElementById("cart-items-container");
const cartSummaryBox = document.getElementById("cart-summary-box");
const cartGrandTotal = document.getElementById("cart-grand-total");
const orderForm = document.getElementById("order-form");

const paymentRadios = document.querySelectorAll('input[name="paymentMethod"]');
const paymentOptionLabels = document.querySelectorAll(".payment-option");
const khqrPaymentBox = document.getElementById("khqr-payment-box");
const khqrBankBadge = document.getElementById("khqr-bank-badge");
const khqrAmountDisplay = document.getElementById("khqr-amount-display");
const khqrQrImg = document.getElementById("khqr-qr-img");
const khqrAccountName = document.getElementById("khqr-account-name");
const khqrAccountNumber = document.getElementById("khqr-account-number");
const copyAccBtn = document.getElementById("copy-acc-btn");
const paymentSlipFile = document.getElementById("payment-slip-file");
const slipPreviewImg = document.getElementById("slip-preview-img");
const khqrPaidConfirm = document.getElementById("khqr-paid-confirm");

if (tg && tg.initDataUnsafe && tg.initDataUnsafe.user) {
  const user = tg.initDataUnsafe.user;
  const nameInput = document.getElementById("customer-name");
  if (nameInput && !nameInput.value) {
    nameInput.value = `${user.first_name || ""} ${user.last_name || ""}`.trim();
  }
}

copyAccBtn.addEventListener("click", async () => {
  const cleanNum = currentAccountNumber.replace(/\s+/g, "");
  try {
    await navigator.clipboard.writeText(cleanNum);
    copyAccBtn.textContent = "Copied!";
    setTimeout(() => {
      copyAccBtn.textContent = "Copy";
    }, 1500);
  } catch {
    alert("លេខគណនី៖ " + currentAccountNumber);
  }
});

paymentSlipFile.addEventListener("change", async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) {
    paymentSlipDataUrl = "";
    slipPreviewImg.classList.add("hidden");
    return;
  }
  try {
    paymentSlipDataUrl = await window.StoreDB.compressImageFile(file, 640, 0.7);
    slipPreviewImg.src = paymentSlipDataUrl;
    slipPreviewImg.classList.remove("hidden");
    khqrPaidConfirm.checked = true;
  } catch (err) {
    console.error("Slip compress error:", err);
    alert("មិនអាចអានរូបភាពវិក្កយបត្របានទេ សូមជ្រើសរូបភាពផ្សេង។");
  }
});

window.openProductLightbox = function(productId) {
  const prod = allProducts.find((p) => p.id === productId);
  if (!prod) return;
  const imgSrc = prod.imageUrl && prod.imageUrl.trim() ? prod.imageUrl.trim() : DEFAULT_KIT_IMAGE;
  lightboxImg.src = imgSrc;
  lightboxTitle.textContent = prod.name;
  lightboxPrice.textContent = `$${Number(prod.price).toFixed(2)}`;
  imageLightbox.classList.remove("hidden");
};

closeLightboxBtn.addEventListener("click", () => imageLightbox.classList.add("hidden"));
imageLightbox.addEventListener("click", (e) => {
  if (e.target === imageLightbox) imageLightbox.classList.add("hidden");
});

function getSelectedPaymentMethod() {
  const checked = document.querySelector('input[name="paymentMethod"]:checked');
  return checked ? checked.value : "KHQR";
}

async function fetchPythonPaymentDetails(totalPrice) {
  const amountStr = `$${Number(totalPrice || 0).toFixed(2)}`;
  khqrAmountDisplay.textContent = amountStr;

  try {
    const res = await fetch(`${PYTHON_PAYMENT_API}/api/payment-info`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: totalPrice })
    });
    const data = await res.json();
    if (data && data.success) {
      khqrBankBadge.textContent = data.bankName || "KHQR";
      khqrAccountName.textContent = data.accountName || "";
      currentAccountNumber = data.accountNumber || "";
      khqrAccountNumber.textContent = currentAccountNumber;
      khqrQrImg.src = data.qrImageUrl;
    }
  } catch (err) {
    console.warn("Python payment API offline:", err);
    khqrAccountName.textContent = "HOEUN LEANGHAK";
    khqrAccountNumber.textContent = currentAccountNumber;
  }
}

function syncPaymentUI(totalPrice) {
  const method = getSelectedPaymentMethod();
  paymentOptionLabels.forEach((label) => {
    const input = label.querySelector("input");
    label.classList.toggle("active", input && input.checked);
  });

  if (method === "KHQR") {
    khqrPaymentBox.classList.remove("hidden");
    fetchPythonPaymentDetails(totalPrice);
  } else {
    khqrPaymentBox.classList.add("hidden");
    khqrPaidConfirm.checked = false;
  }
}

paymentRadios.forEach((radio) => {
  radio.addEventListener("change", () => {
    const totalPrice = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
    syncPaymentUI(totalPrice);
  });
});

function getActiveFilter() {
  const activeBtn = document.querySelector(".filter-btn.active");
  return activeBtn ? activeBtn.dataset.filter : "all";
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
  return "គ្រប់ទូរស័ព្ទ";
}

function renderProducts(filterType) {
  const query = searchInputEl ? searchInputEl.value.trim().toLowerCase() : "";

  const filtered = allProducts.filter((p) => {
    const matchPort =
      filterType === "all" || p.portType === filterType || p.portType === "both";
    if (!matchPort) return false;
    if (!query) return true;

    const inName = (p.name || "").toLowerCase().includes(query);
    const inTag = (p.tag || "").toLowerCase().includes(query);
    const inItems = (p.items || []).some((it) => it.toLowerCase().includes(query));
    return inName || inTag || inItems;
  });

  if (visibleCountEl) {
    visibleCountEl.textContent = `${filtered.length} ឈុត`;
  }

  if (filtered.length === 0) {
    renderEmptyState(
      "រកមិនឃើញឈុតផលិតផលទេ",
      "សូមសាកល្បងស្វែងរកពាក្យផ្សេង ឬបន្ថែមឈុតផលិតផលក្នុង admin.html។"
    );
    return;
  }

  productListEl.innerHTML = filtered.map((product) => {
    const imgSrc = product.imageUrl && product.imageUrl.trim()
      ? product.imageUrl.trim()
      : DEFAULT_KIT_IMAGE;

    return `
      <div class="product-card">
        <div class="product-image-wrap" onclick="openProductLightbox('${product.id}')">
          <img src="${imgSrc}" alt="${product.name}" loading="lazy" onerror="this.onerror=null;this.src='${DEFAULT_KIT_IMAGE}';">
          <div class="image-overlay-badges">
            <span class="product-badge">${product.tag || "ឈុតចាប់ផ្តើម"}</span>
            <span class="port-label">${getPortLabel(product.portType)}</span>
          </div>
          <span class="zoom-hint">ចុចមើលរូបធំ</span>
        </div>

        <div class="product-body">
          <h3 class="product-title">${product.name}</h3>
          <ul class="product-items">
            ${(product.items || []).map((item) => `<li>${item}</li>`).join("")}
          </ul>
          <div class="product-footer">
            <span class="product-price">$${Number(product.price).toFixed(2)}</span>
            <button type="button" class="add-cart-btn" onclick="addToCart('${product.id}')">+ ចូលកន្ត្រក</button>
          </div>
        </div>
      </div>
    `;
  }).join("");
}

if (searchInputEl) {
  searchInputEl.addEventListener("input", () => {
    renderProducts(getActiveFilter());
  });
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
      imageUrl: product.imageUrl && product.imageUrl.trim()
        ? product.imageUrl.trim()
        : DEFAULT_KIT_IMAGE,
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
        <div class="cart-item-left">
          <img src="${item.imageUrl || DEFAULT_KIT_IMAGE}" alt="${item.name}" class="cart-thumb" onerror="this.onerror=null;this.src='${DEFAULT_KIT_IMAGE}';">
          <div class="cart-item-details">
            <h4>${item.name}</h4>
            <span>$${(item.price * item.qty).toFixed(2)} ($${item.price.toFixed(2)}/ឈុត)</span>
          </div>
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
    syncPaymentUI(totalPrice);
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

orderForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (cart.length === 0) return;

  const paymentMethod = getSelectedPaymentMethod();
  if (paymentMethod === "KHQR" && !khqrPaidConfirm.checked) {
    alert("សូមធីកបញ្ជាក់ថាអ្នកបានទូទាត់ប្រាក់រួចរាល់ ឬជ្រើសរើសបង់ពេលដល់ដៃ (COD)។");
    return;
  }

  const submitBtn = orderForm.querySelector(".submit-btn");
  submitBtn.disabled = true;
  submitBtn.textContent = "កំពុងបញ្ជូន...";

  const totalPrice = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
  const tgUser = tg && tg.initDataUnsafe ? tg.initDataUnsafe.user : null;

  const orderData = {
    items: [...cart],
    totalPrice,
    customerName: document.getElementById("customer-name").value.trim(),
    customerPhone: document.getElementById("customer-phone").value.trim(),
    customerAddress: document.getElementById("customer-address").value.trim(),
    paymentMethod,
    paymentStatus: paymentMethod === "KHQR" ? "paid_confirmed" : "cod_pending",
    paymentSlip: paymentMethod === "KHQR" ? paymentSlipDataUrl : "",
    telegramUsername: tgUser && tgUser.username ? `@${tgUser.username}` : "គ្មាន",
    telegramUserId: tgUser && tgUser.id ? tgUser.id : null
  };

  try {
    // 1. រក្សាទុកចូល Firestore
    await window.StoreDB.createOrder(orderData);

    // 2. បញ្ជូនទៅ Python Backend (bot_payment.py) ដើម្បីផ្ញើសារ & រូប Slip ចូល Telegram Admin
    try {
      await fetch(`${PYTHON_PAYMENT_API}/api/submit-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(orderData)
      });
    } catch (pyErr) {
      console.warn("Python backend unreachable:", pyErr);
    }

    if (tg && tg.showAlert) {
      tg.showAlert("ការកម្ម៉ង់របស់អ្នកបានជោគជ័យ! ក្រុមការងារនឹងទាក់ទងទៅអ្នកឆាប់ៗនេះ។");
    } else {
      alert("ការកម្ម៉ង់របស់អ្នកបានជោគជ័យ!");
    }

    cart = [];
    paymentSlipDataUrl = "";
    slipPreviewImg.classList.add("hidden");
    khqrPaidConfirm.checked = false;
    updateCartUI();
    cartModal.classList.add("hidden");
    orderForm.reset();
  } catch (err) {
    console.error("Create order failed:", err);
    alert("មានបញ្ហាក្នុងការបញ្ជូន សូមព្យាយាមម្តងទៀត។");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "បញ្ជាក់ការកម្ម៉ង់ឥឡូវនេះ";
  }
});

window.StoreDB.subscribeProducts((items, err) => {
  if (err && items.length === 0) {
    renderEmptyState("បញ្ហាទាញទិន្នន័យ", "សូមពិនិត្យការកំណត់ Database ក្នុង db.js។");
    return;
  }
  allProducts = items;
  renderProducts(getActiveFilter());
}, true);
