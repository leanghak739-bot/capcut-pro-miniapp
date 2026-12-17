<!DOCTYPE html>
<html lang="km">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>CREATOR GEAR - Admin Dashboard</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="admin.css">
</head>
<body>
  <div class="admin-wrapper">
    <header class="admin-header">
      <div class="brand">
        <div class="logo-box">
          <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
            <rect x="2" y="6" width="20" height="20" rx="6" fill="#0284c7"/>
            <path d="M22 12.5L29 8.5V23.5L22 19.5V12.5Z" fill="#38BDF8"/>
            <polygon points="10,11 17,16 10,21" fill="#FFFFFF"/>
          </svg>
        </div>
        <div>
          <h1>CREATOR GEAR ADMIN</h1>
          <p>គ្រប់គ្រងឈុតផលិតផល រូបភាព ការទូទាត់ KHQR/COD និងគណនី Telegram</p>
        </div>
      </div>
      <a href="index.html" target="_blank" class="preview-link">បើកមើលហាង &rarr;</a>
    </header>

    <section class="stats-grid">
      <div class="stat-card">
        <span>ឈុតផលិតផលសរុប</span>
        <strong id="stat-products">0</strong>
      </div>
      <div class="stat-card">
        <span>ការកម្ម៉ង់សរុប</span>
        <strong id="stat-orders">0</strong>
      </div>
      <div class="stat-card">
        <span>ចំណូលសរុប (បានដឹករួច)</span>
        <strong id="stat-revenue">$0.00</strong>
      </div>
    </section>

    <div class="main-grid">
      <section class="panel">
        <h2 id="form-panel-title">+ បន្ថែមឈុតផលិតផលថ្មី</h2>
        <form id="add-product-form">
          <div class="form-group">
            <label for="prod-name">ឈ្មោះឈុតផលិតផល *</label>
            <input type="text" id="prod-name" required placeholder="ឧទាហរណ៍៖ ឈុតថតក្នុងបន្ទប់ (Indoor Starter)">
          </div>

          <div class="form-row">
            <div class="form-group">
              <label for="prod-price">តម្លៃលក់ ($) *</label>
              <input type="number" id="prod-price" step="0.01" min="0" required placeholder="15.00">
            </div>

            <div class="form-group">
              <label for="prod-port">ប្រភេទរន្ធសាក *</label>
              <select id="prod-port">
                <option value="both">ប្រើបានគ្រប់ទូរស័ព្ទ (Both)</option>
                <option value="lightning">iPhone (Lightning)</option>
                <option value="type-c">Type-C (iPhone 15+/Android)</option>
              </select>
            </div>
          </div>

          <div class="form-group">
            <label for="prod-tag">ស្លាកសម្គាល់ (Badge)</label>
            <input type="text" id="prod-tag" placeholder="ឧទាហរណ៍៖ ពេញនិយម / ចំណាយតិច">
          </div>

          <div class="form-group image-upload-panel">
            <label>រូបភាពទំនិញ (ជ្រើសរើសពីម៉ាស៊ីន ឬ ដាក់ Link URL)</label>
            <input type="file" id="prod-image-file" accept="image/*" class="file-input">
            <input type="url" id="prod-image" placeholder="ឬ បិទភ្ជាប់ Link រូបភាព (https://...)" style="margin-top:8px;">
            <div id="prod-image-preview-box" class="image-preview-box hidden">
              <img id="prod-image-preview" src="" alt="Preview">
              <button type="button" id="clear-prod-image-btn" class="clear-img-btn">លុបរូបភាព</button>
            </div>
          </div>

          <div class="form-group">
            <label for="prod-items">បញ្ជីសម្ភារៈក្នុងឈុត (១ មុខ ក្នុង ១ បន្ទាត់) *</label>
            <textarea id="prod-items" rows="4" required placeholder="ភ្លើង Ring Light 26cm&#10;Mic ឥតខ្សែ 1 ឈុត&#10;ជើងទម្រទូរស័ព្ទ"></textarea>
          </div>

          <div class="form-actions-inline">
            <button type="submit" id="save-product-btn" class="primary-btn">រក្សាទុកឈុតផលិតផល</button>
            <button type="button" id="cancel-edit-btn" class="secondary-btn hidden">បោះបង់ការកែ</button>
          </div>
        </form>

        <hr class="divider">

        <div class="list-toolbar">
          <h3>បញ្ជីឈុតផលិតផលក្នុងស្តុក</h3>
          <input type="search" id="admin-prod-search" class="mini-search" placeholder="ស្វែងរកឈ្មោះឈុត...">
        </div>
        <div id="admin-product-list" class="list-container compact-grid"></div>
      </section>

      <section class="panel">
        <div class="list-toolbar">
          <h2>📦 ការកម្ម៉ង់ថ្មីៗពីអតិថិជន</h2>
          <div class="order-filter-pills">
            <button type="button" class="pill-btn active" data-order-filter="all">ទាំងអស់</button>
            <button type="button" class="pill-btn" data-order-filter="pending">រង់ចាំដឹក</button>
            <button type="button" class="pill-btn" data-order-filter="completed">បានដឹករួច</button>
          </div>
        </div>
        <div id="admin-order-list" class="list-container"></div>
      </section>
    </div>
  </div>

  <!-- ផ្ទាំងមើលរូបភាពវិក្កយបត្រ Payment Slip -->
  <div id="slip-modal" class="slip-modal hidden">
    <div class="slip-modal-card">
      <div class="slip-modal-header">
        <strong>វិក្កយបត្របង់ប្រាក់ (Payment Slip)</strong>
        <button type="button" id="close-slip-modal" class="close-slip-btn">&times;</button>
      </div>
      <img id="admin-slip-full-img" src="" alt="Customer Payment Slip">
    </div>
  </div>

  <script src="https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js"></script>
  <script src="https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore-compat.js"></script>
  <script src="db.js"></script>
  <script src="admin.js"></script>
</body>
</html>
