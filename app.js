const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
if (tg) tg.expand();

const PYTHON_PAYMENT_API = "http://127.0.0.1:5000";
const QR_EXPIRY_SECONDS = 5 * 60; // 5 នាទី

const DEFAULT_KIT_IMAGE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240">
      <rect width="320" height="240" fill="#e2e8f0"/>
      <rect x="115" y="64" width="90" height="64" rx="12" fill="#0284c7"/>
      <polygon points="205,80 236,64 236,128 205,112" fill="#38bdf8"/>
      <polygon points="150,80 175,96 150,112" fill="#ffffff"/>
      <text x="160" y="164" text-anchor="middle" fill="#475569" font-size="13" font-weight="bold" font-family="sans-serif">Creator Starter Kit</text>
    </svg>`
  );

let allProducts = [];
let cart = [];
let paymentSlipDataUrl = "";
let currentAccountName = "HOEUN LEANGHAK";
let currentAccountNumber = "012 345 678";
let currentTranId = "";
let currentMd5 = "";
let remainingSeconds = QR_EXPIRY_SECONDS;
let isAutoPaidVerified = false;
let qrTimerInterval = null;
let autoCheckInterval = null;

let capturedTelegramInfo = {
  id: null,
  username: "",
  fullName: "",
  displayLabel: "@guest (ID: មិនមាន)"
};

const tgDetectedBadge = document.getElementById("tg-detected-badge");
const tgAccountDisplay = document.getElementById("tg-account-display");
const customerTelegramInput = document.getElementById("customer-telegram");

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

const khqrPaymentBox = document.getElementById("khqr-payment-box");
const khqrBankBadge = document.getElementById("khqr-bank-badge");
const khqrTimerBadge = document.getElementById("khqr-timer-badge");
const khqrAmountDisplay = document.getElementById("khqr-amount-display");
const khqrQrImg = document.getElementById("khqr-qr-img");
const khqrAccountName = document.getElementById("khqr-account-name");
const khqrAccountNumber = document.getElementById("khqr-account-number");
const khqrTranLabel = document.getElementById("khqr-tran-label");
const regenerateQrBtn = document.getElementById("regenerate-qr-btn");
const copyAccBtn = document.getElementById("copy-acc-btn");
const autoCheckStatusBox = document.getElementById("auto-check-status-box");
const autoCheckText = document.getElementById("auto-check-text");
const paymentSlipFile = document.getElementById("payment-slip-file");
const slipPreviewImg = document.getElementById("slip-preview-img");

function generateCambodiaKhqrCanvas(seedText) {
  const canvas = document.createElement("canvas");
  const size = 240;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);

  const cells = 25;
  const pad = 12;
  const cellPx = (size - pad * 2) / cells;

  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  function isFinder(r, c) {
    return (r < 7 && c < 7) || (r < 7 && c >= cells - 7) || (r >= cells - 7 && c < 7);
  }

  function isCenterBadge(r, c) {
    return r >= 9 && r <= 15 && c >= 7 && c <= 17;
  }

  function drawFinder(ox, oy) {
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(ox, oy, 7 * cellPx, 7 * cellPx);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(ox + cellPx, oy + cellPx, 5 * cellPx, 5 * cellPx);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(ox + 2 * cellPx, oy + 2 * cellPx, 3 * cellPx, 3 * cellPx);
  }

  drawFinder(pad, pad);
  drawFinder(pad + (cells - 7) * cellPx, pad);
  drawFinder(pad, pad + (cells - 7) * cellPx);

  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      if (isFinder(r, c) || isCenterBadge(r, c)) continue;
      hash = Math.imul(hash ^ (r * 37 + c * 19), 1664525) + 1013904223;
      if ((hash >>> 0) % 2 === 0) {
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(
          pad + c * cellPx,
          pad + r * cellPx,
          Math.ceil(cellPx),
          Math.ceil(cellPx)
        );
      }
    }
  }

  // សញ្ញារង្វង់ក្រហម KHQR នៅចំកណ្តាល
  const badgeX = pad + 7 * cellPx;
  const badgeY = pad + 9 * cellPx;
  const badgeW = 11 * cellPx;
  const badgeH = 7 * cellPx;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(badgeX, badgeY, badgeW, badgeH);

  ctx.beginPath();
  ctx.arc(size / 2, size / 2, badgeH * 0.46, 0, Math.PI * 2);
  ctx.fillStyle = "#e11d48";
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 10px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("KHQR", size / 2, size / 2 + 0.5);

  return canvas.toDataURL("image/png");
}

function formatTimer(sec) {
  const safe = Math.max(0, sec);
  const m = String(Math.floor(safe / 60)).padStart(2, "0");
  const s = String(safe % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function setAutoCheckState(state, message) {
  autoCheckStatusBox.classList.remove("checking", "paid");
  if (state === "paid") {
    autoCheckStatusBox.classList.add("paid");
    isAutoPaidVerified = true;
  } else {
    autoCheckStatusBox.classList.add("checking");
    isAutoPaidVerified = false;
  }
  autoCheckText.textContent = message;
}

function stopPaymentLoops() {
  if (qrTimerInterval) {
    clearInterval(qrTimerInterval);
    qrTimerInterval = null;
  }
  if (autoCheckInterval) {
    clearInterval(autoCheckInterval);
    autoCheckInterval = null;
  }
}

async function pollPaymentStatusOnce() {
  if (!currentTranId || isAutoPaidVerified) return;
  try {
    const res = await fetch(`${PYTHON_PAYMENT_API}/api/payway/status/${encodeURIComponent(currentTranId)}`);
    if (!res.ok) return;
    const data = await res.json();
    if (data && data.status === "paid") {
      stopPaymentLoops();
      setAutoCheckState("paid", "✅ ប្រព័ន្ធបាន Check ឃើញការទូទាត់ KHQR ស្វ័យប្រវត្តិរួចរាល់!");
    }
  } catch {
    // រក្សាការ check បន្តរហូតដល់ផុត 5 នាទី
  }
}

function startPaymentLoops(totalPrice) {
  stopPaymentLoops();
  remainingSeconds = QR_EXPIRY_SECONDS;
  khqrTimerBadge.textContent = formatTimer(remainingSeconds);
  setAutoCheckState("checking", "កំពុង Check ការទូទាត់ KHQR ស្វ័យប្រវត្តិ (សុពលភាព ៥ នាទី)...");

  qrTimerInterval = setInterval(() => {
    remainingSeconds -= 1;
    khqrTimerBadge.textContent = formatTimer(remainingSeconds);

    if (remainingSeconds <= 0) {
      stopPaymentLoops();
      if (!isAutoPaidVerified && cart.length > 0 && !cartModal.classList.contains("hidden")) {
        const latestTotal = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
        createFreshKhqrSession(latestTotal);
      }
    }
  }, 1000);

  autoCheckInterval = setInterval(pollPaymentStatusOnce, 4000);
}

async function createFreshKhqrSession(totalPrice) {
  const safeAmount = Number(totalPrice || 0);
  khqrAmountDisplay.textContent = `$${safeAmount.toFixed(2)}`;
  const fallbackTranId = `CG${Date.now()}`;
  currentTranId = fallbackTranId;
  currentMd5 = "";
  khqrTranLabel.textContent = `កូដ៖ ${currentTranId}`;
  khqrAccountName.textContent = currentAccountName;
  khqrAccountNumber.textContent = currentAccountNumber;
  khqrQrImg.src = generateCambodiaKhqrCanvas(`${currentTranId}|${currentAccountNumber}|${safeAmount.toFixed(2)}`);

  try {
    const res = await fetch(`${PYTHON_PAYMENT_API}/api/payment-info`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: safeAmount,
        telegramUserId: capturedTelegramInfo.id,
        telegramUsername: capturedTelegramInfo.username
      })
    });
    const data = await res.json();
    if (data && data.success) {
      currentTranId = data.tranId || fallbackTranId;
      currentMd5 = data.md5 || "";
      currentAccountName = data.accountName || currentAccountName;
      currentAccountNumber = data.accountNumber || currentAccountNumber;
      khqrBankBadge.textContent = `${data.bankName || "KHQR"} • BAKONG`;
      khqrAccountName.textContent = currentAccountName;
      khqrAccountNumber.textContent = currentAccountNumber;
      khqrTranLabel.textContent = `កូដ៖ ${currentTranId}`;
      khqrQrImg.src = data.qrImageUrl || generateCambodiaKhqrCanvas(`${currentTranId}|${currentAccountNumber}|${safeAmount.toFixed(2)}`);
    }
  } catch {
    // ប្រើ Cambodia KHQR Canvas ប្រសិនបើ Python server មិនទាន់បើក
  }

  startPaymentLoops(safeAmount);
}

regenerateQrBtn.addEventListener("click", () => {
  const totalPrice = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
  if (totalPrice > 0) {
    createFreshKhqrSession(totalPrice);
  }
});

function initTelegramCapture() {
  const tgUser = tg && tg.initDataUnsafe ? tg.initDataUnsafe.user : null;
  const urlParams = new URLSearchParams(window.location.search);

  const tgId = tgUser && tgUser.id ? tgUser.id : (urlParams.get("tg_id") || null);
  const rawUsername = tgUser && tgUser.username
    ? tgUser.username.replace(/^@+/, "")
    : (urlParams.get("tg_user") || "").replace(/^@+/, "");
  const fullName = tgUser
    ? `${tgUser.first_name || ""} ${tgUser.last_name || ""}`.trim()
    : (urlParams.get("tg_name") || "").trim();

  const handleText = rawUsername ? `@${rawUsername}` : (tgId ? `ID:${tgId}` : "គ្មាន");
  capturedTelegramInfo = {
    id: tgId,
    username: handleText,
    fullName,
    displayLabel: `${rawUsername ? "@" + rawUsername : "@no_username"} (ID: ${tgId || "Browser"})`
  };

  if (tgDetectedBadge) {
    tgDetectedBadge.textContent = tgId
      ? `Telegram: ${handleText}`
      : "បើកតាម Browser (បញ្ចូល Telegram ដោយផ្ទាល់)";
  }

  if (tgAccountDisplay) {
    tgAccountDisplay.textContent = capturedTelegramInfo.displayLabel;
  }

  const nameInput = document.getElementById("customer-name");
  if (nameInput && !nameInput.value && fullName) {
    nameInput.value = fullName;
  }

  if (customerTelegramInput && !customerTelegramInput.value && (rawUsername || tgId)) {
    customerTelegramInput.value = rawUsername ? `@${rawUsername}` : `ID: ${tgId}`;
  }
}

initTelegramCapture();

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
    setAutoCheckState("paid", "✅ បានភ្ជាប់វិក្កយបត្រ KHQR រួចរាល់ (រង់ចាំផ្ទៀងផ្ទាត់)");
  } catch (err) {
    console.error("Slip compress error:", err);
    alert("មិនអាចអានរូបភាពវិក្កយបត្របានទេ សូមជ្រើសរើសរូបភាពផ្សេង។");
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

function getActiveFilter() {
  const activeBtn = document.querySelector(".filter-btn.active");
  return activeBtn ? activeBtn.dataset.filter : "all";
}

function renderEmptyState(title, desc) {
  productListEl.innerHTML = `
    <div class="empty-card">
      <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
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
  if (portType === "lightning") return "Lightning";
  if (portType === "type-c") return "Type-C";
  return "All Phones";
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
            <span class="product-badge">${product.tag || "Starter"}</span>
            <span class="port-label">${getPortLabel(product.portType)}</span>
          </div>
          <span class="zoom-hint">ពង្រីក</span>
        </div>

        <div class="product-body">
          <h3 class="product-title">${product.name}</h3>
          <ul class="product-items">
            ${(product.items || []).slice(0, 3).map((item) => `<li>${item}</li>`).join("")}
          </ul>
          <div class="product-footer">
            <span class="product-price">$${Number(product.price).toFixed(2)}</span>
            <button type="button" class="add-cart-btn" onclick="addToCart('${product.id}')">+ ដាក់កន្ត្រក</button>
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
  updateCartUI(false);
};

window.updateQty = function(productId, change) {
  const index = cart.findIndex((item) => item.id === productId);
  if (index === -1) return;

  cart[index].qty += change;
  if (cart[index].qty <= 0) {
    cart.splice(index, 1);
  }
  updateCartUI(true);
};

function updateCartUI(regenerateIfOpen = false) {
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
    stopPaymentLoops();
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
    khqrPaymentBox.classList.remove("hidden");

    if (regenerateIfOpen && !cartModal.classList.contains("hidden")) {
      createFreshKhqrSession(totalPrice);
    }
  }
}

openCartBtn.addEventListener("click", () => {
  initTelegramCapture();
  updateCartUI(false);
  cartModal.classList.remove("hidden");
  const totalPrice = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
  if (totalPrice > 0) createFreshKhqrSession(totalPrice);
});

viewCartBtn.addEventListener("click", () => {
  initTelegramCapture();
  updateCartUI(false);
  cartModal.classList.remove("hidden");
  const totalPrice = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
  if (totalPrice > 0) createFreshKhqrSession(totalPrice);
});

closeCartModalBtn.addEventListener("click", () => {
  cartModal.classList.add("hidden");
  stopPaymentLoops();
});

orderForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (cart.length === 0) return;

  await pollPaymentStatusOnce();

  const submitBtn = orderForm.querySelector(".submit-btn");
  submitBtn.disabled = true;
  submitBtn.textContent = "កំពុងបញ្ជូន...";

  const totalPrice = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
  const manualTg = customerTelegramInput ? customerTelegramInput.value.trim() : "";
  const finalTgHandle = manualTg
    ? (manualTg.startsWith("@") || manualTg.toLowerCase().startsWith("id:") ? manualTg : `@${manualTg}`)
    : capturedTelegramInfo.username;

  const orderData = {
    tranId: currentTranId,
    md5: currentMd5,
    items: [...cart],
    totalPrice,
    customerName: document.getElementById("customer-name").value.trim(),
    customerPhone: document.getElementById("customer-phone").value.trim(),
    customerAddress: document.getElementById("customer-address").value.trim(),
    paymentMethod: "KHQR",
    paymentStatus: (isAutoPaidVerified || paymentSlipDataUrl) ? "paid_confirmed" : "khqr_auto_pending",
    paymentSlip: paymentSlipDataUrl,
    telegramUsername: finalTgHandle || "គ្មាន",
    telegramUserId: capturedTelegramInfo.id
  };

  try {
    await window.StoreDB.createOrder(orderData);

    try {
      await fetch(`${PYTHON_PAYMENT_API}/api/orders/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(orderData)
      });
    } catch (pyErr) {
      console.warn("Python backend unreachable:", pyErr);
    }

    stopPaymentLoops();

    if (tg && tg.showAlert) {
      tg.showAlert("ការកម្ម៉ង់របស់អ្នកត្រូវបានបញ្ជូនរួចរាល់! ប្រព័ន្ធនឹងបន្ត Check KHQR របស់អ្នក។");
    } else {
      alert("ការកម្ម៉ង់របស់អ្នកត្រូវបានបញ្ជូនរួចរាល់!");
    }

    cart = [];
    paymentSlipDataUrl = "";
    currentTranId = "";
    currentMd5 = "";
    isAutoPaidVerified = false;
    slipPreviewImg.classList.add("hidden");
    updateCartUI(false);
    cartModal.classList.add("hidden");
    orderForm.reset();
    initTelegramCapture();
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
