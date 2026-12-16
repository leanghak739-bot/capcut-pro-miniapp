const tg = window.Telegram?.WebApp;

if (tg) {
  tg.ready();
  tg.expand();
}

// ដាក់ Backend Server URL របស់អ្នកនៅទីនេះ (ឧ. https://your-backend-domain.com)
const API_BASE_URL = "https://your-backend-domain.com";

const tgUser = tg?.initDataUnsafe?.user || null;
const chatId = tgUser?.id || null;

let plans = [];
let selectedPlan = null;
let currentPayment = null;

const statusPillEl = document.getElementById("tg-status-pill");
const userAvatarEl = document.getElementById("user-avatar");
const userNameEl = document.getElementById("user-name");
const userIdTextEl = document.getElementById("user-id-text");

const storeViewEl = document.getElementById("store-view");
const checkoutViewEl = document.getElementById("checkout-view");
const doneViewEl = document.getElementById("done-view");
const bottomBarEl = document.getElementById("bottom-bar");

const plansGridEl = document.getElementById("plans-grid");
const selectedSummaryEl = document.getElementById("selected-summary");
const payNowBtnEl = document.getElementById("pay-now-btn");

const checkoutPlanTitleEl = document.getElementById("checkout-plan-title");
const checkoutPlanPriceEl = document.getElementById("checkout-plan-price");
const khqrImageEl = document.getElementById("khqr-image");
const khqrStringPreviewEl = document.getElementById("khqr-string-preview");
const paymentBillIdEl = document.getElementById("payment-bill-id");
const paymentStatusBoxEl = document.getElementById("payment-status-box");
const checkPaymentBtnEl = document.getElementById("check-payment-btn");
const backBtnEl = document.getElementById("back-btn");
const closeAppBtnEl = document.getElementById("close-app-btn");

function initUser() {
  if (tgUser) {
    const fullName = [tgUser.first_name, tgUser.last_name].filter(Boolean).join(" ");
    statusPillEl.textContent = "Telegram Linked";
    statusPillEl.className = "status-pill connected";
    userAvatarEl.textContent = (tgUser.first_name || "U").charAt(0).toUpperCase();
    userNameEl.textContent = fullName || "Telegram User";
    userIdTextEl.textContent = `Chat ID: ${tgUser.id}`;
  } else {
    statusPillEl.textContent = "No Telegram ID";
    statusPillEl.className = "status-pill offline";
    userNameEl.textContent = "សូមបើក Mini App តាម Telegram Bot";
    userIdTextEl.textContent = "មិនទាន់ភ្ជាប់ Chat ID";
  }
}

async function loadPlans() {
  plansGridEl.innerHTML = `<p class="plan-meta">កំពុងទាញបញ្ជីកញ្ចប់...</p>`;
  try {
    const res = await fetch(`${API_BASE_URL}/api/plans`);
    const data = await res.json();
    plans = data.plans || [];
    renderPlans();
  } catch {
    plansGridEl.innerHTML = `<p class="plan-meta">មិនអាចភ្ជាប់ទៅ Server ដើម្បីទាញកញ្ចប់បានទេ។</p>`;
  }
}

function renderPlans() {
  plansGridEl.innerHTML = "";
  if (plans.length === 0) {
    plansGridEl.innerHTML = `<p class="plan-meta">មិនទាន់មានកញ្ចប់លក់នៅឡើយទេ។</p>`;
    return;
  }

  plans.forEach((plan) => {
    const outOfStock = (plan.stock || 0) <= 0;
    const isSelected = selectedPlan?.id === plan.id;
    const card = document.createElement("div");
    card.className = `plan-item ${isSelected ? "selected" : ""} ${outOfStock ? "disabled" : ""}`;

    card.innerHTML = `
      <div>
        <div class="plan-name">${plan.name}</div>
        <div class="plan-meta">ស្តុកនៅសល់៖ ${plan.stock || 0} គណនី</div>
      </div>
      <div class="plan-price">$${Number(plan.price_usd).toFixed(2)}</div>
    `;

    if (!outOfStock) {
      card.addEventListener("click", () => {
        selectedPlan = plan;
        selectedSummaryEl.textContent = `${plan.name} ($${Number(plan.price_usd).toFixed(2)})`;
        payNowBtnEl.disabled = !chatId;
        renderPlans();
      });
    }

    plansGridEl.appendChild(card);
  });
}

payNowBtnEl.addEventListener("click", async () => {
  if (!selectedPlan || !chatId) return;

  payNowBtnEl.disabled = true;
  payNowBtnEl.textContent = "កំពុងបង្កើត KHQR...";

  try {
    const res = await fetch(`${API_BASE_URL}/api/create-khqr`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        plan_id: selectedPlan.id,
        chat_id: chatId
      })
    });
    const data = await res.json();

    if (!res.ok) {
      alert(data.error || "មិនអាចបង្កើត KHQR បានទេ");
      payNowBtnEl.disabled = false;
      payNowBtnEl.textContent = "បង្កើត QR";
      return;
    }

    currentPayment = data;
    checkoutPlanTitleEl.textContent = selectedPlan.name;
    checkoutPlanPriceEl.textContent = `$${Number(selectedPlan.price_usd).toFixed(2)}`;
    paymentBillIdEl.textContent = data.bill_number;
    khqrStringPreviewEl.textContent = data.qr_string;

    if (data.qr_image_base64) {
      khqrImageEl.src = data.qr_image_base64;
      khqrImageEl.classList.remove("hidden");
    } else {
      khqrImageEl.classList.add("hidden");
    }

    paymentStatusBoxEl.className = "alert-box waiting";
    paymentStatusBoxEl.textContent = "កំពុងរង់ចាំការទូទាត់... ស្កេន KHQR រួចចុច «ពិនិត្យការទូទាត់»។";

    storeViewEl.classList.add("hidden");
    bottomBarEl.classList.add("hidden");
    checkoutViewEl.classList.remove("hidden");
  } catch {
    alert("មានបញ្ហាការភ្ជាប់ទៅ Server។");
  } finally {
    payNowBtnEl.disabled = false;
    payNowBtnEl.textContent = "បង្កើត QR";
  }
});

checkPaymentBtnEl.addEventListener("click", async () => {
  if (!currentPayment?.md5) return;

  checkPaymentBtnEl.disabled = true;
  checkPaymentBtnEl.textContent = "កំពុងពិនិត្យជាមួយ Bakong...";

  try {
    const res = await fetch(`${API_BASE_URL}/api/verify-payment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        md5: currentPayment.md5,
        chat_id: chatId,
        plan_id: selectedPlan.id,
        bill_number: currentPayment.bill_number
      })
    });
    const data = await res.json();

    if (data.paid) {
      paymentStatusBoxEl.className = "alert-box success";
      paymentStatusBoxEl.textContent = "ទូទាត់ជោគជ័យ! Bot កំពុងផ្ញើគណនីទៅកាន់ឆាតរបស់អ្នក...";

      checkoutViewEl.classList.add("hidden");
      doneViewEl.classList.remove("hidden");
      await loadPlans();
    } else {
      paymentStatusBoxEl.className = "alert-box waiting";
      paymentStatusBoxEl.textContent = "មិនទាន់ឃើញការទូទាត់ចូលទេ។ សូមរង់ចាំបន្តិចរួចចុចម្តងទៀត។";
      checkPaymentBtnEl.disabled = false;
    }
  } catch {
    paymentStatusBoxEl.className = "alert-box waiting";
    paymentStatusBoxEl.textContent = "ពិនិត្យមិនបានសម្រេច។ សូមព្យាយាមម្តងទៀត។";
    checkPaymentBtnEl.disabled = false;
  } finally {
    checkPaymentBtnEl.textContent = "ពិនិត្យការទូទាត់ (Verify KHQR)";
  }
});

backBtnEl.addEventListener("click", () => {
  currentPayment = null;
  checkoutViewEl.classList.add("hidden");
  storeViewEl.classList.remove("hidden");
  bottomBarEl.classList.remove("hidden");
});

closeAppBtnEl.addEventListener("click", () => {
  if (tg) tg.close();
});

initUser();
loadPlans();