const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
if (tg) tg.expand();

const PYTHON_PAYMENT_API = "https://creator-gear-miniapp.onrender.com";
const SELLER_TG_BOT = "hoeunleanghakk";
const QR_EXPIRY_SECONDS = 5 * 60;
const SUCCESS_MODAL_SECONDS = 10;
const WISHLIST_KEY = "LEANGHAKSHOP_WISHLIST_V1";
const ORDERS_KEY = "LEANGHAKSHOP_MY_ORDERS_V1";

const DEFAULT_KIT_IMAGE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240">
      <rect width="320" height="240" fill="#e2e8f0"/>
      <rect x="115" y="64" width="90" height="64" rx="12" fill="#0284c7"/>
      <text x="160" y="164" text-anchor="middle" fill="#475569" font-size="13" font-weight="bold">Creator Starter Kit</text>
    </svg>`
  );

const STARTER_BUNDLES = [
  {
   
  }
];

let allProducts = [];
let cart = [];
let wishlist = JSON.parse(localStorage.getItem(WISHLIST_KEY) || "[]");
let myOrders = JSON.parse(localStorage.getItem(ORDERS_KEY) || "[]");
let paymentSlipDataUrl = "";
let currentTranId = "";
let currentMd5 = "";
let currentDeeplink = "";
let remainingSeconds = QR_EXPIRY_SECONDS;
let isAutoPaidVerified = false;
let isSubmittingOrder = false;
let qrTimerInterval = null;
let autoCheckInterval = null;
let successModalTimer = null;
let successCountdownInterval = null;

let capturedTelegramInfo = { id: null, username: "គ្មាន", fullName: "" };

const productListEl = document.getElementById("product-list");
const comboStripEl = document.getElementById("combo-strip");
const searchInputEl = document.getElementById("search-input");
const visibleCountEl = document.getElementById("visible-count");
const filterBtns = document.querySelectorAll(".filter-btn");

const cartBadge = document.getElementById("cart-badge");
const navCartSubtotal = document.getElementById("nav-cart-subtotal");
const wishlistCountEl = document.getElementById("wishlist-count");
const floatingCartBar = document.getElementById("floating-cart-bar");
const floatingCount = document.getElementById("floating-count");
const floatingTotal = document.getElementById("floating-total");

const cartModal = document.getElementById("cart-modal");
const cartItemsContainer = document.getElementById("cart-items-container");
const cartSummaryBox = document.getElementById("cart-summary-box");
const cartSubtotalEl = document.getElementById("cart-subtotal");
const cartDeliveryFeeEl = document.getElementById("cart-delivery-fee");
const cartGrandTotal = document.getElementById("cart-grand-total");

const deliveryZoneEl = document.getElementById("delivery-zone");
const provinceGroupEl = document.getElementById("province-group");
const courierGroupEl = document.getElementById("courier-group");
const verifyPaymentBtn = document.getElementById("verify-payment-btn");
const regenerateQrBtn = document.getElementById("regenerate-qr-btn");
const copyAccBtn = document.getElementById("copy-acc-btn");
const autoCheckStatusBox = document.getElementById("auto-check-status-box");
const autoCheckText = document.getElementById("auto-check-text");
const khqrTimerBadge = document.getElementById("khqr-timer-badge");
const khqrAmountDisplay = document.getElementById("khqr-amount-display");
const khqrQrImg = document.getElementById("khqr-qr-img");
const khqrTranLabel = document.getElementById("khqr-tran-label");
const khqrAccountNumber = document.getElementById("khqr-account-number");
const orderFormEl = document.getElementById("order-form");
const submitOrderBtn = orderFormEl ? orderFormEl.querySelector('button[type="submit"]') : null;

const qvModal = document.getElementById("quick-view-modal");
const infoModal = document.getElementById("info-modal");

function initTelegramCapture() {
  const tgUser = tg && tg.initDataUnsafe ? tg.initDataUnsafe.user : null;
  const tgId = tgUser && tgUser.id ? tgUser.id : null;
  const rawUser = tgUser && tgUser.username ? tgUser.username.replace(/^@+/, "") : "";
  const fullName = tgUser ? `${tgUser.first_name || ""} ${tgUser.last_name || ""}`.trim() : "";

  capturedTelegramInfo = {
    id: tgId,
    username: rawUser ? `@${rawUser}` : (tgId ? `ID:${tgId}` : "គ្មាន"),
    fullName
  };

  document.getElementById("tg-detected-badge").textContent = tgId
    ? `Telegram: ${capturedTelegramInfo.username}`
    : "បើកតាម Browser";
  document.getElementById("tg-account-display").textContent =
    `${capturedTelegramInfo.username} (ID: ${tgId || "Browser"})`;
  if (fullName && !document.getElementById("customer-name").value) {
    document.getElementById("customer-name").value = fullName;
  }
}
initTelegramCapture();

function getDeliveryFee() {
  return deliveryZoneEl && deliveryZoneEl.value === "province" ? 2.5 : 1.5;
}

deliveryZoneEl.addEventListener("change", () => {
  const isProvince = deliveryZoneEl.value === "province";
  provinceGroupEl.classList.toggle("hidden", !isProvince);
  courierGroupEl.classList.toggle("hidden", !isProvince);
  updateCartUI(true);
});

function buildAskSellerUrl(productName) {
  const text = encodeURIComponent(`សួស្តី LEANGHAKSHOP! ចង់សួរព័ត៌មានបន្ថែមអំពី៖ ${productName}`);
  return `https://t.me/${SELLER_TG_BOT}?text=${text}`;
}
function renderCombos() {
  const bundles = Array.isArray(window.STARTER_BUNDLES)
    ? window.STARTER_BUNDLES
    : (typeof STARTER_BUNDLES !== "undefined" ? STARTER_BUNDLES : []);

  const strip = document.getElementById("combo-strip") || document.querySelector(".combo-strip");
  if (!bundles.length) {
    if (strip) {
      strip.innerHTML = "";
      strip.style.display = "none";
    }
    return;
  }
  // ...
}
window.addBundleToCart = function(bundleId) {
  const b = STARTER_BUNDLES.find((x) => x.id === bundleId);
  if (!b) return;
  const existing = cart.find((c) => c.id === b.id);
  if (existing) existing.qty += 1;
  else cart.push({ id: b.id, name: b.name, price: b.price, imageUrl: DEFAULT_KIT_IMAGE, qty: 1 });
  updateCartUI(false);
};

function getActiveFilter() {
  const active = document.querySelector(".filter-btn.active");
  return active ? active.dataset.filter : "all";
}

function parsePriceValue(p) {
  const raw = p?.price ?? p?.priceUsd ?? p?.amount ?? 0;
  const cleaned = Number(String(raw).replace(/[^0-9.]/g, ""));
  return Number.isFinite(cleaned) ? cleaned : 0;
}

function renderProducts(filterType = "all") {
  const query = (searchInputEl?.value || "").trim().toLowerCase();
  const sourceList =
    Array.isArray(allProducts) && allProducts.length
      ? allProducts
      : (Array.isArray(window.PRODUCTS) ? window.PRODUCTS : []);

  const filtered = sourceList.filter((p) => {
    if (!p || typeof p !== "object") return false;

    const name = String(p.name ?? p.title ?? "").trim();
    const hay = `${p.id ?? ""} ${name} ${p.tag ?? ""} ${p.badge ?? ""} ${p.category ?? ""}`.toLowerCase();

    // ដកតែ Combo Starter bundle ចេញ
    if (hay.includes("combo starter") || hay.includes("tripod + wireless mic")) {
      return false;
    }

    const port = p.portType || "both";
    const matchPort = !filterType || filterType === "all" || port === filterType || port === "both";
    if (!matchPort) return false;

    if (!query) return true;
    return (
      name.toLowerCase().includes(query) ||
      (Array.isArray(p.items) ? p.items : []).some((i) =>
        String(i).toLowerCase().includes(query)
      )
    );
  });

  if (visibleCountEl) {
    visibleCountEl.textContent = `${filtered.length} ឈុត`;
  }
  if (!productListEl) return;

  if (!filtered.length) {
    productListEl.innerHTML = `<div class="empty-state">រកមិនឃើញផលិតផលទេ</div>`;
    return;
  }

  productListEl.innerHTML = filtered
    .map((product) => {
      const name = String(product.name ?? product.title ?? "ផលិតផល").trim();
      const imgSrc = (product.imageUrl || product.image || "").trim() || DEFAULT_KIT_IMAGE;
      const stockNum = Number.isFinite(Number(product.stock)) ? Number(product.stock) : 5;
      const isFav = Array.isArray(wishlist) && wishlist.includes(product.id);
      const priceNum = parsePriceValue(product);
      const compareNum = parsePriceValue({ price: product.comparePrice });
      const compareHtml =
        compareNum > priceNum ? `<small class="compare-price">$${compareNum.toFixed(2)}</small>` : "";

      const itemsHtml =
        Array.isArray(product.items) && product.items.length
          ? `<ul class="product-items">${product.items.map((i) => `<li>${i}</li>`).join("")}</ul>`
          : "";

      const safeName = name.replace(/'/g, "\\'");
      const priceText = `$${priceNum.toFixed(2)}`;

      return `
        <div class="product-card">
          <div class="product-image-wrap" onclick="openQuickView('${product.id}')">
            <img src="${imgSrc}" alt="${name}" loading="lazy">
            <div class="image-overlay-badges">
              <span class="product-badge">${product.tag || product.badge || "Best Seller"}</span>
              <span class="stock-badge">ស្តុក ${stockNum}</span>
            </div>
            <button type="button" class="wish-btn ${isFav ? "active" : ""}" onclick="event.stopPropagation(); toggleWishlist('${product.id}')">♥</button>
          </div>
          <div class="product-body">
            <h3 class="product-title" onclick="openQuickView('${product.id}')">${name}</h3>
            ${itemsHtml}
            <div class="product-footer">
              <div class="price-wrap">
                <strong class="price">${priceText}</strong>
                ${compareHtml}
              </div>
              <button type="button" class="add-cart-btn" onclick="addToCart('${product.id}')">+ កន្ត្រក</button>
            </div>
            <div class="product-actions-row">
              <button type="button" class="ask-link" onclick="askSellerDirect('${safeName}', '${priceText}')">សួរអ្នកលក់</button>
            </div>
          </div>
        </div>
      `;
    })
    .join("");
}

window.toggleWishlist = function(id) {
  if (wishlist.includes(id)) wishlist = wishlist.filter((x) => x !== id);
  else wishlist.push(id);
  localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist));
  wishlistCountEl.textContent = wishlist.length;
  renderProducts(getActiveFilter());
};

window.openQuickView = function(productId) {
  const prod = [...STARTER_BUNDLES, ...allProducts].find((p) => p.id === productId);
  if (!prod) return;

  document.getElementById("qv-title").textContent = prod.name;
  document.getElementById("qv-img").src = (prod.imageUrl || "").trim() || DEFAULT_KIT_IMAGE;
  document.getElementById("qv-price").textContent = `$${Number(prod.price).toFixed(2)}`;
  document.getElementById("qv-stock").textContent = `នៅសល់ ${Number(prod.stock ?? 5)} ឈុត`;
  document.getElementById("qv-dimensions").textContent = prod.dimensions || "ទំហំស្តង់ដារ";
  document.getElementById("qv-battery").textContent = prod.battery || "4-6 ម៉ោង (ឬ Plug & Play)";
  document.getElementById("qv-items-list").innerHTML = (prod.items || []).map((i) => `<li>${i}</li>`).join("");

  const audioBox = document.getElementById("qv-audio-box");
  const audioPlayer = document.getElementById("qv-audio-player");
  if (prod.audioSampleUrl) {
    audioPlayer.src = prod.audioSampleUrl;
    audioBox.classList.remove("hidden");
  } else {
    audioBox.classList.add("hidden");
  }

  document.getElementById("qv-add-cart-btn").onclick = () => {
    addToCart(prod.id);
    qvModal.classList.add("hidden");
  };
  document.getElementById("qv-ask-seller-btn").href = buildAskSellerUrl(prod.name);
  qvModal.classList.remove("hidden");
};

document.getElementById("close-qv-btn").addEventListener("click", () => qvModal.classList.add("hidden"));

function clearSuccessTimers() {
  if (successModalTimer) clearTimeout(successModalTimer);
  if (successCountdownInterval) clearInterval(successCountdownInterval);
  successModalTimer = null;
  successCountdownInterval = null;
}

function openInfoModal(title, html) {
  clearSuccessTimers();
  document.getElementById("info-modal-title").textContent = title;
  document.getElementById("info-modal-body").innerHTML = html;
  infoModal.classList.remove("hidden");
}

document.getElementById("close-info-modal").addEventListener("click", () => {
  clearSuccessTimers();
  infoModal.classList.add("hidden");
});

document.getElementById("open-wishlist-btn").addEventListener("click", () => {
  const items = [...STARTER_BUNDLES, ...allProducts].filter((p) => wishlist.includes(p.id));
  const body = items.length
    ? items.map((p) => `<div class="info-row"><span>${p.name} ($${Number(p.price).toFixed(2)})</span><button type="button" class="btn-mini" onclick="addToCart('${p.id}')">+ កន្ត្រក</button></div>`).join("")
    : `<p class="muted-note">មិនទាន់មានទំនិញក្នុង Wishlist ទេ។</p>`;
  openInfoModal("Wishlist / រក្សាទុកទុកមើល", body);
});

document.getElementById("open-orders-btn").addEventListener("click", () => {
  const body = myOrders.length
    ? myOrders.map((o) => `
      <div class="order-hist-card">
        <strong>${o.tranId || o.id}</strong> — <span class="status-pill">${o.statusLabel}</span>
        <div>${o.province} • $${Number(o.grandTotal).toFixed(2)}</div>
      </div>`).join("")
    : `<p class="muted-note">មិនទាន់មានប្រវត្តិបញ្ជាទិញទេ។</p>`;
  openInfoModal("Orders / ប្រវត្តិបញ្ជាទិញ", body);
});

document.querySelectorAll(".footer-link-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const type = btn.dataset.policy;
    if (type === "warranty") {
      openInfoModal("Warranty / ការធានា", "<p>ធានា 30 ថ្ងៃលើបញ្ហាបច្ចេកទេសពីរោងចក្រ (មិនរាប់បញ្ចូលការធ្លាក់បែក ឬជ្រាបទឹកក្រៅកម្រិត)។</p>");
    } else {
      openInfoModal("Return Policy", "<p>អាចប្តូរក្នុងរយៈពេល 7 ថ្ងៃ ប្រសិនបើទំនិញនៅដដែល មិនទាន់ប្រើប្រាស់ និងមានប្រអប់ពេញលេញ។</p>");
    }
  });
});

function stopPaymentLoops() {
  if (qrTimerInterval) clearInterval(qrTimerInterval);
  if (autoCheckInterval) clearInterval(autoCheckInterval);
  qrTimerInterval = null;
  autoCheckInterval = null;
}

function setAutoCheckState(state, msg) {
  autoCheckStatusBox.classList.remove("checking", "paid");
  autoCheckStatusBox.classList.add(state === "paid" ? "paid" : "checking");
  isAutoPaidVerified = state === "paid";
  autoCheckText.textContent = msg;
}

function buildOrderPayload() {
  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const deliveryFee = getDeliveryFee();
  const grandTotal = subtotal + deliveryFee;
  const province = deliveryZoneEl.value === "pp" ? "ភ្នំពេញ" : document.getElementById("delivery-province").value;
  const courier = deliveryZoneEl.value === "province"
    ? (document.getElementById("delivery-courier").value.trim() || "ដឹកតាមខេត្ត")
    : "ដឹកក្នុងក្រុង";

  const customerName = document.getElementById("customer-name").value.trim();
  const customerPhone = document.getElementById("customer-telegram").value.trim();
  const rawAddress = document.getElementById("customer-address").value.trim();

  return {
    grandTotal,
    rawAddress,
    payload: {
      tranId: currentTranId,
      md5: currentMd5,
      deeplink: currentDeeplink,
      items: [...cart],
      totalPrice: grandTotal,
      deliveryFee,
      province,
      courier,
      trackingPhone: customerPhone,
      customerPhone,
      customerName: customerName || capturedTelegramInfo.fullName || capturedTelegramInfo.username,
      customerAddress: `${province} (${courier}) - ${rawAddress || "មិនទាន់បញ្ជាក់ទីតាំង"}`,
      paymentMethod: "KHQR",
      paymentStatus: "paid_confirmed",
      deliveryStatus: "Paid",
      status: "pending",
      paymentSlip: paymentSlipDataUrl,
      telegramUsername: capturedTelegramInfo.username,
      telegramUserId: capturedTelegramInfo.id
    }
  };
}

function showSuccessToastAndClose(tranId, grandTotal) {
  stopPaymentLoops();
  cartModal.classList.add("hidden");
  clearSuccessTimers();

  let secondsLeft = SUCCESS_MODAL_SECONDS;

  const successHtml = `
    <div class="payment-success-card">
      <div class="success-badge-row">
        <span class="success-tick-pill">
          <svg viewBox="0 0 20 20" class="pill-tick-icon" aria-hidden="true">
            <path d="M4.5 10.5l3.8 3.8 7.2-7.8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          Payment Success
        </span>
      </div>

      <div class="success-check-ring" aria-hidden="true">
        <svg viewBox="0 0 64 64" class="checkmark-svg">
          <circle class="checkmark-bg" cx="32" cy="32" r="28" />
          <circle class="checkmark-circle" cx="32" cy="32" r="28" fill="none" />
          <path class="checkmark-check" fill="none" d="M18.5 33.5l9 9 18.5-19.5" />
        </svg>
      </div>

      <h3 class="success-title">Payment Success</h3>
      <p class="success-subtitle">ការទូទាត់ KHQR ជោគជ័យ ហើយការកម្ម៉ង់ត្រូវបានបញ្ជូនស្វ័យប្រវត្តិ។</p>

      <div class="success-meta">
        <div>
          <span>ស្ថានភាព</span>
          <strong class="paid-text">✓ Payment Success</strong>
        </div>
        <div>
          <span>កូដប្រតិបត្តិការ</span>
          <strong>${tranId || "-"}</strong>
        </div>
        <div>
          <span>ទឹកប្រាក់សរុប</span>
          <strong>$${Number(grandTotal).toFixed(2)}</strong>
        </div>
      </div>

      <div class="success-progress-wrap">
        <div id="success-progress-bar" class="success-progress-bar"></div>
      </div>

      <div class="success-countdown">
        បិទស្វ័យប្រវត្តិក្នុង <span id="success-sec-count">${secondsLeft}</span>s
      </div>

      <button type="button" id="success-close-now-btn" class="success-close-btn">
        ✓ Payment Success • បិទឥឡូវនេះ
      </button>
    </div>
  `;

  document.getElementById("info-modal-title").textContent = "Payment Success";
  document.getElementById("info-modal-body").innerHTML = successHtml;
  infoModal.classList.remove("hidden");

  requestAnimationFrame(() => {
    const bar = document.getElementById("success-progress-bar");
    if (bar) {
      bar.style.transition = `width ${SUCCESS_MODAL_SECONDS}s linear`;
      bar.style.width = "0%";
    }
  });

  const closeNow = () => {
    clearSuccessTimers();
    infoModal.classList.add("hidden");
  };

  const closeBtn = document.getElementById("success-close-now-btn");
  if (closeBtn) closeBtn.addEventListener("click", closeNow, { once: true });

  successCountdownInterval = setInterval(() => {
    secondsLeft -= 1;
    const el = document.getElementById("success-sec-count");
    if (el) el.textContent = String(Math.max(0, secondsLeft));
    if (secondsLeft <= 0) {
      clearInterval(successCountdownInterval);
      successCountdownInterval = null;
    }
  }, 1000);

  successModalTimer = setTimeout(closeNow, SUCCESS_MODAL_SECONDS * 1000);
}

async function submitOrderNow(autoTriggered = false) {
  if (!cart.length || isSubmittingOrder) return false;

  const { grandTotal, payload } = buildOrderPayload();
  if (autoTriggered && !document.getElementById("customer-telegram").value.trim()) {
    payload.customerPhone = capturedTelegramInfo.username || "Telegram";
    payload.trackingPhone = payload.customerPhone;
  }

  isSubmittingOrder = true;
  stopPaymentLoops();
  if (submitOrderBtn) submitOrderBtn.disabled = true;

  try {
    await window.StoreDB.createOrder(payload);
    try {
      await fetch(`${PYTHON_PAYMENT_API}/api/orders/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
    } catch {
      // offline python server
    }

    myOrders.unshift({ ...payload, id: payload.tranId, grandTotal, statusLabel: "Paid" });
    localStorage.setItem(ORDERS_KEY, JSON.stringify(myOrders.slice(0, 30)));

    cart = [];
    paymentSlipDataUrl = "";
    currentDeeplink = "";
    isAutoPaidVerified = false;
    updateCartUI(false);
    showSuccessToastAndClose(payload.tranId, grandTotal);
    return true;
  } finally {
    isSubmittingOrder = false;
    if (submitOrderBtn) submitOrderBtn.disabled = false;
  }
}

async function pollPaymentStatusOnce(manualClick = false) {
  if (!currentTranId || isSubmittingOrder) return;
  if (manualClick) setAutoCheckState("checking", "កំពុង Verify Payment ជាមួយ Bakong / Server...");
  try {
    const res = await fetch(`${PYTHON_PAYMENT_API}/api/payway/status/${encodeURIComponent(currentTranId)}`);
    if (!res.ok) throw new Error("offline");
    const data = await res.json();
    if (data && data.status === "paid") {
      stopPaymentLoops();
      setAutoCheckState("paid", "✓ Payment Success! កំពុងបញ្ចប់ការកម្ម៉ង់ស្វ័យប្រវត្តិ...");
      await submitOrderNow(true);
      return;
    }
  } catch {
    // fallback message on manual verify
  }
  if (manualClick && !isAutoPaidVerified) {
    setAutoCheckState("checking", "មិនទាន់ឃើញការទូទាត់ ឬអាចភ្ជាប់ Slip ដើម្បីផ្ទៀងផ្ទាត់។");
  }
}

verifyPaymentBtn.addEventListener("click", () => pollPaymentStatusOnce(true));

copyAccBtn.addEventListener("click", async () => {
  const clean = (khqrAccountNumber.textContent || "").replace(/\s+/g, "");
  try {
    await navigator.clipboard.writeText(clean);
    copyAccBtn.textContent = "Copied!";
    setTimeout(() => { copyAccBtn.textContent = "Copy"; }, 1500);
  } catch {
    alert("លេខគណនី៖ " + khqrAccountNumber.textContent);
  }
});

function openKhqrCheckout() {
  if (!currentDeeplink) return;
  if (tg && tg.openLink) tg.openLink(currentDeeplink);
  else window.open(currentDeeplink, "_blank", "noopener");
}
window.openKhqrCheckout = openKhqrCheckout;

async function createFreshKhqrSession(grandTotal) {
  currentTranId = `CG${Date.now()}`;
  currentMd5 = "";
  currentDeeplink = "";
  khqrAmountDisplay.textContent = `$${Number(grandTotal).toFixed(2)}`;
  khqrTranLabel.textContent = `កូដ៖ ${currentTranId}`;
  khqrQrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(currentTranId + "|" + grandTotal.toFixed(2))}`;

  stopPaymentLoops();
  remainingSeconds = QR_EXPIRY_SECONDS;
  khqrTimerBadge.textContent = "05:00";
  setAutoCheckState("checking", "កំពុងបង្កើត QR ពី KHQRPay API...");

  try {
    const res = await fetch(`${PYTHON_PAYMENT_API}/api/payment-info`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: grandTotal,
        telegramUserId: capturedTelegramInfo.id,
        telegramUsername: capturedTelegramInfo.username
      })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    if (data && data.success) {
      currentTranId = data.tranId || currentTranId;
      currentMd5 = data.md5 || "";
      currentDeeplink = data.deeplink || data.checkoutUrl || "";
      khqrTranLabel.textContent = `កូដ៖ ${currentTranId}`;
      if (data.accountNumber) khqrAccountNumber.textContent = data.accountNumber;
      if (data.qrImageUrl) khqrQrImg.src = data.qrImageUrl;

      if (data.ttlSeconds) {
        remainingSeconds = Math.max(10, Number(data.ttlSeconds));
      }
      if (data.status === "paid") {
        setAutoCheckState("paid", "✓ Payment Success! កំពុងបញ្ចប់ការកម្ម៉ង់ស្វ័យប្រវត្តិ...");
        await submitOrderNow(true);
        return;
      }
      if (data.providerUsed) {
        setAutoCheckState("checking", "កំពុង Check ការទូទាត់ KHQR ស្វ័យប្រវត្តិ...");
      } else {
        setAutoCheckState("checking", `⚠️ Fallback QR: ${data.providerError || "ពិនិត្យ API Key / Server"}`);
      }
    }
  } catch (err) {
    console.warn("Payment API error:", err);
    setAutoCheckState("checking", "⚠️ មិនអាចភ្ជាប់ Python Payment Server (127.0.0.1:5000)");
  }

  qrTimerInterval = setInterval(() => {
    remainingSeconds -= 1;
    const m = String(Math.max(0, Math.floor(remainingSeconds / 60))).padStart(2, "0");
    const s = String(Math.max(0, remainingSeconds % 60)).padStart(2, "0");
    khqrTimerBadge.textContent = `${m}:${s}`;
    if (remainingSeconds <= 0) createFreshKhqrSession(grandTotal);
  }, 1000);
  autoCheckInterval = setInterval(() => pollPaymentStatusOnce(false), 5000);
}

regenerateQrBtn.addEventListener("click", () => {
  const grand = cart.reduce((s, i) => s + i.price * i.qty, 0) + getDeliveryFee();
  if (cart.length) createFreshKhqrSession(grand);
});

window.addToCart = function(productId) {
  const prod = [...STARTER_BUNDLES, ...allProducts].find((p) => p.id === productId);
  if (!prod) return;
  const ex = cart.find((c) => c.id === prod.id);
  if (ex) ex.qty += 1;
  else cart.push({ id: prod.id, name: prod.name, price: Number(prod.price), imageUrl: prod.imageUrl || DEFAULT_KIT_IMAGE, qty: 1 });
  updateCartUI(false);
};

window.updateQty = function(productId, delta) {
  const idx = cart.findIndex((c) => c.id === productId);
  if (idx === -1) return;
  cart[idx].qty += delta;
  if (cart[idx].qty <= 0) cart.splice(idx, 1);
  updateCartUI(true);
};

function updateCartUI(regen) {
  const totalQty = cart.reduce((s, i) => s + i.qty, 0);
  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const fee = cart.length ? getDeliveryFee() : 0;
  const grandTotal = subtotal + fee;

  if (totalQty > 0) {
    cartBadge.textContent = totalQty;
    cartBadge.classList.remove("hidden");
    navCartSubtotal.textContent = `$${subtotal.toFixed(2)}`;
    navCartSubtotal.classList.remove("hidden");
    floatingCartBar.classList.remove("hidden");
    floatingCount.textContent = `${totalQty} ឈុត`;
    floatingTotal.textContent = `$${grandTotal.toFixed(2)}`;
  } else {
    cartBadge.classList.add("hidden");
    navCartSubtotal.classList.add("hidden");
    floatingCartBar.classList.add("hidden");
    stopPaymentLoops();
  }

  if (!cart.length) {
    cartItemsContainer.innerHTML = `<div class="empty-card"><h3>កន្ត្រកទំនិញនៅទទេ</h3></div>`;
    cartSummaryBox.classList.add("hidden");
    return;
  }

  cartItemsContainer.innerHTML = cart.map((i) => `
    <div class="cart-item">
      <div><h4>${i.name}</h4><span>$${(i.price * i.qty).toFixed(2)}</span></div>
      <div class="qty-controls">
        <button type="button" class="qty-btn" onclick="updateQty('${i.id}', -1)">-</button>
        <span>${i.qty}</span>
        <button type="button" class="qty-btn" onclick="updateQty('${i.id}', 1)">+</button>
      </div>
    </div>
  `).join("");

  cartSubtotalEl.textContent = `$${subtotal.toFixed(2)}`;
  cartDeliveryFeeEl.textContent = `$${fee.toFixed(2)}`;
  cartGrandTotal.textContent = `$${grandTotal.toFixed(2)}`;
  cartSummaryBox.classList.remove("hidden");

  if (regen && !cartModal.classList.contains("hidden")) createFreshKhqrSession(grandTotal);
}

document.getElementById("open-cart-btn").addEventListener("click", () => {
  updateCartUI(false);
  cartModal.classList.remove("hidden");
  const grand = cart.reduce((s, i) => s + i.price * i.qty, 0) + getDeliveryFee();
  if (cart.length) createFreshKhqrSession(grand);
});
document.getElementById("view-cart-btn").addEventListener("click", () => document.getElementById("open-cart-btn").click());
document.getElementById("close-cart-modal").addEventListener("click", () => { cartModal.classList.add("hidden"); stopPaymentLoops(); });

document.getElementById("payment-slip-file").addEventListener("change", async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  paymentSlipDataUrl = await window.StoreDB.compressImageFile(file, 640, 0.7);
  const img = document.getElementById("slip-preview-img");
  img.src = paymentSlipDataUrl;
  img.classList.remove("hidden");
  setAutoCheckState("paid", "✓ Payment Success! កំពុងបញ្ចប់ការកម្ម៉ង់ស្វ័យប្រវត្តិ...");
  await submitOrderNow(true);
});

if (submitOrderBtn) {
  submitOrderBtn.classList.add("hidden");
}

orderFormEl.addEventListener("submit", async (e) => {
  e.preventDefault();
  await submitOrderNow(false);
});

searchInputEl.addEventListener("input", () => renderProducts(getActiveFilter()));
filterBtns.forEach((btn) => btn.addEventListener("click", () => {
  filterBtns.forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  renderProducts(btn.dataset.filter);
}));

wishlistCountEl.textContent = wishlist.length;
renderCombos();
window.StoreDB.subscribeProducts((items) => {
  allProducts = items;
  renderProducts(getActiveFilter());
}, true);
