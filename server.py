import base64
import io
import os
import time
import qrcode
import requests
from flask import Flask, jsonify, request
from flask_cors import CORS
from bakong_khqr import KHQR

app = Flask(__name__)
CORS(app)

BOT_TOKEN = os.environ.get("TELEGRAM_BOT_TOKEN", "9040505626:AAHpX5ABMMMu-wzarvbB-kmKVCToGp1Gzn8")
BAKONG_TOKEN = os.environ.get("BAKONG_TOKEN", "YOUR_BAKONG_OPEN_API_TOKEN")
BAKONG_ACCOUNT = os.environ.get("BAKONG_ACCOUNT", "your_account@bank")
MERCHANT_NAME = os.environ.get("MERCHANT_NAME", "CapCut Pro Store")
ADMIN_SECRET = os.environ.get("ADMIN_SECRET", "change-this-admin-key")

khqr = KHQR(BAKONG_TOKEN)

# Database គំរូក្នុង Memory (សម្រាប់ Production គួរប្រើ SQLite / PostgreSQL / Firebase)
# ដាក់ទំនិញឌីជីថល (Presets, Fonts, SFX) និងគណនីគំរូ ដើម្បីឱ្យហាងមានទំនិញលក់ភ្លាមៗ
PLANS = {
    "capcut_1m": {
        "id": "capcut_1m",
        "name": "CapCut Pro 1 ខែ (គណនីឯកជន)",
        "price_usd": 3.50,
        "stock": [
            "Email: pro_demo1@capcutkh.com | Pass: VIP@2026 (គណនីតេស្ត)",
            "Email: pro_demo2@capcutkh.com | Pass: VIP@2026 (គណនីតេស្ត)",
        ],
    },
    "capcut_3m": {
        "id": "capcut_3m",
        "name": "CapCut Pro 3 ខែ",
        "price_usd": 9.00,
        "stock": [
            "Email: pro3m_demo@capcutkh.com | Pass: VIP3M@2026 (គណនីតេស្ត)",
        ],
    },
    "capcut_1y": {
        "id": "capcut_1y",
        "name": "CapCut Pro 1 ឆ្នាំ",
        "price_usd": 28.00,
        "stock": [],
    },
    "preset_pack": {
        "id": "preset_pack",
        "name": "ឈុត Color Grading & LUTs (50+ Presets)",
        "price_usd": 1.50,
        "stock": [
            "Link Download: https://drive.google.com/drive/folders/preset-pack-kh",
            "Link Download: https://drive.google.com/drive/folders/preset-pack-kh",
            "Link Download: https://drive.google.com/drive/folders/preset-pack-kh",
            "Link Download: https://drive.google.com/drive/folders/preset-pack-kh",
            "Link Download: https://drive.google.com/drive/folders/preset-pack-kh",
        ],
    },
    "khmer_fonts": {
        "id": "khmer_fonts",
        "name": "កញ្ចប់ពុម្ពអក្សរខ្មែរស្អាតៗ 100+ Fonts",
        "price_usd": 2.00,
        "stock": [
            "Link Download: https://drive.google.com/drive/folders/khmer-fonts-pro",
            "Link Download: https://drive.google.com/drive/folders/khmer-fonts-pro",
            "Link Download: https://drive.google.com/drive/folders/khmer-fonts-pro",
            "Link Download: https://drive.google.com/drive/folders/khmer-fonts-pro",
            "Link Download: https://drive.google.com/drive/folders/khmer-fonts-pro",
        ],
    },
    "sfx_pack": {
        "id": "sfx_pack",
        "name": "កញ្ចប់ Sound Effects & Viral Overlays",
        "price_usd": 1.00,
        "stock": [
            "Link Download: https://drive.google.com/drive/folders/viral-sfx-pack",
            "Link Download: https://drive.google.com/drive/folders/viral-sfx-pack",
            "Link Download: https://drive.google.com/drive/folders/viral-sfx-pack",
            "Link Download: https://drive.google.com/drive/folders/viral-sfx-pack",
            "Link Download: https://drive.google.com/drive/folders/viral-sfx-pack",
        ],
    },
}

SALES_HISTORY = []
PROCESSED_MD5 = set()


def send_telegram_message(chat_id: int, text: str):
    url = f"https://api.telegram.org/bot{BOT_TOKEN}/sendMessage"
    requests.post(
        url,
        json={"chat_id": chat_id, "text": text, "parse_mode": "Markdown"},
        timeout=10,
    )


def qr_to_base64_png(qr_string: str) -> str:
    img = qrcode.make(qr_string)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    encoded = base64.b64encode(buf.getvalue()).decode("utf-8")
    return f"data:image/png;base64,{encoded}"


@app.get("/api/plans")
def get_plans():
    public_plans = [
        {
            "id": p["id"],
            "name": p["name"],
            "price_usd": p["price_usd"],
            "stock": len(p["stock"]),
        }
        for p in PLANS.values()
    ]
    return jsonify({"plans": public_plans})


@app.post("/api/create-khqr")
def create_khqr():
    body = request.get_json(force=True)
    plan_id = body.get("plan_id")
    chat_id = body.get("chat_id")

    plan = PLANS.get(plan_id)
    if not plan or not chat_id:
        return jsonify({"error": "ទិន្នន័យមិនត្រឹមត្រូវ"}), 400
    if len(plan["stock"]) == 0:
        return jsonify({"error": "ស្តុកគណនីសម្រាប់កញ្ចប់នេះអស់ហើយ"}), 400

    bill_number = f"CC{int(time.time())}"
    qr_string = khqr.create_qr(
        bank_account=BAKONG_ACCOUNT,
        merchant_name=MERCHANT_NAME,
        merchant_city="Phnom Penh",
        amount=float(plan["price_usd"]),
        currency="USD",
        store_label=MERCHANT_NAME,
        phone_number="85512345678",
        bill_number=bill_number,
        terminal_label="MiniApp",
        static=False,
    )
    md5_hash = khqr.generate_md5(qr_string)

    return jsonify({
        "bill_number": bill_number,
        "md5": md5_hash,
        "qr_string": qr_string,
        "qr_image_base64": qr_to_base64_png(qr_string),
    })


@app.post("/api/verify-payment")
def verify_payment():
    body = request.get_json(force=True)
    md5_hash = body.get("md5")
    chat_id = body.get("chat_id")
    plan_id = body.get("plan_id")
    bill_number = body.get("bill_number")

    if not md5_hash or not chat_id or not plan_id:
        return jsonify({"paid": False, "error": "Missing fields"}), 400

    if md5_hash in PROCESSED_MD5:
        return jsonify({"paid": True})

    status = khqr.check_payment(md5_hash)
    if status != "PAID":
        return jsonify({"paid": False})

    plan = PLANS.get(plan_id)
    if not plan or len(plan["stock"]) == 0:
        send_telegram_message(
            int(chat_id),
            f"ទូទាត់ជោគជ័យ (Bill: `{bill_number}`) ប៉ុន្តែស្តុកអស់បណ្តោះអាសន្ន។ សូមទាក់ទង Admin។",
        )
        return jsonify({"paid": True})

    account = plan["stock"].pop(0)
    PROCESSED_MD5.add(md5_hash)

    SALES_HISTORY.append({
        "bill_number": bill_number,
        "chat_id": chat_id,
        "plan_name": plan["name"],
        "price_usd": plan["price_usd"],
        "account": account,
        "timestamp": int(time.time()),
    })

    send_telegram_message(
        int(chat_id),
        f"*ទូទាត់ប្រាក់ជោគជ័យ!*\n\n"
        f"• លេខវិក្កយបត្រ៖ `{bill_number}`\n"
        f"• កញ្ចប់៖ *{plan['name']}*\n"
        f"• តម្លៃ៖ *${plan['price_usd']:.2f}*\n\n"
        f"*គណនី / តំណភ្ជាប់របស់អ្នក៖*\n`{account}`\n\n"
        f"អរគុណសម្រាប់ការទិញ!",
    )

    return jsonify({"paid": True})


# --- ENDPOINTS សម្រាប់ STANDALONE ADMIN DASHBOARD ---
def is_authorized(req):
    return req.headers.get("X-Admin-Key") == ADMIN_SECRET


@app.post("/api/admin/login")
def admin_login():
    body = request.get_json(force=True)
    if body.get("secret") == ADMIN_SECRET:
        return jsonify({"ok": True})
    return jsonify({"error": "Invalid secret"}), 401


@app.get("/api/admin/overview")
def admin_overview():
    if not is_authorized(request):
        return jsonify({"error": "Unauthorized"}), 401

    total_revenue = sum(item["price_usd"] for item in SALES_HISTORY)
    return jsonify({
        "plans": list(PLANS.values()),
        "sales": SALES_HISTORY,
        "total_revenue_usd": total_revenue,
    })


@app.post("/api/admin/stock")
def admin_add_stock():
    if not is_authorized(request):
        return jsonify({"error": "Unauthorized"}), 401

    body = request.get_json(force=True)
    plan_id = body.get("plan_id")
    accounts = body.get("accounts", [])

    if plan_id not in PLANS or not isinstance(accounts, list):
        return jsonify({"error": "Invalid input"}), 400

    cleaned = [acc.strip() for acc in accounts if acc.strip()]
    PLANS[plan_id]["stock"].extend(cleaned)
    return jsonify({"added": len(cleaned), "stock_count": len(PLANS[plan_id]["stock"])})


@app.post("/api/admin/plan")
def admin_upsert_plan():
    if not is_authorized(request):
        return jsonify({"error": "Unauthorized"}), 401

    body = request.get_json(force=True)
    plan_id = body.get("id", "").strip()
    name = body.get("name", "").strip()
    price_usd = float(body.get("price_usd", 0))

    if not plan_id or not name or price_usd <= 0:
        return jsonify({"error": "Invalid plan data"}), 400

    existing_stock = PLANS[plan_id]["stock"] if plan_id in PLANS else []
    PLANS[plan_id] = {
        "id": plan_id,
        "name": name,
        "price_usd": price_usd,
        "stock": existing_stock,
    }
    return jsonify({"ok": True, "plan": PLANS[plan_id]})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
