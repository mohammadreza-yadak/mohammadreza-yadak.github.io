/**
 * منطق کامل پنل مدیریت موبایل‌محور «لوازم یدکی محمدرضا» (admin.js)
 * اتصال مستقیم امن به GitHub REST API، بهینه‌سازی خودکار عکس دوربین/گالری گوشی،
 * مدیریت محصولات، قیمت‌ها، موجودی، اطلاعات تماس، بنر، دسته‌بندی‌ها، خودروها، نکات فنی و بکاپ
 */

(function () {
  "use strict";

  const TOKEN_STORAGE_KEY = "mr_yadak_admin_gh_token_v1";
  const REPO_STORAGE_KEY = "mr_yadak_admin_gh_repo_v1";
  const DEFAULT_REPO = "mohammadreza-yadak/mohammadreza-yadak.github.io";

  const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

  function toPersianDigits(val) {
    if (val === null || val === undefined) return "";
    return String(val)
      .replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)])
      .replace(/[٠-٩]/g, (d) => PERSIAN_DIGITS[d.charCodeAt(0) - 0x0660]);
  }

  function toEnglishDigits(val) {
    if (val === null || val === undefined) return "";
    return String(val)
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
  }

  function parsePriceInput(val) {
    const ascii = toEnglishDigits(val).replace(/[^\d]/g, "");
    return ascii ? Math.max(0, parseInt(ascii, 10)) : 0;
  }

  function formatPersianPrice(amount) {
    const num = Math.max(0, Math.round(Number(amount) || 0));
    const withSep = String(num).replace(/\B(?=(\d{3})+(?!\d))/g, "٬");
    return toPersianDigits(withSep);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function base64ToUtf8(b64) {
    const clean = String(b64 || "").replace(/\s+/g, "");
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder("utf-8").decode(bytes);
  }

  // وضعیت مرکزی پنل مدیریت
  const state = {
    mode: "logged-out", // "logged-out" | "github" | "demo"
    token: "",
    repo: DEFAULT_REPO,
    branch: "main",
    productsFileSha: null,
    activeTab: "products",
    isDirty: false,
    isPublishing: false,
    searchQuery: "",
    catFilter: "all",

    // داده اصلی قابل ویرایش و کپی اولیه برای «لغو تغییرات»
    data: null,
    cleanSnapshot: null,

    // صف عکس‌های جدید انتخاب‌شده از گوشی قبل از ارسال به گیت‌هاب
    // Map<relativePath, { repoPath, base64Content, previewDataUrl }>
    pendingUploads: new Map(),
    // کش پیش‌نمایش عکس‌های تازه آپلودشده تا قبل از رفرش CDN گیت‌هاب
    previewCache: new Map(),

    // وضعیت مودال ویرایش محصول
    editingProductIndex: -1, // -1 یعنی محصول جدید
    lastRawImageFile: null,
    editorCurrentImage: "./assets/images/oxygen-sensor.jpg",

    // وضعیت پیش‌نمایش زنده سایت داخل پنل
    previewMode: "closed", // "closed" | "split" | "fullscreen"
    previewDevice: "mobile", // "mobile" | "desktop"
    previewLoaded: false
  };

  const els = {
    loginScreen: document.getElementById("admin-login-screen"),
    loginForm: document.getElementById("admin-login-form"),
    loginError: document.getElementById("login-error-box"),
    tokenInput: document.getElementById("gh-token-input"),
    repoInput: document.getElementById("gh-repo-input"),
    rememberCheck: document.getElementById("remember-token-check"),
    loginSubmitBtn: document.getElementById("login-submit-btn"),
    demoModeBtn: document.getElementById("demo-mode-btn"),

    appShell: document.getElementById("admin-app-shell"),
    demoBanner: document.getElementById("demo-mode-banner"),
    headerLogo: document.getElementById("admin-header-logo"),
    viewLiveSiteLink: document.getElementById("view-live-site-link"),
    logoutBtn: document.getElementById("admin-logout-btn"),

    statTotal: document.getElementById("stat-total-products"),
    statInStock: document.getElementById("stat-instock-products"),
    statOutStock: document.getElementById("stat-outstock-products"),
    prodSearch: document.getElementById("admin-prod-search"),
    prodCatFilter: document.getElementById("admin-prod-cat-filter"),
    addNewProductBtn: document.getElementById("add-new-product-btn"),
    productsList: document.getElementById("admin-products-list"),

    // فیلدهای تب ۲ (مشخصات فروشگاه)
    cfgAnnEnabled: document.getElementById("cfg-announcement-enabled"),
    cfgAnnText: document.getElementById("cfg-announcement-text"),
    cfgLogoPreview: document.getElementById("cfg-logo-preview"),
    cfgLogoFile: document.getElementById("cfg-logo-file-input"),
    cfgName: document.getElementById("cfg-name"),
    cfgTagline: document.getElementById("cfg-tagline"),
    cfgFooterSubtitle: document.getElementById("cfg-footer-subtitle"),
    cfgAddress: document.getElementById("cfg-address"),
    cfgHours: document.getElementById("cfg-hours"),
    cfgFooterAbout: document.getElementById("cfg-footer-about"),
    cfgPhoneRaw: document.getElementById("cfg-phone-raw"),
    cfgTgPhone: document.getElementById("cfg-tg-phone"),
    cfgTgUrl: document.getElementById("cfg-tg-url"),
    cfgIgHandle: document.getElementById("cfg-ig-handle"),
    cfgIgUrl: document.getElementById("cfg-ig-url"),

    // فیلدهای تب ۳ (صفحه اصلی، خودروها، دسته‌ها)
    cfgHeroPreview: document.getElementById("cfg-hero-preview"),
    cfgHeroFile: document.getElementById("cfg-hero-file-input"),
    cfgHeroEyebrow: document.getElementById("cfg-hero-eyebrow"),
    cfgHeroStart: document.getElementById("cfg-hero-start"),
    cfgHeroHighlight: document.getElementById("cfg-hero-highlight"),
    cfgHeroEnd: document.getElementById("cfg-hero-end"),
    cfgHeroSubtitle: document.getElementById("cfg-hero-subtitle"),
    cfgHeroOverlay: document.getElementById("cfg-hero-overlay"),
    trustList: document.getElementById("admin-trust-list"),
    vehiclesList: document.getElementById("admin-vehicles-list"),
    addVehicleBtn: document.getElementById("add-vehicle-btn"),
    categoriesList: document.getElementById("admin-categories-list"),
    addCategoryBtn: document.getElementById("add-category-btn"),

    // تب ۴ (نکات فنی و بکاپ)
    tipsList: document.getElementById("admin-tips-list"),
    addTipBtn: document.getElementById("add-tip-btn"),
    downloadBackupBtn: document.getElementById("download-backup-btn"),
    restoreBackupInput: document.getElementById("restore-backup-input"),

    // نوار انتشار پایین صفحه
    publishStatus: document.getElementById("publish-status-text"),
    discardBtn: document.getElementById("discard-changes-btn"),
    publishBtn: document.getElementById("publish-changes-btn"),

    // مودال ویرایش محصول
    editorBackdrop: document.getElementById("product-editor-backdrop"),
    editorModalTitle: document.getElementById("editor-modal-title"),
    closeEditorBtn: document.getElementById("close-editor-btn"),
    cancelEditorBtn: document.getElementById("cancel-editor-btn"),
    saveEditorBtn: document.getElementById("save-editor-btn"),
    edImgPreview: document.getElementById("ed-img-preview"),
    edImgFile: document.getElementById("ed-img-file-input"),
    edImgCropSquare: document.getElementById("ed-img-crop-square"),
    toggleGalleryBtn: document.getElementById("toggle-existing-gallery-btn"),
    existingGallery: document.getElementById("existing-images-gallery"),
    edTitle: document.getElementById("ed-title"),
    edPrice: document.getElementById("ed-price"),
    edPricePreview: document.getElementById("ed-price-preview"),
    edCategory: document.getElementById("ed-category"),
    edBrand: document.getElementById("ed-brand"),
    edCode: document.getElementById("ed-code"),
    edInStock: document.getElementById("ed-instock"),
    edStockLabel: document.getElementById("ed-stock-label"),
    edBadge: document.getElementById("ed-badge"),
    edBadgePresets: document.getElementById("ed-badge-presets"),
    edVehiclesChecks: document.getElementById("ed-vehicles-checks"),
    edCompatLabels: document.getElementById("ed-compat-labels"),
    edShortDesc: document.getElementById("ed-short-desc"),
    edFullDesc: document.getElementById("ed-full-desc"),
    edSpecsContainer: document.getElementById("ed-specs-container"),
    addSpecRowBtn: document.getElementById("add-spec-row-btn"),

    toastWrap: document.getElementById("admin-toast-wrap")
  };

  function showToast(msg, duration = 3400) {
    if (!els.toastWrap) return;
    const div = document.createElement("div");
    div.className = "admin-toast";
    div.innerHTML = `<span>${escapeHtml(msg)}</span>`;
    els.toastWrap.appendChild(div);
    setTimeout(() => div.remove(), duration);
  }

  function resolveImgSrc(relPath) {
    if (!relPath) return "./assets/images/oxygen-sensor.jpg";
    if (state.pendingUploads.has(relPath)) {
      return state.pendingUploads.get(relPath).previewDataUrl;
    }
    if (state.previewCache.has(relPath)) {
      return state.previewCache.get(relPath);
    }
    return relPath;
  }

  let previewSyncTimer = null;
  function scheduleLivePreviewSync() {
    if (previewSyncTimer) clearTimeout(previewSyncTimer);
    previewSyncTimer = setTimeout(() => {
      syncLivePreviewNow();
    }, 45);
  }

  function markDirty(dirty = true) {
    state.isDirty = dirty;
    scheduleLivePreviewSync();
    if (!els.publishStatus || !els.discardBtn) return;
    if (dirty) {
      const pendingPhotos = state.pendingUploads.size;
      const photoNote = pendingPhotos > 0 ? ` (به‌همراه ${toPersianDigits(pendingPhotos)} تصویر جدید)` : "";
      els.publishStatus.textContent = `تغییرات ذخیره نشده دارید${photoNote} — در پیش‌نمایش ببینید و ذخیره کنید`;
      els.publishStatus.style.color = "var(--amber-400)";
      els.discardBtn.hidden = false;
    } else {
      els.publishStatus.textContent = "همه اطلاعات با سایت هماهنگ است";
      els.publishStatus.style.color = "#86EFAC";
      els.discardBtn.hidden = true;
    }
  }

  // استخراج داده از متن فایل products.js
  function parseProductsJsContent(jsText) {
    const startMarker = "/* __STORE_DATA_JSON_START__ */";
    const endMarker = "/* __STORE_DATA_JSON_END__ */";
    const sIdx = jsText.indexOf(startMarker);
    const eIdx = jsText.indexOf(endMarker);
    if (sIdx !== -1 && eIdx !== -1) {
      const jsonBlock = jsText
        .slice(sIdx + startMarker.length, eIdx)
        .trim()
        .replace(/^const\s+__STORE_DATA__\s*=\s*/, "")
        .replace(/;\s*$/, "");
      return JSON.parse(jsonBlock);
    }
    if (window.STORE_DATA) {
      return deepClone(window.STORE_DATA);
    }
    throw new Error("قالب فایل اطلاعات محصولات قابل خواندن نیست.");
  }

  // تولید متن استاندارد فایل products.js برای ذخیره در گیت‌هاب
  function serializeProductsJsContent(dataObj) {
    const allCatIds = (dataObj.categories || []).map((c) => c.id);
    if (Array.isArray(dataObj.finderGroups)) {
      const allGrp = dataObj.finderGroups.find((g) => g.id === "all");
      if (allGrp) allGrp.matchCategories = allCatIds;
    }

    return `/**
 * پایگاه داده یکپارچه فروشگاه «لوازم یدکی محمدرضا»
 * قابل ویرایش خودکار از طریق پنل مدیریت (admin.html) و همچنین ویرایش دستی
 */
/* __STORE_DATA_JSON_START__ */
const __STORE_DATA__ = ${JSON.stringify(dataObj, null, 2)};
/* __STORE_DATA_JSON_END__ */

window.STORE_DATA = __STORE_DATA__;
window.STORE_CONFIG = __STORE_DATA__.config;
window.STORE_VEHICLES = __STORE_DATA__.vehicles;
window.STORE_CATEGORIES = __STORE_DATA__.categories;
window.FINDER_CATEGORY_GROUPS = __STORE_DATA__.finderGroups;
window.STORE_PRODUCTS = __STORE_DATA__.products;
window.AUTOMOTIVE_TIPS = __STORE_DATA__.tips;
`;
  }

  // فراخوانی GitHub REST API
  async function ghRequest(method, endpoint, bodyObj = null) {
    const headers = {
      Authorization: `Bearer ${state.token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28"
    };
    if (bodyObj) {
      headers["Content-Type"] = "application/json";
    }
    const res = await fetch(`https://api.github.com${endpoint}`, {
      method,
      headers,
      cache: "no-store",
      body: bodyObj ? JSON.stringify(bodyObj) : null
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = json.message || `خطای ارتباط با گیت‌هاب (${res.status})`;
      throw new Error(msg);
    }
    return json;
  }

  // ورود با توکن گیت‌هاب و خواندن آخرین نسخه مستقیم از مخزن
  async function loginWithGitHub(token, repo, remember) {
    if (els.loginError) els.loginError.hidden = true;
    if (els.loginSubmitBtn) {
      els.loginSubmitBtn.disabled = true;
      els.loginSubmitBtn.textContent = "در حال بررسی کلید و دریافت اطلاعات سایت...";
    }

    try {
      state.token = token.trim();
      state.repo = (repo || DEFAULT_REPO).trim();

      const repoData = await ghRequest("GET", `/repos/${state.repo}`);
      if (repoData.permissions && repoData.permissions.push === false) {
        throw new Error("این کلید مجوز ویرایش مخزن (تیک repo) را ندارد.");
      }
      state.branch = repoData.default_branch || "main";

      const fileData = await ghRequest(
        "GET",
        `/repos/${state.repo}/contents/products.js?ref=${encodeURIComponent(state.branch)}&t=${Date.now()}`
      );
      state.productsFileSha = fileData.sha;
      const decodedJs = base64ToUtf8(fileData.content);
      const parsedData = parseProductsJsContent(decodedJs);

      if (remember) {
        try {
          localStorage.setItem(TOKEN_STORAGE_KEY, state.token);
          localStorage.setItem(REPO_STORAGE_KEY, state.repo);
        } catch (_e) {}
      } else {
        try {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
        } catch (_e) {}
      }

      state.mode = "github";
      enterDashboard(parsedData);
      showToast("خوش آمدید! اتصال مستقیم به سایت برقرار شد.");
    } catch (err) {
      if (els.loginError) {
        els.loginError.hidden = false;
        els.loginError.textContent = `خطا در ورود: ${err.message || "کلید نامعتبر است یا اینترنت قطع شده است."}`;
      }
    } finally {
      if (els.loginSubmitBtn) {
        els.loginSubmitBtn.disabled = false;
        els.loginSubmitBtn.textContent = "ورود به پنل مدیریت";
      }
    }
  }

  function startDemoMode() {
    const localData = window.STORE_DATA
      ? deepClone(window.STORE_DATA)
      : {
          config: window.STORE_CONFIG || {},
          vehicles: window.STORE_VEHICLES || [],
          categories: window.STORE_CATEGORIES || [],
          finderGroups: window.FINDER_CATEGORY_GROUPS || [],
          products: window.STORE_PRODUCTS || [],
          tips: window.AUTOMOTIVE_TIPS || []
        };
    state.mode = "demo";
    state.token = "";
    enterDashboard(localData);
  }

  function enterDashboard(storeData) {
    state.data = deepClone(storeData);
    state.cleanSnapshot = deepClone(storeData);
    state.pendingUploads.clear();

    if (els.loginScreen) els.loginScreen.hidden = true;
    if (els.appShell) els.appShell.hidden = false;
    if (els.demoBanner) els.demoBanner.hidden = state.mode !== "demo";

    renderAllTabs();
    markDirty(false);

    // در صفحه عریض (کامپیوتر/تبلت افقی) پیش‌نمایش زنده کنار صفحه به صورت خودکار باز شود
    if (window.innerWidth >= 1120 && state.previewMode === "closed") {
      setLivePreviewMode("split");
    }
  }

  function logoutAdmin() {
    setLivePreviewMode("closed");
    try {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch (_e) {}
    state.mode = "logged-out";
    state.token = "";
    if (els.tokenInput) els.tokenInput.value = "";
    if (els.appShell) els.appShell.hidden = true;
    if (els.loginScreen) els.loginScreen.hidden = false;
  }

  // فشرده‌سازی و استانداردسازی عکس دوربین یا گالری گوشی با Canvas
  function processImageOnCanvas(file, options) {
    const { width, height, mode = "contain", bg = "#EEF3F6", mime = "image/jpeg", quality = 0.86 } = options;
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");

        if (mime === "image/jpeg") {
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, width, height);
        } else {
          ctx.clearRect(0, 0, width, height);
        }

        if (mode === "cover") {
          const scale = Math.max(width / img.width, height / img.height);
          const sw = img.width * scale;
          const sh = img.height * scale;
          ctx.drawImage(img, (width - sw) / 2, (height - sh) / 2, sw, sh);
        } else {
          const pad = Math.round(width * 0.04);
          const availW = width - pad * 2;
          const availH = height - pad * 2;
          const scale = Math.min(availW / img.width, availH / img.height);
          const dw = img.width * scale;
          const dh = img.height * scale;
          ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);
        }

        const dataUrl = canvas.toDataURL(mime, quality);
        const base64Content = dataUrl.split(",")[1];
        resolve({ dataUrl, base64Content });
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("فایل تصویر قابل پردازش نیست."));
      };
      img.src = url;
    });
  }

  // رندر کامل تمام ۷ تب پنل مدیریت
  function renderAllTabs() {
    if (!state.data) return;
    ensureExtendedConfigDefaults();
    populateCategoryFilterDropdowns();
    renderProductsTab();
    renderAppearanceTab();
    renderTextsTab();
    renderPaymentTab();
    renderStoreConfigTab();
    renderHomepageTab();
    renderTipsTab();
    if (els.headerLogo && state.data.config?.logoImage) {
      els.headerLogo.src = resolveImgSrc(state.data.config.logoImage);
    }
    scheduleLivePreviewSync();
  }

  function populateCategoryFilterDropdowns() {
    const cats = state.data.categories || [];
    if (els.prodCatFilter) {
      const prev = els.prodCatFilter.value || "all";
      els.prodCatFilter.innerHTML =
        `<option value="all">همه دسته‌بندی‌ها</option>` +
        cats.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.title)}</option>`).join("");
      els.prodCatFilter.value = cats.some((c) => c.id === prev) ? prev : "all";
    }
    if (els.edCategory) {
      els.edCategory.innerHTML = cats
        .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.title)}</option>`)
        .join("");
    }
  }

  // ==================== تب ۱: محصولات و قیمت‌ها ====================
  function renderProductsTab() {
    const prods = state.data.products || [];
    const inStockCount = prods.filter((p) => p.inStock !== false).length;
    const outStockCount = prods.length - inStockCount;

    if (els.statTotal) els.statTotal.textContent = toPersianDigits(prods.length);
    if (els.statInStock) els.statInStock.textContent = toPersianDigits(inStockCount);
    if (els.statOutStock) els.statOutStock.textContent = toPersianDigits(outStockCount);

    const q = toEnglishDigits(state.searchQuery).trim().toLowerCase();
    const catF = state.catFilter;

    const visibleItems = prods
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => {
        if (catF !== "all" && item.category !== catF) return false;
        if (!q) return true;
        const hay = toEnglishDigits(`${item.title} ${item.brand} ${item.code} ${item.shortDesc}`).toLowerCase();
        return hay.includes(q);
      });

    if (!els.productsList) return;

    if (visibleItems.length === 0) {
      els.productsList.innerHTML = `
        <div class="panel-card" style="text-align:center;padding:30px;">
          <p style="font-weight:800;color:var(--slate-700);">محصولی با این فیلتر پیدا نشد.</p>
        </div>
      `;
      return;
    }

    els.productsList.innerHTML = visibleItems
      .map(({ item, idx }) => {
        const catObj = (state.data.categories || []).find((c) => c.id === item.category);
        const isAvailable = item.inStock !== false;
        return `
          <article class="admin-prod-item" data-prod-idx="${idx}">
            <div class="admin-prod-item__top">
              <div class="admin-prod-item__thumb">
                <img src="${escapeHtml(resolveImgSrc(item.image))}" alt="${escapeHtml(item.title)}" />
              </div>
              <div>
                <h3 class="admin-prod-item__title">${escapeHtml(item.title)}</h3>
                <div class="admin-prod-item__meta">
                  <span class="meta-pill">${escapeHtml(item.brand || "بدون برند")}</span>
                  <span>کد: ${escapeHtml(item.code || "—")}</span>
                  ${catObj ? `<span>• ${escapeHtml(catObj.shortTitle || catObj.title)}</span>` : ""}
                </div>
              </div>
            </div>

            <div class="admin-prod-item__controls">
              <div class="quick-price-box">
                <div class="quick-price-input-wrap">
                  <input
                    type="text"
                    inputmode="numeric"
                    class="quick-price-input"
                    data-quick-price="${idx}"
                    value="${toPersianDigits(item.price)}"
                    aria-label="قیمت محصول به تومان"
                  />
                  <span style="font-size:12.5px;font-weight:700;color:var(--slate-600);">تومان</span>
                </div>
                <span class="quick-price-preview" id="quick-preview-${idx}">${formatPersianPrice(item.price)} تومان</span>
              </div>

              <button
                type="button"
                class="stock-toggle-btn ${isAvailable ? "is-in" : "is-out"}"
                data-toggle-stock="${idx}"
              >
                <span>${isAvailable ? "● موجود در انبار" : "○ ناموجود"}</span>
              </button>
            </div>

            <div class="admin-prod-item__actions">
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn-secondary" style="min-height:36px;font-size:12.5px;" data-edit-prod="${idx}">
                  ویرایش کامل و عکس
                </button>
                <button type="button" class="btn-danger" data-delete-prod="${idx}">
                  حذف
                </button>
              </div>
              <div class="order-arrows">
                <button type="button" class="btn-arrow" data-move-up="${idx}" title="انتقال به بالاتر" ${idx === 0 ? "disabled" : ""}>↑</button>
                <button type="button" class="btn-arrow" data-move-down="${idx}" title="انتقال به پایین‌تر" ${idx === prods.length - 1 ? "disabled" : ""}>↓</button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  // مودال افزودن / ویرایش کامل محصول
  function openProductEditor(index) {
    state.editingProductIndex = index;
    state.lastRawImageFile = null;
    populateCategoryFilterDropdowns();

    const isNew = index === -1;
    const nextNum = (state.data.products?.length || 19) + 101;
    const prod = isNew
      ? {
          id: `part-${Date.now()}`,
          code: `م‌ر-${toPersianDigits(nextNum)}`,
          title: "",
          category: state.data.categories?.[0]?.id || "engine-fuel",
          brand: "اصلی شرکتی",
          price: 0,
          inStock: true,
          stockLabel: "موجود در انبار",
          featuredBadge: "جدید",
          image: "./assets/images/oxygen-sensor.jpg",
          vehicles: ["pride", "peugeot"],
          compatibilityLabels: [],
          shortDesc: "",
          fullDesc: "",
          specs: [
            { label: "کد کالا", value: `م‌ر-${toPersianDigits(nextNum)}` },
            { label: "ضمانت", value: "اصالت و سلامت فیزیکی کالا" }
          ]
        }
      : deepClone(state.data.products[index]);

    if (els.editorModalTitle) {
      els.editorModalTitle.textContent = isNew ? "افزودن محصول جدید به فروشگاه" : `ویرایش: ${prod.title}`;
    }

    state.editorCurrentImage = prod.image || "./assets/images/oxygen-sensor.jpg";
    if (els.edImgPreview) els.edImgPreview.src = resolveImgSrc(state.editorCurrentImage);
    if (els.edImgFile) els.edImgFile.value = "";
    if (els.existingGallery) els.existingGallery.hidden = true;

    els.edTitle.value = prod.title || "";
    els.edPrice.value = prod.price ? toPersianDigits(prod.price) : "";
    els.edPricePreview.textContent = `${formatPersianPrice(prod.price)} تومان`;
    els.edCategory.value = prod.category || state.data.categories?.[0]?.id || "";
    els.edBrand.value = prod.brand || "";
    els.edCode.value = prod.code || "";
    els.edInStock.checked = prod.inStock !== false;
    els.edStockLabel.value = prod.stockLabel || (prod.inStock === false ? "ناموجود" : "موجود در انبار");
    els.edBadge.value = prod.featuredBadge || "";
    els.edCompatLabels.value = (prod.compatibilityLabels || []).join("، ");
    els.edShortDesc.value = prod.shortDesc || "";
    els.edFullDesc.value = prod.fullDesc || "";

    // چک‌باکس خودروهای سازگار
    const selectedVehs = new Set(prod.vehicles || []);
    els.edVehiclesChecks.innerHTML = (state.data.vehicles || [])
      .map(
        (v) => `
        <label class="vehicle-check-card">
          <input type="checkbox" value="${escapeHtml(v.id)}" ${selectedVehs.has(v.id) ? "checked" : ""} />
          <span>${escapeHtml(v.name)}</span>
        </label>
      `
      )
      .join("");

    // سطرهای جدول مشخصات فنی
    renderEditorSpecsRows(prod.specs || []);

    els.editorBackdrop.hidden = false;
    document.body.classList.add("modal-open");
  }

  function renderEditorSpecsRows(specs) {
    if (!els.edSpecsContainer) return;
    els.edSpecsContainer.innerHTML = "";
    const rows = specs.length > 0 ? specs : [{ label: "ضمانت", value: "اصالت و سلامت کالا" }];
    rows.forEach((sp) => appendSpecRow(sp.label, sp.value));
  }

  function appendSpecRow(label = "", value = "") {
    if (!els.edSpecsContainer) return;
    const row = document.createElement("div");
    row.className = "spec-row-edit";
    row.innerHTML = `
      <input type="text" class="form-input spec-label-inp" style="min-height:38px;padding:6px 10px;font-size:13px;" placeholder="عنوان (مثلاً برند)" value="${escapeHtml(label)}" />
      <input type="text" class="form-input spec-val-inp" style="min-height:38px;padding:6px 10px;font-size:13px;" placeholder="مقدار (مثلاً ایساکو)" value="${escapeHtml(value)}" />
      <button type="button" class="btn-danger remove-spec-btn" style="min-height:38px;padding-inline:10px;">×</button>
    `;
    row.querySelector(".remove-spec-btn").addEventListener("click", () => row.remove());
    els.edSpecsContainer.appendChild(row);
  }

  function closeProductEditor() {
    if (els.editorBackdrop) els.editorBackdrop.hidden = true;
    document.body.classList.remove("modal-open");
  }

  function renderExistingImagesGallery() {
    if (!els.existingGallery) return;
    const uniqueImgs = Array.from(
      new Set((state.data.products || []).map((p) => p.image).filter(Boolean))
    );
    els.existingGallery.innerHTML = uniqueImgs
      .map(
        (imgPath) => `
        <button type="button" class="gallery-thumb-btn ${state.editorCurrentImage === imgPath ? "is-selected" : ""}" data-pick-img="${escapeHtml(imgPath)}">
          <img src="${escapeHtml(resolveImgSrc(imgPath))}" alt="" />
        </button>
      `
      )
      .join("");
  }

  async function handleProductPhotoSelected(file) {
    if (!file) return;
    state.lastRawImageFile = file;
    const cropMode = els.edImgCropSquare?.checked ? "cover" : "contain";
    try {
      const { dataUrl, base64Content } = await processImageOnCanvas(file, {
        width: 720,
        height: 720,
        mode: cropMode,
        bg: "#EEF3F6",
        mime: "image/jpeg",
        quality: 0.86
      });
      const fileName = `part-${Date.now()}.jpg`;
      const relPath = `./assets/images/${fileName}`;
      const repoPath = `assets/images/${fileName}`;
      state.pendingUploads.set(relPath, {
        repoPath,
        base64Content,
        previewDataUrl: dataUrl
      });
      state.editorCurrentImage = relPath;
      if (els.edImgPreview) els.edImgPreview.src = dataUrl;
      showToast("عکس قطعه آماده و استانداردسازی شد.");
    } catch (err) {
      showToast(err.message || "خطا در آماده‌سازی عکس");
    }
  }

  function saveProductFromEditor() {
    const title = els.edTitle.value.trim();
    if (!title) {
      showToast("لطفاً نام قطعه را وارد کنید.");
      els.edTitle.focus();
      return;
    }

    const price = parsePriceInput(els.edPrice.value);
    const checkedVehicles = Array.from(
      els.edVehiclesChecks.querySelectorAll("input[type='checkbox']:checked")
    ).map((cb) => cb.value);

    const compatLabels = els.edCompatLabels.value
      .split(/[،,]/)
      .map((s) => s.trim())
      .filter(Boolean);

    const specs = [];
    els.edSpecsContainer.querySelectorAll(".spec-row-edit").forEach((row) => {
      const l = row.querySelector(".spec-label-inp")?.value.trim();
      const v = row.querySelector(".spec-val-inp")?.value.trim();
      if (l && v) specs.push({ label: l, value: v });
    });

    const isInStock = els.edInStock.checked;
    const existingObj =
      state.editingProductIndex >= 0 ? state.data.products[state.editingProductIndex] : null;

    const updatedProd = {
      id: existingObj ? existingObj.id : `part-${Date.now()}`,
      code: els.edCode.value.trim() || "م‌ر-جدید",
      title,
      category: els.edCategory.value || state.data.categories?.[0]?.id || "engine-fuel",
      brand: els.edBrand.value.trim() || "اصلی",
      price,
      inStock: isInStock,
      stockLabel: els.edStockLabel.value.trim() || (isInStock ? "موجود در انبار" : "ناموجود"),
      featuredBadge: els.edBadge.value.trim() || null,
      image: state.editorCurrentImage || "./assets/images/oxygen-sensor.jpg",
      vehicles: checkedVehicles.length > 0 ? checkedVehicles : ["universal"],
      compatibilityLabels:
        compatLabels.length > 0
          ? compatLabels
          : checkedVehicles.map((vId) => state.data.vehicles.find((v) => v.id === vId)?.name || vId),
      shortDesc: els.edShortDesc.value.trim() || title,
      fullDesc: els.edFullDesc.value.trim() || els.edShortDesc.value.trim() || title,
      specs: specs.length > 0 ? specs : [{ label: "کد کالا", value: els.edCode.value.trim() || "—" }]
    };

    if (state.editingProductIndex === -1) {
      // محصول جدید در ابتدای لیست قرار می‌گیرد
      state.data.products.unshift(updatedProd);
      showToast("محصول جدید به ابتدای فهرست اضافه شد. یادتان نرود دکمه ذخیره نهایی پایین صفحه را بزنید.");
    } else {
      state.data.products[state.editingProductIndex] = updatedProd;
      showToast("ویرایش محصول اعمال شد. در پایان دکمه ذخیره پایین صفحه را بزنید.");
    }

    markDirty(true);
    closeProductEditor();
    renderProductsTab();
  }

  // ==================== تب ۲: مشخصات فروشگاه ====================
  function renderStoreConfigTab() {
    const cfg = state.data.config || {};
    els.cfgAnnEnabled.checked = Boolean(cfg.announcementEnabled);
    els.cfgAnnText.value = cfg.announcementText || "";
    if (cfg.logoImage) els.cfgLogoPreview.src = resolveImgSrc(cfg.logoImage);
    els.cfgName.value = cfg.name || "";
    els.cfgTagline.value = cfg.tagline || "";
    if (els.cfgFooterSubtitle) els.cfgFooterSubtitle.value = cfg.footerSubtitle || "";
    els.cfgAddress.value = cfg.address || "";
    els.cfgHours.value = cfg.workingHours || "";
    els.cfgFooterAbout.value = cfg.footerAbout || "";
    els.cfgPhoneRaw.value = cfg.phoneRaw || "";
    els.cfgTgPhone.value = cfg.telegramPhoneRaw || "";
    els.cfgTgUrl.value = cfg.telegramUrl || "";
    els.cfgIgHandle.value = cfg.instagramHandle || "";
    els.cfgIgUrl.value = cfg.instagramUrl || "";
  }

  function syncStoreConfigFromInputs() {
    const cfg = state.data.config;
    cfg.announcementEnabled = els.cfgAnnEnabled.checked;
    cfg.announcementText = els.cfgAnnText.value.trim();
    cfg.name = els.cfgName.value.trim() || "لوازم یدکی محمدرضا";
    cfg.tagline = els.cfgTagline.value.trim();
    if (els.cfgFooterSubtitle) cfg.footerSubtitle = els.cfgFooterSubtitle.value.trim();
    cfg.address = els.cfgAddress.value.trim();
    cfg.workingHours = els.cfgHours.value.trim();
    cfg.footerAbout = els.cfgFooterAbout.value.trim();

    const rawPhone = toEnglishDigits(els.cfgPhoneRaw.value).replace(/[^\d+]/g, "");
    cfg.phoneRaw = rawPhone || "09143525501";
    cfg.phoneDisplay = toPersianDigits(cfg.phoneRaw);

    const rawTgPhone = toEnglishDigits(els.cfgTgPhone.value).replace(/[^\d+]/g, "");
    cfg.telegramPhoneRaw = rawTgPhone || "09147008247";
    cfg.telegramPhoneDisplay = toPersianDigits(cfg.telegramPhoneRaw);

    cfg.telegramUrl = els.cfgTgUrl.value.trim() || "https://t.me/+989147008247";
    cfg.instagramHandle = els.cfgIgHandle.value.trim() || "@mohammadreza.yadak";
    cfg.instagramUrl = els.cfgIgUrl.value.trim() || "https://instagram.com/mohammadreza.yadak";

    markDirty(true);
  }

  // ==================== تب ۳: بنر، تیترها، خودروها و دسته‌بندی‌ها ====================
  function renderHomepageTab() {
    const cfg = state.data.config || {};
    if (cfg.heroBannerImage) els.cfgHeroPreview.src = resolveImgSrc(cfg.heroBannerImage);
    els.cfgHeroEyebrow.value = cfg.heroEyebrow || "";
    els.cfgHeroStart.value = cfg.heroTitleStart || "";
    els.cfgHeroHighlight.value = cfg.heroTitleHighlight || "";
    els.cfgHeroEnd.value = cfg.heroTitleEnd || "";
    els.cfgHeroSubtitle.value = cfg.heroSubtitle || "";
    els.cfgHeroOverlay.value = cfg.heroOverlayTitle || "";

    // ۴ کارت اعتماد
    const trustItems = Array.isArray(cfg.trustItems) ? cfg.trustItems : [];
    els.trustList.innerHTML = trustItems
      .map(
        (t, i) => `
        <div style="padding:12px;border:1px solid var(--slate-200);border-radius:12px;background:var(--slate-50);display:flex;flex-direction:column;gap:8px;">
          <div class="form-field">
            <label class="form-label">عنوان کارت ضمانت ${toPersianDigits(i + 1)}</label>
            <input type="text" class="form-input" data-trust-title="${i}" value="${escapeHtml(t.title)}" />
          </div>
          <div class="form-field">
            <label class="form-label">توضیح کوتاه</label>
            <input type="text" class="form-input" data-trust-desc="${i}" value="${escapeHtml(t.desc)}" />
          </div>
        </div>
      `
      )
      .join("");

    // لیست خودروها
    renderVehiclesManager();
    // لیست دسته‌بندی‌ها
    renderCategoriesManager();
  }

  function renderVehiclesManager() {
    const vehs = state.data.vehicles || [];
    els.vehiclesList.innerHTML = vehs
      .map(
        (v, i) => `
        <div style="padding:12px;border:1px solid var(--slate-200);border-radius:12px;background:var(--slate-50);display:flex;flex-direction:column;gap:8px;">
          <div class="form-grid-2">
            <div class="form-field">
              <label class="form-label">نام کوتاه خودرو</label>
              <input type="text" class="form-input" data-veh-name="${i}" value="${escapeHtml(v.name)}" />
            </div>
            <div class="form-field">
              <label class="form-label">عنوان در لیست جستجوگر</label>
              <input type="text" class="form-input" data-veh-finder="${i}" value="${escapeHtml(v.finderLabel || v.name)}" />
            </div>
          </div>
          <div style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap;">
            <div class="form-field" style="flex:1;min-width:200px;">
              <label class="form-label">مدل‌های زیرمجموعه</label>
              <input type="text" class="form-input" data-veh-sub="${i}" value="${escapeHtml(v.subtitle || "")}" />
            </div>
            ${
              v.id !== "universal"
                ? `<button type="button" class="btn-danger" data-del-veh="${i}" style="height:44px;">حذف خودرو</button>`
                : ""
            }
          </div>
          <div class="mini-icon-uploader">
            ${
              v.customImage
                ? `<span class="mini-icon-thumb" style="background:#fff;"><img src="${escapeHtml(resolveImgSrc(v.customImage))}" alt="" /></span>`
                : ""
            }
            <label class="btn-secondary" style="min-height:34px;font-size:12px;cursor:pointer;">
              <span>انتخاب عکس/لوگوی اختصاصی برای دکمه «${escapeHtml(v.name)}»</span>
              <input type="file" accept="image/*" data-veh-img="${i}" hidden />
            </label>
            ${
              v.customImage
                ? `<button type="button" class="btn-danger" data-del-veh-img="${i}" style="min-height:34px;">حذف لوگو</button>`
                : ""
            }
          </div>
        </div>
      `
      )
      .join("");
  }

  function renderCategoriesManager() {
    const cats = state.data.categories || [];
    els.categoriesList.innerHTML = cats
      .map(
        (c, i) => `
        <div style="padding:12px;border:1px solid var(--slate-200);border-radius:12px;background:var(--slate-50);display:flex;flex-direction:column;gap:8px;">
          <div class="form-grid-2">
            <div class="form-field">
              <label class="form-label">عنوان کامل دسته‌بندی</label>
              <input type="text" class="form-input" data-cat-title="${i}" value="${escapeHtml(c.title)}" />
            </div>
            <div class="form-field">
              <label class="form-label">عنوان کوتاه (در هدر سایت)</label>
              <input type="text" class="form-input" data-cat-short="${i}" value="${escapeHtml(c.shortTitle || c.title)}" />
            </div>
          </div>
          <div style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap;">
            <div class="form-field" style="flex:1;min-width:200px;">
              <label class="form-label">توضیح کارت دسته‌بندی</label>
              <input type="text" class="form-input" data-cat-desc="${i}" value="${escapeHtml(c.description || "")}" />
            </div>
            ${
              cats.length > 1
                ? `<button type="button" class="btn-danger" data-del-cat="${i}" style="height:44px;">حذف دسته</button>`
                : ""
            }
          </div>
          <div class="mini-icon-uploader">
            ${
              c.customImage
                ? `<span class="mini-icon-thumb"><img src="${escapeHtml(resolveImgSrc(c.customImage))}" alt="" /></span>`
                : ""
            }
            <label class="btn-secondary" style="min-height:34px;font-size:12px;cursor:pointer;">
              <span>انتخاب عکس/آیکون اختصاصی این دسته</span>
              <input type="file" accept="image/*" data-cat-img="${i}" hidden />
            </label>
            ${
              c.customImage
                ? `<button type="button" class="btn-danger" data-del-cat-img="${i}" style="min-height:34px;">حذف عکس</button>`
                : ""
            }
          </div>
        </div>
      `
      )
      .join("");
  }

  // ==================== تب ۴: نکات فنی و بکاپ ====================
  function renderTipsTab() {
    const tips = state.data.tips || [];
    const cats = state.data.categories || [];

    els.tipsList.innerHTML = tips
      .map((tip, i) => {
        const catOptions = cats
          .map(
            (c) =>
              `<option value="${escapeHtml(c.id)}" ${tip.relatedCategory === c.id ? "selected" : ""}>${escapeHtml(c.title)}</option>`
          )
          .join("");
        return `
          <div style="padding:14px;border:1px solid var(--slate-200);border-radius:12px;background:var(--slate-50);display:flex;flex-direction:column;gap:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:14px;">مطلب آموزشی شماره ${toPersianDigits(i + 1)}</strong>
              <button type="button" class="btn-danger" data-del-tip="${i}">حذف این مطلب</button>
            </div>
            <div class="form-grid-2">
              <div class="form-field">
                <label class="form-label">عنوان مطلب فنی</label>
                <input type="text" class="form-input" data-tip-title="${i}" value="${escapeHtml(tip.title)}" />
              </div>
              <div class="form-field">
                <label class="form-label">برچسب موضوع (مثلاً نگهداری موتور)</label>
                <input type="text" class="form-input" data-tip-tag="${i}" value="${escapeHtml(tip.tag)}" />
              </div>
              <div class="form-field">
                <label class="form-label">برچسب زمان مطالعه (گوشه کارت)</label>
                <input type="text" class="form-input" data-tip-time="${i}" value="${escapeHtml(tip.readTime || "۲ دقیقه مطالعه")}" />
              </div>
            </div>
            <div class="form-field">
              <label class="form-label">متن اصلی توضیح</label>
              <textarea class="form-textarea" data-tip-summary="${i}" style="min-height:72px;">${escapeHtml(tip.summary)}</textarea>
            </div>
            <div class="form-field">
              <label class="form-label">نکات تیتروار (هر خط یک نکته)</label>
              <textarea class="form-textarea" data-tip-bullets="${i}" style="min-height:76px;">${escapeHtml((tip.bulletPoints || []).join("\n"))}</textarea>
            </div>
            <div class="form-grid-2">
              <div class="form-field">
                <label class="form-label">دسته‌بندی مرتبط دکمه پایین کارت</label>
                <select class="form-select" data-tip-cat="${i}">${catOptions}</select>
              </div>
              <div class="form-field">
                <label class="form-label">متن دکمه پایین کارت</label>
                <input type="text" class="form-input" data-tip-cta="${i}" value="${escapeHtml(tip.ctaLabel || "مشاهده قطعات مرتبط")}" />
              </div>
            </div>
          </div>
        `;
      })
      .join("");
  }

  // ==================== ذخیره و انتشار مستقیم روی GitHub Pages ====================
  async function publishAllChanges() {
    if (state.isPublishing) return;

    if (state.mode === "demo") {
      showToast("در حالت آزمایشی هستید! برای انتشار روی سایت اصلی، با کلید مدیریت گیت‌هاب وارد شوید.", 4500);
      return;
    }

    state.isPublishing = true;
    els.publishBtn.disabled = true;
    els.publishBtn.textContent = "در حال آپلود و انتشار...";

    try {
      // ۱. آپلود عکس‌های جدید اضافه‌شده از گوشی
      let uploadedCount = 0;
      const totalUploads = state.pendingUploads.size;
      for (const [relPath, info] of state.pendingUploads.entries()) {
        uploadedCount++;
        els.publishStatus.textContent = `در حال آپلود تصویر ${toPersianDigits(uploadedCount)} از ${toPersianDigits(totalUploads)}...`;
        let existingSha = undefined;
        try {
          const ex = await ghRequest(
            "GET",
            `/repos/${state.repo}/contents/${info.repoPath}?ref=${encodeURIComponent(state.branch)}`
          );
          existingSha = ex.sha;
        } catch (_notFound) {}

        const putBody = {
          message: `آپلود تصویر جدید فروشگاه (${info.repoPath})`,
          content: info.base64Content,
          branch: state.branch
        };
        if (existingSha) putBody.sha = existingSha;

        await ghRequest("PUT", `/repos/${state.repo}/contents/${info.repoPath}`, putBody);
        state.previewCache.set(relPath, info.previewDataUrl);
      }
      state.pendingUploads.clear();

      // ۲. دریافت آخرین sha فایل products.js جهت جلوگیری از تداخل
      els.publishStatus.textContent = "در حال ثبت اطلاعات محصولات و تنظیمات سایت...";
      try {
        const latestMeta = await ghRequest(
          "GET",
          `/repos/${state.repo}/contents/products.js?ref=${encodeURIComponent(state.branch)}&t=${Date.now()}`
        );
        state.productsFileSha = latestMeta.sha;
      } catch (_e) {}

      const finalJs = serializeProductsJsContent(state.data);
      const putRes = await ghRequest("PUT", `/repos/${state.repo}/contents/products.js`, {
        message: "بروزرسانی اطلاعات فروشگاه از طریق پنل مدیریت",
        content: utf8ToBase64(finalJs),
        sha: state.productsFileSha,
        branch: state.branch
      });

      if (putRes.content && putRes.content.sha) {
        state.productsFileSha = putRes.content.sha;
      }

      state.cleanSnapshot = deepClone(state.data);
      markDirty(false);

      const freshUrl = `./index.html?fresh=${Date.now()}`;
      if (els.viewLiveSiteLink) els.viewLiveSiteLink.href = freshUrl;

      els.publishStatus.textContent = "ذخیره شد! تغییرات ظرف ۳۰ تا ۴۵ ثانیه روی سایت اصلی همه مشتریان فعال می‌شود.";
      els.publishStatus.style.color = "#86EFAC";
      showToast("تغییرات با موفقیت در سایت ذخیره و منتشر شد!", 4500);
    } catch (err) {
      showToast(`خطا در ذخیره: ${err.message}`, 5000);
      els.publishStatus.textContent = `خطا در ذخیره: ${err.message}`;
      els.publishStatus.style.color = "#FCA5A5";
    } finally {
      state.isPublishing = false;
      els.publishBtn.disabled = false;
      els.publishBtn.textContent = "ذخیره و انتشار تغییرات در سایت";
    }
  }

  // ==================== رویدادهای رابط کاربری ====================
  function bindEvents() {
    // فرم ورود
    els.loginForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      loginWithGitHub(els.tokenInput.value, els.repoInput.value, els.rememberCheck.checked);
    });

    els.demoModeBtn?.addEventListener("click", startDemoMode);
    els.logoutBtn?.addEventListener("click", logoutAdmin);

    // جابه‌جایی بین ۴ تب
    document.querySelectorAll(".admin-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.getAttribute("data-tab");
        state.activeTab = target;
        document.querySelectorAll(".admin-tab-btn").forEach((b) => b.classList.toggle("is-active", b === btn));
        document.querySelectorAll(".admin-tab-panel").forEach((panel) => {
          panel.hidden = panel.id !== `tab-panel-${target}`;
        });
      });
    });

    // جستجو و فیلتر در تب محصولات
    els.prodSearch?.addEventListener("input", (e) => {
      state.searchQuery = e.target.value || "";
      renderProductsTab();
    });
    els.prodCatFilter?.addEventListener("change", (e) => {
      state.catFilter = e.target.value || "all";
      renderProductsTab();
    });

    els.addNewProductBtn?.addEventListener("click", () => openProductEditor(-1));

    // رویدادهای کارت محصولات (قیمت سریع، تغییر موجودی، جابه‌جایی ترتیب، ویرایش کامل، حذف)
    els.productsList?.addEventListener("input", (e) => {
      const priceInp = e.target.closest("[data-quick-price]");
      if (!priceInp) return;
      const idx = Number(priceInp.getAttribute("data-quick-price"));
      const parsed = parsePriceInput(priceInp.value);
      state.data.products[idx].price = parsed;
      const prevEl = document.getElementById(`quick-preview-${idx}`);
      if (prevEl) prevEl.textContent = `${formatPersianPrice(parsed)} تومان`;
      markDirty(true);
    });

    els.productsList?.addEventListener("click", (e) => {
      const stockBtn = e.target.closest("[data-toggle-stock]");
      if (stockBtn) {
        const idx = Number(stockBtn.getAttribute("data-toggle-stock"));
        const prod = state.data.products[idx];
        prod.inStock = prod.inStock === false;
        prod.stockLabel = prod.inStock ? "موجود در انبار" : "ناموجود";
        markDirty(true);
        renderProductsTab();
        return;
      }

      const editBtn = e.target.closest("[data-edit-prod]");
      if (editBtn) {
        openProductEditor(Number(editBtn.getAttribute("data-edit-prod")));
        return;
      }

      const delBtn = e.target.closest("[data-delete-prod]");
      if (delBtn) {
        const idx = Number(delBtn.getAttribute("data-delete-prod"));
        const prod = state.data.products[idx];
        if (window.confirm(`آیا از حذف «${prod.title}» مطمئن هستید؟`)) {
          state.data.products.splice(idx, 1);
          markDirty(true);
          renderProductsTab();
          showToast("محصول حذف شد. برای اعمال در سایت دکمه ذخیره پایین صفحه را بزنید.");
        }
        return;
      }

      const upBtn = e.target.closest("[data-move-up]");
      if (upBtn) {
        const idx = Number(upBtn.getAttribute("data-move-up"));
        if (idx > 0) {
          const tmp = state.data.products[idx - 1];
          state.data.products[idx - 1] = state.data.products[idx];
          state.data.products[idx] = tmp;
          markDirty(true);
          renderProductsTab();
        }
        return;
      }

      const downBtn = e.target.closest("[data-move-down]");
      if (downBtn) {
        const idx = Number(downBtn.getAttribute("data-move-down"));
        if (idx < state.data.products.length - 1) {
          const tmp = state.data.products[idx + 1];
          state.data.products[idx + 1] = state.data.products[idx];
          state.data.products[idx] = tmp;
          markDirty(true);
          renderProductsTab();
        }
      }
    });

    // رویدادهای داخل مودال ویرایش کامل محصول
    els.closeEditorBtn?.addEventListener("click", closeProductEditor);
    els.cancelEditorBtn?.addEventListener("click", closeProductEditor);
    els.saveEditorBtn?.addEventListener("click", saveProductFromEditor);

    els.edPrice?.addEventListener("input", () => {
      const p = parsePriceInput(els.edPrice.value);
      if (els.edPricePreview) els.edPricePreview.textContent = `${formatPersianPrice(p)} تومان`;
    });

    els.edInStock?.addEventListener("change", () => {
      els.edStockLabel.value = els.edInStock.checked ? "موجود در انبار" : "ناموجود";
    });

    els.edBadgePresets?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-badge-val]");
      if (!btn) return;
      els.edBadge.value = btn.getAttribute("data-badge-val") || "";
    });

    els.addSpecRowBtn?.addEventListener("click", () => appendSpecRow("", ""));

    els.edImgFile?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (file) handleProductPhotoSelected(file);
    });

    els.edImgCropSquare?.addEventListener("change", () => {
      if (state.lastRawImageFile) {
        handleProductPhotoSelected(state.lastRawImageFile);
      }
    });

    els.toggleGalleryBtn?.addEventListener("click", () => {
      if (!els.existingGallery) return;
      const willShow = els.existingGallery.hidden;
      if (willShow) renderExistingImagesGallery();
      els.existingGallery.hidden = !willShow;
    });

    els.existingGallery?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-pick-img]");
      if (!btn) return;
      const imgPath = btn.getAttribute("data-pick-img");
      state.editorCurrentImage = imgPath;
      state.lastRawImageFile = null;
      if (els.edImgPreview) els.edImgPreview.src = resolveImgSrc(imgPath);
      renderExistingImagesGallery();
    });

    // رویدادهای تب ۲ (مشخصات مغازه و لوگو)
    [
      els.cfgAnnEnabled,
      els.cfgAnnText,
      els.cfgName,
      els.cfgTagline,
      els.cfgFooterSubtitle,
      els.cfgAddress,
      els.cfgHours,
      els.cfgFooterAbout,
      els.cfgPhoneRaw,
      els.cfgTgPhone,
      els.cfgTgUrl,
      els.cfgIgHandle,
      els.cfgIgUrl
    ].forEach((inp) => {
      inp?.addEventListener("input", syncStoreConfigFromInputs);
      inp?.addEventListener("change", syncStoreConfigFromInputs);
    });

    els.cfgLogoFile?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const { dataUrl, base64Content } = await processImageOnCanvas(file, {
          width: 256,
          height: 256,
          mode: "cover",
          mime: "image/png",
          quality: 0.92
        });
        const fn = `store-logo-${Date.now()}.png`;
        const rel = `./assets/images/${fn}`;
        state.pendingUploads.set(rel, {
          repoPath: `assets/images/${fn}`,
          base64Content,
          previewDataUrl: dataUrl
        });
        state.data.config.logoImage = rel;
        els.cfgLogoPreview.src = dataUrl;
        if (els.headerLogo) els.headerLogo.src = dataUrl;
        markDirty(true);
        showToast("لوگوی جدید آماده ذخیره در سایت شد.");
      } catch (err) {
        showToast(err.message || "خطا در پردازش لوگو");
      }
    });

    // رویدادهای تب ۳ (بنر، تیترها، کارت‌های اعتماد، خودروها و دسته‌بندی‌ها)
    els.cfgHeroFile?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const { dataUrl, base64Content } = await processImageOnCanvas(file, {
          width: 960,
          height: 720,
          mode: "cover",
          bg: "#0F172A",
          mime: "image/jpeg",
          quality: 0.86
        });
        const fn = `hero-banner-${Date.now()}.jpg`;
        const rel = `./assets/images/${fn}`;
        state.pendingUploads.set(rel, {
          repoPath: `assets/images/${fn}`,
          base64Content,
          previewDataUrl: dataUrl
        });
        state.data.config.heroBannerImage = rel;
        els.cfgHeroPreview.src = dataUrl;
        markDirty(true);
        showToast("بنر جدید صفحه اصلی آماده ذخیره شد.");
      } catch (err) {
        showToast(err.message || "خطا در پردازش بنر");
      }
    });

    const syncHeroFields = () => {
      const cfg = state.data.config;
      cfg.heroEyebrow = els.cfgHeroEyebrow.value.trim();
      cfg.heroTitleStart = els.cfgHeroStart.value.trim();
      cfg.heroTitleHighlight = els.cfgHeroHighlight.value.trim();
      cfg.heroTitleEnd = els.cfgHeroEnd.value.trim();
      cfg.heroSubtitle = els.cfgHeroSubtitle.value.trim();
      cfg.heroOverlayTitle = els.cfgHeroOverlay.value.trim();
      markDirty(true);
    };
    [
      els.cfgHeroEyebrow,
      els.cfgHeroStart,
      els.cfgHeroHighlight,
      els.cfgHeroEnd,
      els.cfgHeroSubtitle,
      els.cfgHeroOverlay
    ].forEach((inp) => inp?.addEventListener("input", syncHeroFields));

    els.trustList?.addEventListener("input", (e) => {
      const tInp = e.target.closest("[data-trust-title]");
      if (tInp) {
        const i = Number(tInp.getAttribute("data-trust-title"));
        state.data.config.trustItems[i].title = tInp.value;
        markDirty(true);
        return;
      }
      const dInp = e.target.closest("[data-trust-desc]");
      if (dInp) {
        const i = Number(dInp.getAttribute("data-trust-desc"));
        state.data.config.trustItems[i].desc = dInp.value;
        markDirty(true);
      }
    });

    // مدیریت خودروها
    els.vehiclesList?.addEventListener("input", (e) => {
      const n = e.target.closest("[data-veh-name]");
      if (n) {
        state.data.vehicles[Number(n.getAttribute("data-veh-name"))].name = n.value;
        markDirty(true);
      }
      const f = e.target.closest("[data-veh-finder]");
      if (f) {
        state.data.vehicles[Number(f.getAttribute("data-veh-finder"))].finderLabel = f.value;
        markDirty(true);
      }
      const s = e.target.closest("[data-veh-sub]");
      if (s) {
        state.data.vehicles[Number(s.getAttribute("data-veh-sub"))].subtitle = s.value;
        markDirty(true);
      }
    });

    els.vehiclesList?.addEventListener("click", (e) => {
      const del = e.target.closest("[data-del-veh]");
      if (!del) return;
      const idx = Number(del.getAttribute("data-del-veh"));
      const v = state.data.vehicles[idx];
      if (window.confirm(`خودروی «${v.name}» از لیست فیلتر خودروها حذف شود؟`)) {
        state.data.vehicles.splice(idx, 1);
        markDirty(true);
        renderVehiclesManager();
        renderTextsTab();
      }
    });

    els.addVehicleBtn?.addEventListener("click", () => {
      const newVeh = {
        id: `car-${Date.now()}`,
        name: "تیبا و کوییک",
        finderLabel: "تیبا / کوییک / ساینا",
        subtitle: "تیبا ۱ و ۲، ساینا و کوییک",
        badge: "جدید"
      };
      // قبل از گزینه عمومی قرار بگیرد
      const univIdx = state.data.vehicles.findIndex((v) => v.id === "universal");
      if (univIdx !== -1) state.data.vehicles.splice(univIdx, 0, newVeh);
      else state.data.vehicles.push(newVeh);
      markDirty(true);
      renderVehiclesManager();
      renderTextsTab();
      showToast("خودروی جدید اضافه شد؛ نام آن را به دلخواه ویرایش کنید.");
    });

    // مدیریت دسته‌بندی‌ها
    els.categoriesList?.addEventListener("input", (e) => {
      const t = e.target.closest("[data-cat-title]");
      if (t) {
        state.data.categories[Number(t.getAttribute("data-cat-title"))].title = t.value;
        populateCategoryFilterDropdowns();
        markDirty(true);
      }
      const sh = e.target.closest("[data-cat-short]");
      if (sh) {
        state.data.categories[Number(sh.getAttribute("data-cat-short"))].shortTitle = sh.value;
        markDirty(true);
      }
      const d = e.target.closest("[data-cat-desc]");
      if (d) {
        state.data.categories[Number(d.getAttribute("data-cat-desc"))].description = d.value;
        markDirty(true);
      }
    });

    els.categoriesList?.addEventListener("click", (e) => {
      const del = e.target.closest("[data-del-cat]");
      if (!del) return;
      const idx = Number(del.getAttribute("data-del-cat"));
      const cat = state.data.categories[idx];
      if (window.confirm(`دسته‌بندی «${cat.title}» حذف شود؟`)) {
        state.data.categories.splice(idx, 1);
        markDirty(true);
        populateCategoryFilterDropdowns();
        renderCategoriesManager();
        renderTextsTab();
      }
    });

    els.addCategoryBtn?.addEventListener("click", () => {
      state.data.categories.push({
        id: `cat-${Date.now()}`,
        title: "بدنه، چراغ و تزئینات",
        shortTitle: "بدنه و چراغ",
        description: "چراغ جلو و عقب، آینه، سپر و لوازم جانبی خودرو",
        icon: "engine"
      });
      markDirty(true);
      populateCategoryFilterDropdowns();
      renderCategoriesManager();
      renderTextsTab();
      showToast("دسته‌بندی جدید اضافه شد.");
    });

    // رویدادهای تب ۴ (نکات فنی و پشتیبان‌گیری)
    els.tipsList?.addEventListener("input", (e) => {
      const t = e.target.closest("[data-tip-title]");
      if (t) {
        state.data.tips[Number(t.getAttribute("data-tip-title"))].title = t.value;
        markDirty(true);
      }
      const tg = e.target.closest("[data-tip-tag]");
      if (tg) {
        state.data.tips[Number(tg.getAttribute("data-tip-tag"))].tag = tg.value;
        markDirty(true);
      }
      const tm = e.target.closest("[data-tip-time]");
      if (tm) {
        state.data.tips[Number(tm.getAttribute("data-tip-time"))].readTime = tm.value;
        markDirty(true);
      }
      const sm = e.target.closest("[data-tip-summary]");
      if (sm) {
        state.data.tips[Number(sm.getAttribute("data-tip-summary"))].summary = sm.value;
        markDirty(true);
      }
      const bl = e.target.closest("[data-tip-bullets]");
      if (bl) {
        state.data.tips[Number(bl.getAttribute("data-tip-bullets"))].bulletPoints = bl.value
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean);
        markDirty(true);
      }
      const cta = e.target.closest("[data-tip-cta]");
      if (cta) {
        state.data.tips[Number(cta.getAttribute("data-tip-cta"))].ctaLabel = cta.value;
        markDirty(true);
      }
    });

    els.tipsList?.addEventListener("change", (e) => {
      const c = e.target.closest("[data-tip-cat]");
      if (c) {
        state.data.tips[Number(c.getAttribute("data-tip-cat"))].relatedCategory = c.value;
        markDirty(true);
      }
    });

    els.tipsList?.addEventListener("click", (e) => {
      const del = e.target.closest("[data-del-tip]");
      if (!del) return;
      const idx = Number(del.getAttribute("data-del-tip"));
      if (window.confirm("این مطلب آموزشی حذف شود؟")) {
        state.data.tips.splice(idx, 1);
        markDirty(true);
        renderTipsTab();
      }
    });

    els.addTipBtn?.addEventListener("click", () => {
      state.data.tips.unshift({
        id: `tip-${Date.now()}`,
        tag: "نکته کاربردی",
        readTime: "۲ دقیقه مطالعه",
        title: "عنوان نکته فنی جدید",
        summary: "توضیح کوتاه و مفید برای راهنمایی رانندگان و مشتریان فروشگاه...",
        bulletPoints: ["نکته اول نگهداری خودرو", "نکته دوم بررسی دوره‌ای قطعه"],
        relatedCategory: state.data.categories?.[0]?.id || "engine-fuel",
        ctaLabel: "مشاهده قطعات مرتبط"
      });
      markDirty(true);
      renderTipsTab();
      showToast("مطلب فنی جدید اضافه شد.");
    });

    // دانلود و بازگردانی بکاپ JSON
    els.downloadBackupBtn?.addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(state.data, null, 2)], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `mohammadreza-yadak-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast("فایل پشتیبان با موفقیت دانلود شد.");
    });

    els.restoreBackupInput?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          if (!parsed || !Array.isArray(parsed.products) || !parsed.config) {
            throw new Error("ساختار فایل پشتیبان معتبر نیست.");
          }
          state.data = parsed;
          markDirty(true);
          renderAllTabs();
          showToast("اطلاعات فایل پشتیبان بارگذاری شد؛ برای اعمال نهایی دکمه ذخیره پایین صفحه را بزنید.");
        } catch (err) {
          showToast(err.message || "خطا در خواندن فایل پشتیبان");
        }
      };
      reader.readAsText(file, "utf-8");
    });

    // دکمه‌های ذخیره نهایی و لغو تغییرات
    els.publishBtn?.addEventListener("click", publishAllChanges);

    els.discardBtn?.addEventListener("click", () => {
      if (!window.confirm("همه تغییرات ذخیره نشده لغو شوند و به حالت قبل برگردند؟")) return;
      state.data = deepClone(state.cleanSnapshot);
      state.pendingUploads.clear();
      markDirty(false);
      renderAllTabs();
      showToast("تغییرات لغو شد.");
    });

      // هشدار خروج تصادفی در صورت داشتن تغییرات ذخیره نشده
      window.addEventListener("beforeunload", (e) => {
        if (state.isDirty) {
          e.preventDefault();
          e.returnValue = "";
        }
      });

      bindExtendedThemeAndPaymentEvents();
    }

  const THEME_PRESETS = {
    "industrial-amber": {
      primaryColor: "#EA580C",
      primaryHoverColor: "#C2410C",
      accentColor: "#F59E0B",
      headerBgColor: "#0F172A",
      secondaryDarkColor: "#1E293B",
      pageBgColor: "#F8FAFC",
      cardBgColor: "#FFFFFF"
    },
    "sport-red": {
      primaryColor: "#DC2626",
      primaryHoverColor: "#B91C1C",
      accentColor: "#EF4444",
      headerBgColor: "#111827",
      secondaryDarkColor: "#1F2937",
      pageBgColor: "#F9FAFB",
      cardBgColor: "#FFFFFF"
    },
    "royal-gold": {
      primaryColor: "#D97706",
      primaryHoverColor: "#B45309",
      accentColor: "#F59E0B",
      headerBgColor: "#090D16",
      secondaryDarkColor: "#161E2E",
      pageBgColor: "#F8FAFC",
      cardBgColor: "#FFFFFF"
    },
    "isaco-blue": {
      primaryColor: "#0284C7",
      primaryHoverColor: "#0369A1",
      accentColor: "#38BDF8",
      headerBgColor: "#0F172A",
      secondaryDarkColor: "#1E293B",
      pageBgColor: "#F8FAFC",
      cardBgColor: "#FFFFFF"
    },
    "emerald-slate": {
      primaryColor: "#059669",
      primaryHoverColor: "#047857",
      accentColor: "#10B981",
      headerBgColor: "#0F172A",
      secondaryDarkColor: "#1E293B",
      pageBgColor: "#F8FAFC",
      cardBgColor: "#FFFFFF"
    }
  };

  function ensureExtendedConfigDefaults() {
    if (!state.data) return;
    if (!state.data.config) state.data.config = {};
    const cfg = state.data.config;

    cfg.theme = Object.assign(
      {
        preset: "industrial-amber",
        primaryColor: "#EA580C",
        primaryHoverColor: "#C2410C",
        accentColor: "#F59E0B",
        headerBgColor: "#0F172A",
        secondaryDarkColor: "#1E293B",
        pageBgColor: "#F8FAFC",
        cardBgColor: "#FFFFFF",
        secondaryBtnBg: "#F1F5F9",
        secondaryBtnText: "#1E293B",
        onlinePayBtnColor: "#16A34A",
        telegramBtnColor: "#0284C7",
        buttonShape: "rounded",
        buttonSize: "md",
        buttonStyle: "shadow",
        cardRadius: "md",
        fontSizeScale: "md",
        mobileGridCols: 1,
        desktopGridCols: 4,
        productImageFit: "contain",
        floatingPosition: "left",
        animationLevel: "rich",
        sections: {}
      },
      cfg.theme || {}
    );

    cfg.theme.sections = Object.assign(
      {
        showTopBar: true,
        showPartFinder: true,
        showVehiclesStrip: true,
        showCategoriesGrid: true,
        showTrustSection: true,
        showTipsSection: true,
        showFloatingContact: true,
        showFooterAdminLink: true,
        showScrollProgress: true
      },
      cfg.theme.sections || {}
    );

    cfg.buttons = Object.assign(
      {
        addToCartText: "افزودن به سبد",
        addToCartAddedText: "اضافه شد ✓",
        addToCartIcon: "plus",
        addToCartCustomImg: "",
        detailsBtnText: "جزئیات فنی",
        detailsBtnCustomImg: "",
        outOfStockBtnText: "تماس برای موجودی",
        modalAddBtnText: "افزودن به سبد خرید",
        modalAddBtnCustomImg: "",
        modalOutBtnText: "ناموجود — استعلام تلفنی",
        modalCallBtnText: "مشاوره تلفنی درباره این قطعه:",
        finderBtnText: "مشاهده قطعات",
        finderBtnIcon: "search",
        finderBtnCustomImg: "",
        categoryCardCtaText: "مشاهده محصولات",
        headerCallText: "تماس",
        headerCallCustomImg: "",
        headerCartText: "سبد خرید",
        headerCartCustomImg: "",
        floatingBtnText: "ارتباط سریع",
        floatingBtnCustomImg: "",
        floatingTelegramText: "پیام و سفارش در تلگرام",
        floatingPhoneText: "مشاوره تلفنی:",
        clearCartBtnText: "خالی کردن سبد",
        cartBrowseBtnText: "مشاهده کاتالوگ قطعات",
        copyOrderBtnText: "کپی متن سفارش",
        copyOrderCustomImg: "",
        resetFiltersBtnText: "حذف همه فیلترها",
        emptyResetBtnText: "نمایش همه محصولات فروشگاه",
        emptyCallBtnText: "استعلام تلفنی:",
        shaparakProceedBtnText: "ورود به درگاه امن بانکی و پرداخت",
        copyCardBtnText: "کپی شماره کارت",
        receiptSmsBtnText: "ارسال رسید با پیامک",
        receiptTgBtnText: "ارسال رسید در تلگرام",
        topbarTelegramText: "سفارش تلگرامی",
        topbarInstagramText: "اینستاگرام",
        footerAdminLinkText: "پنل مدیریت"
      },
      cfg.buttons || {}
    );

    cfg.labels = Object.assign(
      {
        searchPlaceholder: "جستجوی قطعه، خودرو یا برند (مثلاً لنت پراید، سنسور، ۱۰W-۴۰)...",
        allCategoriesText: "همه دسته‌ها",
        allVehiclesText: "همه خودروها",
        heroOverlaySubPrefix: "مشاوره مستقیم فنی پیش از خرید:",
        finderBoxTitle: "جستجوی سریع قطعه بر اساس خودرو",
        finderBoxHint: "انتخاب خودرو و نوع قطعه",
        finderVehicleLabel: "نوع خودرو",
        finderCategoryLabel: "دسته‌بندی قطعه",
        vehiclesSectionTitle: "انتخاب سریع بر اساس خودرو",
        vehiclesSectionDesc: "با کلیک روی خودروی خود، تمامی قطعات و روانکارهای سازگار با آن را ببینید",
        categoriesSectionTitle: "دسته‌بندی قطعات و ملزومات خودرو",
        categoriesSectionDesc: "تامین یکجای قطعات فنی، لوازم مصرفی، روغن موتور و چسب‌های تخصصی",
        catalogSectionTitle: "فهرست موجودی و قیمت قطعات",
        catalogSectionDesc: "برای مشاهده مشخصات کامل فنی روی هر محصول کلیک کنید یا مستقیماً به سبد سفارش بیفزایید",
        sortLabel: "مرتب‌سازی:",
        sortFeaturedText: "پیشنهادی فروشگاه",
        sortPriceAscText: "ارزان‌ترین به گران‌ترین",
        sortPriceDescText: "گران‌ترین به ارزان‌ترین",
        priceLabelText: "قیمت مصرف‌کننده:",
        currencyLabel: "تومان",
        emptyCatalogTitle: "قطعه‌ای با این مشخصات در فیلتر فعلی پیدا نشد",
        emptyCatalogDesc:
          "بسیاری از قطعات کمیاب و خرده‌ریزهای موتوری و برقی در انبار فروشگاه موجود است. فیلترها را پاک کنید یا برای استعلام فوری موجودی تماس بگیرید.",
        tipsSectionTitle: "نکات فنی و نگهداری خودرو",
        tipsSectionDesc: "توصیه‌های کاربردی برای افزایش عمر موتور، کاهش مصرف سوخت و تعمیرات اصولی",
        productModalHeaderTitle: "مشخصات فنی و بررسی قطعه",
        modalCompatHeading: "خودروها و موارد سازگار:",
        modalSpecsHeading: "جدول مشخصات فنی:",
        modalUnitPriceLabel: "قیمت واحد قطعه:",
        cartTitle: "سبد سفارش قطعات",
        emptyCartTitle: "سبد خرید شما فعلاً خالی است",
        emptyCartDesc:
          "قطعات، روغن موتور یا ملزومات موردنیاز خود را از کاتالوگ انتخاب کنید تا فاکتور سفارش شما آماده ارسال شود.",
        customerFormTitle: "مشخصات خریدار و نحوه تحویل",
        cartTotalLabel: "مبلغ قابل پرداخت",
        paymentModalTitle: "تکمیل پرداخت و نهایی‌سازی سفارش",
        payTabOnlineText: "درگاه آنلاین شاپرک",
        payTabCardText: "کارت‌به‌کارت بانکی",
        shaparakNoticeText:
          "نکته مهم شاپرک: پیش از ورود به صفحه درگاه بانکی، فیلترشکن گوشی خود را خاموش کنید تا پرداخت بدون خطا انجام شود.",
        footerQuickHeading: "دسترسی سریع به قطعات",
        footerContactHeading: "اطلاعات تماس و نشانی فروشگاه",
        footerCopyright: `تمامی حقوق برای فروشگاه «${cfg.name || "لوازم یدکی محمدرضا"}» محفوظ است.`,
        footerEndTagline: `${cfg.address || "خلخال، جاده سنتو"} — عرضه قطعات اصلی خودرو`
      },
      cfg.labels || {}
    );

    if (!Array.isArray(cfg.footerLinks) || cfg.footerLinks.length === 0) {
      cfg.footerLinks = [
        { label: "لوازم یدکی پراید", filterType: "vehicle", targetId: "pride" },
        { label: "لوازم یدکی پژو ۴۰۵، ۲۰۶ و پارس", filterType: "vehicle", targetId: "peugeot" },
        { label: "لوازم یدکی سمند", filterType: "vehicle", targetId: "samand" },
        { label: "لوازم یدکی نیسان زامیاد", filterType: "vehicle", targetId: "nissan" },
        { label: "لوازم یدکی پیکان", filterType: "vehicle", targetId: "paykan" },
        { label: "روغن موتور، ضدیخ و گریس نسوز", filterType: "category", targetId: "oils-fluids" },
        { label: "چسب واشرساز، ۱۲۳ و اسپری‌ها", filterType: "category", targetId: "adhesives-chemicals" }
      ];
    }

    cfg.payment = Object.assign(
      {
        shippingNote: "تحویل حضوری در خلخال (جاده سنتو) رایگان — ارسال سریع به سراسر کشور",
        shippingFee: 0,
        onlineGateway: {},
        cardToCard: {},
        telegramOrder: {},
        smsOrder: {},
        phoneOrder: {}
      },
      cfg.payment || {}
    );

    cfg.payment.onlineGateway = Object.assign(
      {
        enabled: true,
        provider: "payping",
        merchantIdOrUsername: "",
        gatewayUrl: "",
        buttonText: "پرداخت آنلاین با کارت‌های عضو شتاب",
        buttonCustomImg: ""
      },
      cfg.payment.onlineGateway || {}
    );

    cfg.payment.cardToCard = Object.assign(
      {
        enabled: true,
        cardNumber: "",
        cardHolder: "محمدرضا",
        bankName: "بانک ملت",
        shebaNumber: "",
        buttonText: "پرداخت کارت‌به‌کارت بانکی",
        buttonCustomImg: ""
      },
      cfg.payment.cardToCard || {}
    );

    cfg.payment.telegramOrder = Object.assign(
      { enabled: true, buttonText: "ثبت و ارسال سفارش در تلگرام", buttonCustomImg: "" },
      cfg.payment.telegramOrder || {}
    );

    cfg.payment.smsOrder = Object.assign(
      { enabled: true, buttonText: "ارسال سفارش با پیامک (بدون فیلترشکن)", buttonCustomImg: "" },
      cfg.payment.smsOrder || {}
    );

    cfg.payment.phoneOrder = Object.assign(
      { enabled: true, buttonText: "تماس مستقیم برای سفارش", buttonCustomImg: "" },
      cfg.payment.phoneOrder || {}
    );
  }

  // ==================== کنترلر پیش‌نمایش زنده کل سایت داخل پنل ====================
  function buildPreviewImageOverrides() {
    const mapObj = {};
    for (const [relPath, info] of state.pendingUploads.entries()) {
      mapObj[relPath] = info.previewDataUrl;
    }
    for (const [relPath, dataUrl] of state.previewCache.entries()) {
      if (!mapObj[relPath]) mapObj[relPath] = dataUrl;
    }
    return mapObj;
  }

  function syncLivePreviewNow() {
    if (!state.data || state.previewMode === "closed") return;
    const iframe = document.getElementById("live-site-preview-iframe");
    if (!iframe || !iframe.contentWindow) return;
    try {
      iframe.contentWindow.postMessage(
        {
          type: "MR_YADAK_PREVIEW_SYNC",
          storeData: state.data,
          imageOverrides: buildPreviewImageOverrides()
        },
        window.location.origin
      );
    } catch (_e) {}
  }

  function sendPreviewAction(actionName) {
    if (state.previewMode === "closed") {
      setLivePreviewMode("fullscreen");
    }
    const iframe = document.getElementById("live-site-preview-iframe");
    if (!iframe || !iframe.contentWindow) return;
    setTimeout(() => {
      try {
        iframe.contentWindow.postMessage(
          { type: "MR_YADAK_PREVIEW_ACTION", action: actionName },
          window.location.origin
        );
      } catch (_e) {}
    }, state.previewLoaded ? 40 : 420);
  }

  function setLivePreviewDevice(dev) {
    state.previewDevice = dev === "desktop" ? "desktop" : "mobile";
    const dock = document.getElementById("live-site-preview-dock");
    if (dock) {
      dock.classList.toggle("device-mobile", state.previewDevice === "mobile");
      dock.classList.toggle("device-desktop", state.previewDevice === "desktop");
    }
    document.getElementById("preview-dev-mobile")?.classList.toggle("is-active", state.previewDevice === "mobile");
    document.getElementById("preview-dev-desktop")?.classList.toggle("is-active", state.previewDevice === "desktop");
  }

  function setLivePreviewMode(mode) {
    const dock = document.getElementById("live-site-preview-dock");
    const iframe = document.getElementById("live-site-preview-iframe");
    const splitBtn = document.getElementById("toggle-split-preview-btn");
    const switchModeBtn = document.getElementById("switch-preview-mode-btn");
    if (!dock || !iframe) return;

    state.previewMode = mode;
    document.body.classList.toggle("preview-mode-split", mode === "split");
    document.body.classList.toggle("preview-mode-fullscreen", mode === "fullscreen");

    if (mode === "closed") {
      dock.hidden = true;
      splitBtn?.classList.remove("is-active");
      return;
    }

    dock.hidden = false;
    setLivePreviewDevice(state.previewDevice);
    splitBtn?.classList.toggle("is-active", mode === "split");
    if (switchModeBtn) {
      switchModeBtn.textContent = mode === "fullscreen" ? "◫ نمایش همزمان با ویرایش" : "بزرگ‌نمایی تمام‌صفحه";
    }

    if (!iframe.getAttribute("src")) {
      iframe.setAttribute("src", `./index.html?preview=1&t=${Date.now()}`);
    } else {
      syncLivePreviewNow();
    }
  }

  function renderMiniThumb(thumbId, clearBtnId, imgPath) {
    const th = document.getElementById(thumbId);
    const cl = document.getElementById(clearBtnId);
    if (!th || !cl) return;
    if (imgPath) {
      th.hidden = false;
      th.innerHTML = `<img src="${escapeHtml(resolveImgSrc(imgPath))}" alt="" />`;
      cl.hidden = false;
    } else {
      th.hidden = true;
      th.innerHTML = "";
      cl.hidden = true;
    }
  }

  function updateLiveThemePreview() {
    const th = state.data?.config?.theme;
    const bt = state.data?.config?.buttons;
    const lb = state.data?.config?.labels;
    if (!th || !bt) return;

    const lpHeader = document.getElementById("lp-header");
    const lpCart = document.getElementById("lp-cart-btn");
    const lpBody = document.getElementById("lp-body");
    const lpCard = document.getElementById("lp-card");
    const lpDetails = document.getElementById("lp-details-btn");
    const lpAdd = document.getElementById("lp-add-btn");
    if (!lpHeader || !lpAdd) return;

    const radiusMap = { sharp: "5px", rounded: "12px", pill: "999px" };
    const cardRMap = { sharp: "8px", md: "16px", lg: "24px" };
    const sizeMap = {
      sm: { h: "36px", fs: "12.5px", px: "10px" },
      md: { h: "43px", fs: "13.5px", px: "14px" },
      lg: { h: "51px", fs: "15px", px: "18px" }
    };
    const r = radiusMap[th.buttonShape] || "12px";
    const sz = sizeMap[th.buttonSize] || sizeMap.md;
    const shadow = th.buttonStyle === "shadow" ? "0 6px 14px rgba(0,0,0,0.18)" : "none";
    const border = th.buttonStyle === "bordered" ? "2px solid rgba(255,255,255,0.4)" : "none";

    lpHeader.style.backgroundColor = th.headerBgColor || "#0F172A";
    lpHeader.style.borderBottom = `2px solid ${th.accentColor || "#F59E0B"}`;
    lpCart.style.backgroundColor = th.primaryColor || "#EA580C";
    lpCart.style.borderRadius = r;
    lpCart.textContent = `${bt.headerCartText || "سبد خرید"} (۲)`;

    lpBody.style.backgroundColor = th.pageBgColor || "#F8FAFC";
    lpCard.style.backgroundColor = th.cardBgColor || "#FFFFFF";
    lpCard.style.borderRadius = cardRMap[th.cardRadius] || "16px";

    lpDetails.style.backgroundColor = th.secondaryBtnBg || "#F1F5F9";
    lpDetails.style.color = th.secondaryBtnText || "#1E293B";
    lpDetails.style.borderRadius = r;
    lpDetails.style.minHeight = sz.h;
    lpDetails.style.fontSize = sz.fs;
    lpDetails.style.paddingInline = sz.px;
    lpDetails.textContent = bt.detailsBtnText || "جزئیات فنی";

    lpAdd.style.backgroundColor = th.primaryColor || "#EA580C";
    lpAdd.style.borderRadius = r;
    lpAdd.style.minHeight = sz.h;
    lpAdd.style.fontSize = sz.fs;
    lpAdd.style.paddingInline = sz.px;
    lpAdd.style.boxShadow = shadow;
    lpAdd.style.border = border;

    let iconHtml = "";
    if (bt.addToCartCustomImg) {
      iconHtml = `<img src="${escapeHtml(resolveImgSrc(bt.addToCartCustomImg))}" alt="" style="width:19px;height:19px;object-fit:contain;border-radius:4px;" />`;
    } else if (bt.addToCartIcon === "plus") {
      iconHtml = `<span>+</span>`;
    } else if (bt.addToCartIcon === "check") {
      iconHtml = `<span>✓</span>`;
    } else if (bt.addToCartIcon === "bolt") {
      iconHtml = `<span>⚡</span>`;
    } else if (bt.addToCartIcon === "cart") {
      iconHtml = `<span>🛒</span>`;
    }
    lpAdd.innerHTML = `${iconHtml}<span>${escapeHtml(bt.addToCartText || "افزودن به سبد")}</span>`;

    if (lb?.currencyLabel) {
      const priceStrong = lpCard.querySelector("strong");
      if (priceStrong) priceStrong.textContent = `۴۸۰٬۰۰۰ ${lb.currencyLabel}`;
    }

    document.querySelectorAll("#theme-presets-grid .preset-btn").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-preset") === th.preset);
    });
  }

  function renderAppearanceTab() {
    const th = state.data.config.theme;
    const bt = state.data.config.buttons;
    const sec = th.sections;

    const setVal = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.value = v;
    };
    const setChk = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.checked = Boolean(v);
    };

    setVal("th-primary-color", th.primaryColor || "#EA580C");
    setVal("th-accent-color", th.accentColor || "#F59E0B");
    setVal("th-header-color", th.headerBgColor || "#0F172A");
    setVal("th-page-bg", th.pageBgColor || "#F8FAFC");
    setVal("th-card-bg", th.cardBgColor || "#FFFFFF");
    setVal("th-sec-btn-bg", th.secondaryBtnBg || "#F1F5F9");
    setVal("th-sec-btn-text", th.secondaryBtnText || "#1E293B");
    setVal("th-online-btn-color", th.onlinePayBtnColor || "#16A34A");
    setVal("th-tg-btn-color", th.telegramBtnColor || "#0284C7");

    setVal("th-btn-shape", th.buttonShape || "rounded");
    setVal("th-btn-size", th.buttonSize || "md");
    setVal("th-btn-style", th.buttonStyle || "shadow");
    setVal("th-anim-level", th.animationLevel || "rich");
    setVal("th-floating-pos", th.floatingPosition || "left");

    // تمام دکمه‌های سایت
    setVal("btn-cfg-add-text", bt.addToCartText || "افزودن به سبد");
    setVal("btn-cfg-added-text", bt.addToCartAddedText || "اضافه شد ✓");
    setVal("btn-cfg-add-icon", bt.addToCartIcon || "plus");
    setVal("btn-cfg-details-text", bt.detailsBtnText || "جزئیات فنی");
    setVal("btn-cfg-out-text", bt.outOfStockBtnText || "تماس برای موجودی");
    setVal("btn-cfg-cat-cta-text", bt.categoryCardCtaText || "مشاهده محصولات");

    setVal("btn-cfg-call-text", bt.headerCallText || "تماس");
    setVal("btn-cfg-cart-text", bt.headerCartText || "سبد خرید");
    setVal("btn-cfg-finder-text", bt.finderBtnText || "مشاهده قطعات");
    setVal("btn-cfg-finder-icon", bt.finderBtnIcon || "search");
    setVal("btn-cfg-topbar-tg", bt.topbarTelegramText || "سفارش تلگرامی");
    setVal("btn-cfg-topbar-ig", bt.topbarInstagramText || "اینستاگرام");

    setVal("btn-cfg-modal-add", bt.modalAddBtnText || "افزودن به سبد خرید");
    setVal("btn-cfg-modal-out", bt.modalOutBtnText || "ناموجود — استعلام تلفنی");
    setVal("btn-cfg-modal-call", bt.modalCallBtnText || "مشاوره تلفنی درباره این قطعه:");
    setVal("btn-cfg-reset-filters", bt.resetFiltersBtnText || "حذف همه فیلترها");
    setVal("btn-cfg-empty-reset", bt.emptyResetBtnText || "نمایش همه محصولات فروشگاه");
    setVal("btn-cfg-empty-call", bt.emptyCallBtnText || "استعلام تلفنی:");

    setVal("btn-cfg-clear-cart", bt.clearCartBtnText || "خالی کردن سبد");
    setVal("btn-cfg-cart-browse", bt.cartBrowseBtnText || "مشاهده کاتالوگ قطعات");
    setVal("btn-cfg-copy-order", bt.copyOrderBtnText || "کپی متن سفارش");
    setVal("btn-cfg-shaparak-go", bt.shaparakProceedBtnText || "ورود به درگاه امن بانکی و پرداخت");
    setVal("btn-cfg-copy-card", bt.copyCardBtnText || "کپی شماره کارت");
    setVal("btn-cfg-receipt-sms", bt.receiptSmsBtnText || "ارسال رسید با پیامک");
    setVal("btn-cfg-receipt-tg", bt.receiptTgBtnText || "ارسال رسید در تلگرام");
    setVal("btn-cfg-float-text", bt.floatingBtnText || "ارتباط سریع");
    setVal("btn-cfg-float-tg", bt.floatingTelegramText || "پیام و سفارش در تلگرام");
    setVal("btn-cfg-float-phone", bt.floatingPhoneText || "مشاوره تلفنی:");
    setVal("btn-cfg-footer-admin", bt.footerAdminLinkText || "پنل مدیریت");

    renderMiniThumb("btn-add-custom-thumb", "btn-add-custom-clear", bt.addToCartCustomImg);
    renderMiniThumb("btn-details-custom-thumb", "btn-details-custom-clear", bt.detailsBtnCustomImg);
    renderMiniThumb("btn-call-custom-thumb", "btn-call-custom-clear", bt.headerCallCustomImg);
    renderMiniThumb("btn-cart-custom-thumb", "btn-cart-custom-clear", bt.headerCartCustomImg);
    renderMiniThumb("btn-finder-custom-thumb", "btn-finder-custom-clear", bt.finderBtnCustomImg);
    renderMiniThumb("btn-modal-add-custom-thumb", "btn-modal-add-custom-clear", bt.modalAddBtnCustomImg);
    renderMiniThumb("btn-copy-custom-thumb", "btn-copy-custom-clear", bt.copyOrderCustomImg);
    renderMiniThumb("btn-float-custom-thumb", "btn-float-custom-clear", bt.floatingBtnCustomImg);

    setVal("th-mobile-cols", String(th.mobileGridCols || 1));
    setVal("th-desktop-cols", String(th.desktopGridCols || 4));
    setVal("th-card-radius", th.cardRadius || "md");
    setVal("th-font-scale", th.fontSizeScale || "md");
    setVal("th-img-fit", th.productImageFit || "contain");

    setChk("sec-show-progress", sec.showScrollProgress !== false);
    setChk("sec-show-topbar", sec.showTopBar !== false);
    setChk("sec-show-finder", sec.showPartFinder !== false);
    setChk("sec-show-vehicles", sec.showVehiclesStrip !== false);
    setChk("sec-show-categories", sec.showCategoriesGrid !== false);
    setChk("sec-show-trust", sec.showTrustSection !== false);
    setChk("sec-show-tips", sec.showTipsSection !== false);
    setChk("sec-show-floating", sec.showFloatingContact !== false);
    setChk("sec-show-admin-link", sec.showFooterAdminLink !== false);

    updateLiveThemePreview();
  }

  // ==================== تب تیترها، نوشته‌ها، گزینه‌های جستجوگر و دکمه‌های فوتر ====================
  const LABEL_INPUT_MAP = [
    ["lbl-search-placeholder", "searchPlaceholder"],
    ["lbl-hero-overlay-sub", "heroOverlaySubPrefix"],
    ["lbl-all-categories", "allCategoriesText"],
    ["lbl-all-vehicles", "allVehiclesText"],
    ["lbl-finder-title", "finderBoxTitle"],
    ["lbl-finder-hint", "finderBoxHint"],
    ["lbl-finder-veh-label", "finderVehicleLabel"],
    ["lbl-finder-cat-label", "finderCategoryLabel"],
    ["lbl-veh-sec-title", "vehiclesSectionTitle"],
    ["lbl-veh-sec-desc", "vehiclesSectionDesc"],
    ["lbl-cat-sec-title", "categoriesSectionTitle"],
    ["lbl-cat-sec-desc", "categoriesSectionDesc"],
    ["lbl-catalog-title", "catalogSectionTitle"],
    ["lbl-catalog-desc", "catalogSectionDesc"],
    ["lbl-tips-title", "tipsSectionTitle"],
    ["lbl-tips-desc", "tipsSectionDesc"],
    ["lbl-price-label", "priceLabelText"],
    ["lbl-currency", "currencyLabel"],
    ["lbl-sort-label", "sortLabel"],
    ["lbl-sort-featured", "sortFeaturedText"],
    ["lbl-sort-asc", "sortPriceAscText"],
    ["lbl-sort-desc", "sortPriceDescText"],
    ["lbl-empty-cat-title", "emptyCatalogTitle"],
    ["lbl-empty-cat-desc", "emptyCatalogDesc"],
    ["lbl-prod-modal-title", "productModalHeaderTitle"],
    ["lbl-modal-compat", "modalCompatHeading"],
    ["lbl-modal-specs", "modalSpecsHeading"],
    ["lbl-modal-unit-price", "modalUnitPriceLabel"],
    ["lbl-cart-title", "cartTitle"],
    ["lbl-cart-total", "cartTotalLabel"],
    ["lbl-empty-cart-title", "emptyCartTitle"],
    ["lbl-empty-cart-desc", "emptyCartDesc"],
    ["lbl-cust-form-title", "customerFormTitle"],
    ["lbl-pay-modal-title", "paymentModalTitle"],
    ["lbl-pay-tab-online", "payTabOnlineText"],
    ["lbl-pay-tab-card", "payTabCardText"],
    ["lbl-shaparak-notice", "shaparakNoticeText"],
    ["lbl-footer-quick-h", "footerQuickHeading"],
    ["lbl-footer-contact-h", "footerContactHeading"],
    ["lbl-footer-copyright", "footerCopyright"],
    ["lbl-footer-end-tag", "footerEndTagline"]
  ];

  function renderFinderGroupsManager() {
    const wrap = document.getElementById("admin-finder-groups-list");
    if (!wrap) return;
    const grps = Array.isArray(state.data.finderGroups) ? state.data.finderGroups : [];
    wrap.innerHTML = grps
      .map((g, i) => {
        if (g.id === "all") return "";
        return `
          <div class="form-field">
            <label class="form-label">گزینه فیلتر ${toPersianDigits(i)}</label>
            <input type="text" class="form-input" data-finder-grp-label="${i}" value="${escapeHtml(g.label || "")}" />
          </div>
        `;
      })
      .join("");
  }

  function renderFooterLinksManager() {
    const wrap = document.getElementById("admin-footer-links-list");
    if (!wrap) return;
    const links = state.data.config.footerLinks || [];
    const vehs = state.data.vehicles || [];
    const cats = state.data.categories || [];

    wrap.innerHTML = links
      .map((lnk, i) => {
        const isCat = lnk.filterType === "category";
        const targetOpts = isCat
          ? cats
              .map(
                (c) =>
                  `<option value="${escapeHtml(c.id)}" ${lnk.targetId === c.id ? "selected" : ""}>${escapeHtml(c.title)}</option>`
              )
              .join("")
          : vehs
              .map(
                (v) =>
                  `<option value="${escapeHtml(v.id)}" ${lnk.targetId === v.id ? "selected" : ""}>${escapeHtml(v.name)}</option>`
              )
              .join("");

        return `
          <div style="padding:10px;border:1px solid var(--slate-200);border-radius:10px;background:var(--slate-50);display:grid;grid-template-columns:1fr;gap:8px;">
            <div class="form-grid-2">
              <div class="form-field">
                <label class="form-label">متن دکمه فوتر ${toPersianDigits(i + 1)}</label>
                <input type="text" class="form-input" data-fl-label="${i}" value="${escapeHtml(lnk.label || "")}" />
              </div>
              <div style="display:flex;gap:6px;align-items:flex-end;">
                <div class="form-field" style="flex:1;">
                  <label class="form-label">نوع فیلتر</label>
                  <select class="form-select" data-fl-type="${i}">
                    <option value="vehicle" ${!isCat ? "selected" : ""}>فیلتر خودرو</option>
                    <option value="category" ${isCat ? "selected" : ""}>فیلتر دسته‌بندی</option>
                  </select>
                </div>
                <div class="form-field" style="flex:1.2;">
                  <label class="form-label">مقصد فیلتر</label>
                  <select class="form-select" data-fl-target="${i}">${targetOpts}</select>
                </div>
                <button type="button" class="btn-danger" data-del-fl="${i}" style="height:44px;">حذف</button>
              </div>
            </div>
          </div>
        `;
      })
      .join("");
  }

  function renderTextsTab() {
    const lbls = state.data.config.labels || {};
    LABEL_INPUT_MAP.forEach(([inputId, key]) => {
      const el = document.getElementById(inputId);
      if (el) el.value = lbls[key] || "";
    });
    renderFinderGroupsManager();
    renderFooterLinksManager();
  }

  function renderPaymentTab() {
    const pay = state.data.config.payment;
    const on = pay.onlineGateway;
    const c2c = pay.cardToCard;

    const setVal = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.value = v;
    };
    const setChk = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.checked = Boolean(v);
    };

    setChk("pay-online-enabled", on.enabled !== false);
    setVal("pay-online-provider", on.provider || "payping");
    setVal("pay-online-id", on.merchantIdOrUsername || "");
    setVal("pay-online-url", on.gatewayUrl || "");
    setVal("pay-online-btn-text", on.buttonText || "پرداخت آنلاین با کارت‌های عضو شتاب");
    renderMiniThumb("pay-online-custom-thumb", "pay-online-custom-clear", on.buttonCustomImg);

    setChk("pay-c2c-enabled", c2c.enabled !== false);
    setVal("pay-c2c-number", c2c.cardNumber || "");
    setVal("pay-c2c-holder", c2c.cardHolder || "");
    setVal("pay-c2c-bank", c2c.bankName || "");
    setVal("pay-c2c-sheba", c2c.shebaNumber || "");
    setVal("pay-c2c-btn-text", c2c.buttonText || "پرداخت کارت‌به‌کارت بانکی");
    renderMiniThumb("pay-c2c-custom-thumb", "pay-c2c-custom-clear", c2c.buttonCustomImg);

    setChk("pay-sms-enabled", pay.smsOrder?.enabled !== false);
    setVal("pay-sms-btn-text", pay.smsOrder?.buttonText || "ارسال سفارش با پیامک");
    renderMiniThumb("pay-sms-custom-thumb", "pay-sms-custom-clear", pay.smsOrder?.buttonCustomImg);

    setChk("pay-tg-enabled", pay.telegramOrder?.enabled !== false);
    setVal("pay-tg-btn-text", pay.telegramOrder?.buttonText || "ثبت و ارسال سفارش در تلگرام");
    renderMiniThumb("pay-tg-custom-thumb", "pay-tg-custom-clear", pay.telegramOrder?.buttonCustomImg);

    setChk("pay-phone-enabled", pay.phoneOrder?.enabled !== false);
    setVal("pay-phone-btn-text", pay.phoneOrder?.buttonText || "تماس مستقیم برای سفارش");
    renderMiniThumb("pay-phone-custom-thumb", "pay-phone-custom-clear", pay.phoneOrder?.buttonCustomImg);

    setVal("pay-shipping-fee", pay.shippingFee ? toPersianDigits(pay.shippingFee) : "۰");
    setVal("pay-shipping-note", pay.shippingNote || "");
  }

  async function uploadMiniIconHelper(file, prefix) {
    const { dataUrl, base64Content } = await processImageOnCanvas(file, {
      width: 128,
      height: 128,
      mode: "contain",
      mime: "image/png",
      quality: 0.92
    });
    const fn = `${prefix}-${Date.now()}.png`;
    const rel = `./assets/images/${fn}`;
    state.pendingUploads.set(rel, {
      repoPath: `assets/images/${fn}`,
      base64Content,
      previewDataUrl: dataUrl
    });
    return rel;
  }

  function bindExtendedThemeAndPaymentEvents() {
    // ۰. رویدادهای پنجره پیش‌نمایش زنده سایت داخل پنل
    window.addEventListener("message", (e) => {
      if (e.origin !== window.location.origin) return;
      if (e.data && e.data.type === "MR_YADAK_PREVIEW_READY") {
        state.previewLoaded = true;
        syncLivePreviewNow();
      }
    });

    document.getElementById("toggle-split-preview-btn")?.addEventListener("click", () => {
      setLivePreviewMode(state.previewMode === "split" ? "closed" : "split");
    });

    document.getElementById("open-fullscreen-preview-btn")?.addEventListener("click", () => {
      setLivePreviewMode("fullscreen");
    });

    document.getElementById("bottom-open-preview-btn")?.addEventListener("click", () => {
      setLivePreviewMode(state.previewMode === "closed" ? (window.innerWidth >= 1120 ? "split" : "fullscreen") : "fullscreen");
    });

    document.getElementById("switch-preview-mode-btn")?.addEventListener("click", () => {
      setLivePreviewMode(state.previewMode === "fullscreen" ? "split" : "fullscreen");
    });

    document.getElementById("close-live-preview-btn")?.addEventListener("click", () => {
      setLivePreviewMode("closed");
    });

    document.getElementById("preview-dev-mobile")?.addEventListener("click", () => setLivePreviewDevice("mobile"));
    document.getElementById("preview-dev-desktop")?.addEventListener("click", () => setLivePreviewDevice("desktop"));

    document.getElementById("live-preview-jumps")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-preview-act]");
      if (!btn) return;
      sendPreviewAction(btn.getAttribute("data-preview-act"));
    });

    // ۱. قالب‌های رنگی آماده
    document.getElementById("theme-presets-grid")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-preset]");
      if (!btn) return;
      const key = btn.getAttribute("data-preset");
      const preset = THEME_PRESETS[key];
      if (!preset) return;
      Object.assign(state.data.config.theme, preset, { preset: key });
      markDirty(true);
      renderAppearanceTab();
    });

    document.getElementById("reset-theme-defaults-btn")?.addEventListener("click", () => {
      Object.assign(state.data.config.theme, THEME_PRESETS["industrial-amber"], {
        preset: "industrial-amber",
        secondaryBtnBg: "#F1F5F9",
        secondaryBtnText: "#1E293B",
        onlinePayBtnColor: "#16A34A",
        telegramBtnColor: "#0284C7",
        buttonShape: "rounded",
        buttonSize: "md",
        buttonStyle: "shadow",
        cardRadius: "md",
        fontSizeScale: "md",
        mobileGridCols: 1,
        desktopGridCols: 4,
        productImageFit: "contain",
        floatingPosition: "left",
        animationLevel: "rich"
      });
      markDirty(true);
      renderAppearanceTab();
      showToast("ظاهر پیش‌فرض بازگردانی شد.");
    });

    // ۲. همگام‌سازی کنترل‌های ظاهر، انیمیشن و تمام دکمه‌ها
    const syncAppearance = () => {
      const th = state.data.config.theme;
      const bt = state.data.config.buttons;
      const val = (id) => document.getElementById(id)?.value || "";
      const chk = (id) => Boolean(document.getElementById(id)?.checked);

      th.primaryColor = val("th-primary-color") || "#EA580C";
      th.primaryHoverColor = th.primaryColor;
      th.accentColor = val("th-accent-color") || "#F59E0B";
      th.headerBgColor = val("th-header-color") || "#0F172A";
      th.pageBgColor = val("th-page-bg") || "#F8FAFC";
      th.cardBgColor = val("th-card-bg") || "#FFFFFF";
      th.secondaryBtnBg = val("th-sec-btn-bg") || "#F1F5F9";
      th.secondaryBtnText = val("th-sec-btn-text") || "#1E293B";
      th.onlinePayBtnColor = val("th-online-btn-color") || "#16A34A";
      th.telegramBtnColor = val("th-tg-btn-color") || "#0284C7";

      th.buttonShape = val("th-btn-shape") || "rounded";
      th.buttonSize = val("th-btn-size") || "md";
      th.buttonStyle = val("th-btn-style") || "shadow";
      th.animationLevel = val("th-anim-level") || "rich";
      th.floatingPosition = val("th-floating-pos") || "left";

      bt.addToCartText = val("btn-cfg-add-text") || "افزودن به سبد";
      bt.addToCartAddedText = val("btn-cfg-added-text") || "اضافه شد ✓";
      bt.addToCartIcon = val("btn-cfg-add-icon") || "plus";
      bt.detailsBtnText = val("btn-cfg-details-text") || "جزئیات فنی";
      bt.outOfStockBtnText = val("btn-cfg-out-text") || "تماس برای موجودی";
      bt.categoryCardCtaText = val("btn-cfg-cat-cta-text") || "مشاهده محصولات";

      bt.headerCallText = val("btn-cfg-call-text") || "تماس";
      bt.headerCartText = val("btn-cfg-cart-text") || "سبد خرید";
      bt.finderBtnText = val("btn-cfg-finder-text") || "مشاهده قطعات";
      bt.finderBtnIcon = val("btn-cfg-finder-icon") || "search";
      bt.topbarTelegramText = val("btn-cfg-topbar-tg") || "سفارش تلگرامی";
      bt.topbarInstagramText = val("btn-cfg-topbar-ig") || "اینستاگرام";

      bt.modalAddBtnText = val("btn-cfg-modal-add") || "افزودن به سبد خرید";
      bt.modalOutBtnText = val("btn-cfg-modal-out") || "ناموجود — استعلام تلفنی";
      bt.modalCallBtnText = val("btn-cfg-modal-call") || "مشاوره تلفنی درباره این قطعه:";
      bt.resetFiltersBtnText = val("btn-cfg-reset-filters") || "حذف همه فیلترها";
      bt.emptyResetBtnText = val("btn-cfg-empty-reset") || "نمایش همه محصولات فروشگاه";
      bt.emptyCallBtnText = val("btn-cfg-empty-call") || "استعلام تلفنی:";

      bt.clearCartBtnText = val("btn-cfg-clear-cart") || "خالی کردن سبد";
      bt.cartBrowseBtnText = val("btn-cfg-cart-browse") || "مشاهده کاتالوگ قطعات";
      bt.copyOrderBtnText = val("btn-cfg-copy-order") || "کپی متن سفارش";
      bt.shaparakProceedBtnText = val("btn-cfg-shaparak-go") || "ورود به درگاه امن بانکی و پرداخت";
      bt.copyCardBtnText = val("btn-cfg-copy-card") || "کپی شماره کارت";
      bt.receiptSmsBtnText = val("btn-cfg-receipt-sms") || "ارسال رسید با پیامک";
      bt.receiptTgBtnText = val("btn-cfg-receipt-tg") || "ارسال رسید در تلگرام";
      bt.floatingBtnText = val("btn-cfg-float-text") || "ارتباط سریع";
      bt.floatingTelegramText = val("btn-cfg-float-tg") || "پیام و سفارش در تلگرام";
      bt.floatingPhoneText = val("btn-cfg-float-phone") || "مشاوره تلفنی:";
      bt.footerAdminLinkText = val("btn-cfg-footer-admin") || "پنل مدیریت";

      th.mobileGridCols = Number(val("th-mobile-cols")) === 2 ? 2 : 1;
      th.desktopGridCols = Number(val("th-desktop-cols")) === 3 ? 3 : 4;
      th.cardRadius = val("th-card-radius") || "md";
      th.fontSizeScale = val("th-font-scale") || "md";
      th.productImageFit = val("th-img-fit") || "contain";

      th.sections.showScrollProgress = chk("sec-show-progress");
      th.sections.showTopBar = chk("sec-show-topbar");
      th.sections.showPartFinder = chk("sec-show-finder");
      th.sections.showVehiclesStrip = chk("sec-show-vehicles");
      th.sections.showCategoriesGrid = chk("sec-show-categories");
      th.sections.showTrustSection = chk("sec-show-trust");
      th.sections.showTipsSection = chk("sec-show-tips");
      th.sections.showFloatingContact = chk("sec-show-floating");
      th.sections.showFooterAdminLink = chk("sec-show-admin-link");

      markDirty(true);
      updateLiveThemePreview();
    };

    [
      "th-primary-color",
      "th-accent-color",
      "th-header-color",
      "th-page-bg",
      "th-card-bg",
      "th-sec-btn-bg",
      "th-sec-btn-text",
      "th-online-btn-color",
      "th-tg-btn-color",
      "th-btn-shape",
      "th-btn-size",
      "th-btn-style",
      "th-anim-level",
      "th-floating-pos",
      "btn-cfg-add-text",
      "btn-cfg-added-text",
      "btn-cfg-add-icon",
      "btn-cfg-details-text",
      "btn-cfg-out-text",
      "btn-cfg-cat-cta-text",
      "btn-cfg-call-text",
      "btn-cfg-cart-text",
      "btn-cfg-finder-text",
      "btn-cfg-finder-icon",
      "btn-cfg-topbar-tg",
      "btn-cfg-topbar-ig",
      "btn-cfg-modal-add",
      "btn-cfg-modal-out",
      "btn-cfg-modal-call",
      "btn-cfg-reset-filters",
      "btn-cfg-empty-reset",
      "btn-cfg-empty-call",
      "btn-cfg-clear-cart",
      "btn-cfg-cart-browse",
      "btn-cfg-copy-order",
      "btn-cfg-shaparak-go",
      "btn-cfg-copy-card",
      "btn-cfg-receipt-sms",
      "btn-cfg-receipt-tg",
      "btn-cfg-float-text",
      "btn-cfg-float-tg",
      "btn-cfg-float-phone",
      "btn-cfg-footer-admin",
      "th-mobile-cols",
      "th-desktop-cols",
      "th-card-radius",
      "th-font-scale",
      "th-img-fit",
      "sec-show-progress",
      "sec-show-topbar",
      "sec-show-finder",
      "sec-show-vehicles",
      "sec-show-categories",
      "sec-show-trust",
      "sec-show-tips",
      "sec-show-floating",
      "sec-show-admin-link"
    ].forEach((id) => {
      const el = document.getElementById(id);
      el?.addEventListener("input", syncAppearance);
      el?.addEventListener("change", syncAppearance);
    });

    // ۲-ب. همگام‌سازی تب تمام تیترها، برچسب‌ها، دسته‌های جستجوگر و دکمه‌های فوتر
    LABEL_INPUT_MAP.forEach(([inputId, key]) => {
      const el = document.getElementById(inputId);
      el?.addEventListener("input", () => {
        state.data.config.labels[key] = el.value;
        markDirty(true);
        updateLiveThemePreview();
      });
    });

    document.getElementById("admin-finder-groups-list")?.addEventListener("input", (e) => {
      const inp = e.target.closest("[data-finder-grp-label]");
      if (!inp) return;
      const idx = Number(inp.getAttribute("data-finder-grp-label"));
      if (state.data.finderGroups?.[idx]) {
        state.data.finderGroups[idx].label = inp.value;
        markDirty(true);
      }
    });

    const footerLinksWrap = document.getElementById("admin-footer-links-list");
    footerLinksWrap?.addEventListener("input", (e) => {
      const inp = e.target.closest("[data-fl-label]");
      if (!inp) return;
      const idx = Number(inp.getAttribute("data-fl-label"));
      if (state.data.config.footerLinks?.[idx]) {
        state.data.config.footerLinks[idx].label = inp.value;
        markDirty(true);
      }
    });

    footerLinksWrap?.addEventListener("change", (e) => {
      const tSel = e.target.closest("[data-fl-type]");
      if (tSel) {
        const idx = Number(tSel.getAttribute("data-fl-type"));
        const newType = tSel.value === "category" ? "category" : "vehicle";
        const linkObj = state.data.config.footerLinks[idx];
        linkObj.filterType = newType;
        linkObj.targetId =
          newType === "category"
            ? state.data.categories?.[0]?.id || "all"
            : state.data.vehicles?.[0]?.id || "all";
        markDirty(true);
        renderFooterLinksManager();
        return;
      }
      const dstSel = e.target.closest("[data-fl-target]");
      if (dstSel) {
        const idx = Number(dstSel.getAttribute("data-fl-target"));
        state.data.config.footerLinks[idx].targetId = dstSel.value;
        markDirty(true);
      }
    });

    footerLinksWrap?.addEventListener("click", (e) => {
      const del = e.target.closest("[data-del-fl]");
      if (!del) return;
      const idx = Number(del.getAttribute("data-del-fl"));
      state.data.config.footerLinks.splice(idx, 1);
      markDirty(true);
      renderFooterLinksManager();
    });

    document.getElementById("add-footer-link-btn")?.addEventListener("click", () => {
      state.data.config.footerLinks.push({
        label: "دسترسی سریع جدید",
        filterType: "vehicle",
        targetId: state.data.vehicles?.[0]?.id || "pride"
      });
      markDirty(true);
      renderFooterLinksManager();
      showToast("دکمه جدید به فوتر اضافه شد.");
    });

    // آپلود عکس/لوگوی اختصاصی روی تمام دکمه‌های سایت
    const bindBtnImgUpload = (fileId, clearId, thumbId, getSetFn) => {
      document.getElementById(fileId)?.addEventListener("change", async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const rel = await uploadMiniIconHelper(file, "btn-icon");
          getSetFn(rel);
          renderMiniThumb(thumbId, clearId, rel);
          markDirty(true);
          updateLiveThemePreview();
          showToast("عکس سفارشی دکمه اعمال شد.");
        } catch (err) {
          showToast(err.message || "خطا در پردازش آیکون");
        }
      });
      document.getElementById(clearId)?.addEventListener("click", () => {
        getSetFn("");
        renderMiniThumb(thumbId, clearId, "");
        markDirty(true);
        updateLiveThemePreview();
      });
    };

    bindBtnImgUpload("btn-add-custom-file", "btn-add-custom-clear", "btn-add-custom-thumb", (v) => {
      state.data.config.buttons.addToCartCustomImg = v;
    });
    bindBtnImgUpload("btn-details-custom-file", "btn-details-custom-clear", "btn-details-custom-thumb", (v) => {
      state.data.config.buttons.detailsBtnCustomImg = v;
    });
    bindBtnImgUpload("btn-call-custom-file", "btn-call-custom-clear", "btn-call-custom-thumb", (v) => {
      state.data.config.buttons.headerCallCustomImg = v;
    });
    bindBtnImgUpload("btn-cart-custom-file", "btn-cart-custom-clear", "btn-cart-custom-thumb", (v) => {
      state.data.config.buttons.headerCartCustomImg = v;
    });
    bindBtnImgUpload("btn-finder-custom-file", "btn-finder-custom-clear", "btn-finder-custom-thumb", (v) => {
      state.data.config.buttons.finderBtnCustomImg = v;
    });
    bindBtnImgUpload("btn-modal-add-custom-file", "btn-modal-add-custom-clear", "btn-modal-add-custom-thumb", (v) => {
      state.data.config.buttons.modalAddBtnCustomImg = v;
    });
    bindBtnImgUpload("btn-copy-custom-file", "btn-copy-custom-clear", "btn-copy-custom-thumb", (v) => {
      state.data.config.buttons.copyOrderCustomImg = v;
    });
    bindBtnImgUpload("btn-float-custom-file", "btn-float-custom-clear", "btn-float-custom-thumb", (v) => {
      state.data.config.buttons.floatingBtnCustomImg = v;
    });

    bindBtnImgUpload("pay-online-custom-file", "pay-online-custom-clear", "pay-online-custom-thumb", (v) => {
      state.data.config.payment.onlineGateway.buttonCustomImg = v;
    });
    bindBtnImgUpload("pay-c2c-custom-file", "pay-c2c-custom-clear", "pay-c2c-custom-thumb", (v) => {
      state.data.config.payment.cardToCard.buttonCustomImg = v;
    });
    bindBtnImgUpload("pay-sms-custom-file", "pay-sms-custom-clear", "pay-sms-custom-thumb", (v) => {
      state.data.config.payment.smsOrder.buttonCustomImg = v;
    });
    bindBtnImgUpload("pay-tg-custom-file", "pay-tg-custom-clear", "pay-tg-custom-thumb", (v) => {
      state.data.config.payment.telegramOrder.buttonCustomImg = v;
    });
    bindBtnImgUpload("pay-phone-custom-file", "pay-phone-custom-clear", "pay-phone-custom-thumb", (v) => {
      state.data.config.payment.phoneOrder.buttonCustomImg = v;
    });

    // آپلود لوگو برای هر خودرو و هر دسته‌بندی
    els.vehiclesList?.addEventListener("change", async (e) => {
      const inp = e.target.closest("[data-veh-img]");
      if (!inp) return;
      const idx = Number(inp.getAttribute("data-veh-img"));
      const file = inp.files?.[0];
      if (!file) return;
      try {
        const rel = await uploadMiniIconHelper(file, "veh-logo");
        state.data.vehicles[idx].customImage = rel;
        markDirty(true);
        renderVehiclesManager();
        showToast("لوگوی خودرو اضافه شد.");
      } catch (err) {
        showToast(err.message);
      }
    });

    els.vehiclesList?.addEventListener("click", (e) => {
      const delImg = e.target.closest("[data-del-veh-img]");
      if (!delImg) return;
      const idx = Number(delImg.getAttribute("data-del-veh-img"));
      state.data.vehicles[idx].customImage = "";
      markDirty(true);
      renderVehiclesManager();
    });

    els.categoriesList?.addEventListener("change", async (e) => {
      const inp = e.target.closest("[data-cat-img]");
      if (!inp) return;
      const idx = Number(inp.getAttribute("data-cat-img"));
      const file = inp.files?.[0];
      if (!file) return;
      try {
        const rel = await uploadMiniIconHelper(file, "cat-icon");
        state.data.categories[idx].customImage = rel;
        markDirty(true);
        renderCategoriesManager();
        showToast("تصویر دسته‌بندی اضافه شد.");
      } catch (err) {
        showToast(err.message);
      }
    });

    els.categoriesList?.addEventListener("click", (e) => {
      const delImg = e.target.closest("[data-del-cat-img]");
      if (!delImg) return;
      const idx = Number(delImg.getAttribute("data-del-cat-img"));
      state.data.categories[idx].customImage = "";
      markDirty(true);
      renderCategoriesManager();
    });

    // ۳. همگام‌سازی تب درگاه پرداخت و روش‌های خرید
    const syncPayment = () => {
      const pay = state.data.config.payment;
      const val = (id) => document.getElementById(id)?.value.trim() || "";
      const chk = (id) => Boolean(document.getElementById(id)?.checked);

      pay.onlineGateway.enabled = chk("pay-online-enabled");
      pay.onlineGateway.provider = val("pay-online-provider") || "payping";
      pay.onlineGateway.merchantIdOrUsername = val("pay-online-id");
      pay.onlineGateway.gatewayUrl = val("pay-online-url");
      pay.onlineGateway.buttonText = val("pay-online-btn-text") || "پرداخت آنلاین با کارت‌های عضو شتاب";

      pay.cardToCard.enabled = chk("pay-c2c-enabled");
      pay.cardToCard.cardNumber = toEnglishDigits(val("pay-c2c-number")).replace(/[^\d]/g, "");
      pay.cardToCard.cardHolder = val("pay-c2c-holder");
      pay.cardToCard.bankName = val("pay-c2c-bank");
      pay.cardToCard.shebaNumber = val("pay-c2c-sheba");
      pay.cardToCard.buttonText = val("pay-c2c-btn-text") || "پرداخت کارت‌به‌کارت بانکی";

      pay.smsOrder.enabled = chk("pay-sms-enabled");
      pay.smsOrder.buttonText = val("pay-sms-btn-text") || "ارسال سفارش با پیامک";

      pay.telegramOrder.enabled = chk("pay-tg-enabled");
      pay.telegramOrder.buttonText = val("pay-tg-btn-text") || "ثبت و ارسال سفارش در تلگرام";

      pay.phoneOrder.enabled = chk("pay-phone-enabled");
      pay.phoneOrder.buttonText = val("pay-phone-btn-text") || "تماس مستقیم برای سفارش";

      pay.shippingFee = parsePriceInput(val("pay-shipping-fee"));
      pay.shippingNote = val("pay-shipping-note");

      markDirty(true);
    };

    [
      "pay-online-enabled",
      "pay-online-provider",
      "pay-online-id",
      "pay-online-url",
      "pay-online-btn-text",
      "pay-c2c-enabled",
      "pay-c2c-number",
      "pay-c2c-holder",
      "pay-c2c-bank",
      "pay-c2c-sheba",
      "pay-c2c-btn-text",
      "pay-sms-enabled",
      "pay-sms-btn-text",
      "pay-tg-enabled",
      "pay-tg-btn-text",
      "pay-phone-enabled",
      "pay-phone-btn-text",
      "pay-shipping-fee",
      "pay-shipping-note"
    ].forEach((id) => {
      const el = document.getElementById(id);
      el?.addEventListener("input", syncPayment);
      el?.addEventListener("change", syncPayment);
    });
  }

  function init() {
    bindEvents();
    try {
      const savedRepo = localStorage.getItem(REPO_STORAGE_KEY);
      if (savedRepo && els.repoInput) els.repoInput.value = savedRepo;
      const savedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (savedToken && els.tokenInput) {
        els.tokenInput.value = savedToken;
        loginWithGitHub(savedToken, savedRepo || DEFAULT_REPO, true);
      }
    } catch (_e) {}
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
