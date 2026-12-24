/**
 * منطق تعاملی فروشگاه آنلاین و کاتالوگ «لوازم یدکی محمدرضا»
 * شامل: فرمت اعداد فارسی، جستجوی زنده، فیلتر خودرو و دسته‌بندی،
 * مودال جزئیات فنی، سبد خرید با ذخیره‌سازی محلی و سفارش‌ساز تلگرام
 */

(function () {
  "use strict";

  const CART_STORAGE_KEY = "mohammadreza_yadak_cart_v1";
  const CUSTOMER_STORAGE_KEY = "mohammadreza_yadak_customer_v1";

  const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

  // تبدیل هر رشته حاوی ارقام انگلیسی یا عربی به ارقام فارسی
  function toPersianDigits(input) {
    if (input === null || input === undefined) return "";
    return String(input)
      .replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)])
      .replace(/[٠-٩]/g, (d) => PERSIAN_DIGITS[d.charCodeAt(0) - 0x0660]);
  }

  // فرمت عدد با جداکننده هزارگان فارسی (٬) — مثال: ۴۸۰٬۰۰۰
  function formatPersianPrice(amount) {
    const num = Math.max(0, Math.round(Number(amount) || 0));
    const withSep = String(num).replace(/\B(?=(\d{3})+(?!\d))/g, "٬");
    return toPersianDigits(withSep);
  }

  // یکسان‌سازی حروف و اعداد فارسی/عربی/انگلیسی برای جستجوی دقیق و سریع
  function normalizeText(text) {
    if (!text) return "";
    return String(text)
      .toLowerCase()
      .replace(/ي/g, "ی")
      .replace(/ك/g, "ک")
      .replace(/ة/g, "ه")
      .replace(/\u200c/g, " ")
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/\s+/g, " ")
      .trim();
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // آیکون‌های برداری دسته‌بندی‌ها
  const CATEGORY_ICONS = {
    engine: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 6h10M12 3v3M4 10h2v6H4zM6 9h11l2 2v6H8l-2-2V9zM19 12h2v4h-2z"/></svg>`,
    oil: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>`,
    adhesive: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2h4v4h-4zM8 6h8l1 14H7L8 6zM10 11h4M10 15h4"/></svg>`,
    filter: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14M11 5v14M15 5v14M19 5v14"/></svg>`,
    brake: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5"/><path d="M12 5.5v.01M18.5 12v.01M12 18.5v.01M5.5 12v.01"/></svg>`,
    sensor: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 3 14h8l-1 8 10-12h-8l1-8z"/></svg>`
  };

  // کامپوننت جایگزین امن در صورت خطای بارگذاری هر تصویر
  window.handleImageFallback = function (imgEl, title, subLabel) {
    if (!imgEl || imgEl.dataset.fallbackApplied === "true") return;
    imgEl.dataset.fallbackApplied = "true";
    const wrapper = imgEl.parentElement;
    if (!wrapper) return;

    const fallback = document.createElement("div");
    fallback.className = "img-fallback-box";
    fallback.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
        <circle cx="12" cy="12" r="3.2"/>
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.08a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>
      </svg>
      <div class="img-fallback-box__title">${escapeHtml(title || "قطعه یدکی خودرو")}</div>
      <div class="img-fallback-box__sub">${escapeHtml(subLabel || "لوازم یدکی محمدرضا")}</div>
    `;
    imgEl.replaceWith(fallback);
  };

  let products = Array.isArray(window.STORE_PRODUCTS) ? window.STORE_PRODUCTS : [];
  let categories = Array.isArray(window.STORE_CATEGORIES) ? window.STORE_CATEGORIES : [];
  let vehicles = Array.isArray(window.STORE_VEHICLES) ? window.STORE_VEHICLES : [];
  let finderGroups = Array.isArray(window.FINDER_CATEGORY_GROUPS) ? window.FINDER_CATEGORY_GROUPS : [];
  let tips = Array.isArray(window.AUTOMOTIVE_TIPS) ? window.AUTOMOTIVE_TIPS : [];
  let config = window.STORE_CONFIG || {};

  // وضعیت مرکزی برنامه
  const state = {
    vehicle: "all",
    category: "all",
    searchQuery: "",
    sortBy: "featured",
    cart: loadCartFromStorage(),
    customer: loadCustomerFromStorage(),
    activeModalProductId: null,
    modalQty: 1
  };

  // عناصر DOM
  const els = {
    headerCategorySelect: document.getElementById("header-category-select"),
    liveSearchInput: document.getElementById("live-search-input"),
    clearSearchBtn: document.getElementById("clear-search-btn"),
    openCartBtn: document.getElementById("open-cart-btn"),
    headerCartBadge: document.getElementById("header-cart-badge"),

    partFinderForm: document.getElementById("part-finder-form"),
    finderVehicleSelect: document.getElementById("finder-vehicle-select"),
    finderCategorySelect: document.getElementById("finder-category-select"),
    heroBannerImg: document.getElementById("hero-banner-img"),

    vehiclesQuickStrip: document.getElementById("vehicles-quick-strip"),
    featuredCategoriesGrid: document.getElementById("featured-categories-grid"),

    catalogSection: document.getElementById("catalog-section"),
    catalogResultsCount: document.getElementById("catalog-results-count"),
    catalogSortSelect: document.getElementById("catalog-sort-select"),
    activeFiltersBar: document.getElementById("active-filters-bar"),
    productsGrid: document.getElementById("products-catalog-grid"),
    emptyCatalogState: document.getElementById("empty-catalog-state"),
    emptyResetFiltersBtn: document.getElementById("empty-reset-filters-btn"),

    tipsGrid: document.getElementById("automotive-tips-grid"),
    footerQuickLinks: document.getElementById("footer-quick-links"),

    modalBackdrop: document.getElementById("product-modal-backdrop"),
    closeModalBtn: document.getElementById("close-product-modal-btn"),
    modalBody: document.getElementById("product-modal-body"),

    cartBackdrop: document.getElementById("cart-backdrop"),
    cartDrawer: document.getElementById("cart-drawer"),
    closeCartBtn: document.getElementById("close-cart-btn"),
    clearCartBtn: document.getElementById("clear-cart-btn"),
    cartEmptyState: document.getElementById("cart-empty-state"),
    cartBrowseBtn: document.getElementById("cart-browse-btn"),
    cartItemsContainer: document.getElementById("cart-items-container"),
    cartCustomerForm: document.getElementById("cart-customer-form"),
    cartFooter: document.getElementById("cart-footer"),
    cartTotalQty: document.getElementById("cart-total-qty"),
    cartTotalPrice: document.getElementById("cart-total-price"),
    customerNameInput: document.getElementById("customer-name-input"),
    customerPhoneInput: document.getElementById("customer-phone-input"),
    customerCarInput: document.getElementById("customer-car-input"),
    telegramCheckoutBtn: document.getElementById("telegram-checkout-btn"),
    copyOrderTextBtn: document.getElementById("copy-order-text-btn"),
    copyOrderBtnLabel: document.getElementById("copy-order-btn-label"),

    floatingWidget: document.getElementById("floating-contact-widget"),
    floatingToggle: document.getElementById("floating-contact-toggle"),
    toastContainer: document.getElementById("toast-container")
  };

  // ذخیره‌سازی امن در localStorage
  function loadCartFromStorage() {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((item) => item && typeof item.productId === "string" && Number(item.qty) > 0)
        .map((item) => ({
          productId: item.productId,
          qty: Math.min(99, Math.max(1, Math.floor(Number(item.qty))))
        }));
    } catch (_e) {
      return [];
    }
  }

  function saveCartToStorage() {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(state.cart));
    } catch (_e) {
      // نادیده گرفتن محدودیت مرورگر در حالت ناشناس
    }
  }

  function loadCustomerFromStorage() {
    try {
      const raw = localStorage.getItem(CUSTOMER_STORAGE_KEY);
      if (!raw) return { name: "", phone: "", car: "" };
      const parsed = JSON.parse(raw);
      return {
        name: String(parsed?.name || ""),
        phone: String(parsed?.phone || ""),
        car: String(parsed?.car || "")
      };
    } catch (_e) {
      return { name: "", phone: "", car: "" };
    }
  }

  function saveCustomerToStorage() {
    try {
      localStorage.setItem(CUSTOMER_STORAGE_KEY, JSON.stringify(state.customer));
    } catch (_e) {
      // نادیده گرفتن خطا
    }
  }

  function getCategoryById(catId) {
    return categories.find((c) => c.id === catId) || null;
  }

  function getVehicleById(vehId) {
    return vehicles.find((v) => v.id === vehId) || null;
  }

  function getProductById(prodId) {
    return products.find((p) => p.id === prodId) || null;
  }

  // بررسی انطباق یک محصول با دسته‌بندی انتخاب‌شده (پشتیبانی از ۶ دسته اصلی + ۵ گروه جستجوگر هیرو)
  function matchesCategory(product, selectedCat) {
    if (!selectedCat || selectedCat === "all") return true;
    if (product.category === selectedCat) return true;

    const finderGroup = finderGroups.find((g) => g.id === selectedCat);
    if (finderGroup) {
      if (Array.isArray(finderGroup.matchCategories) && finderGroup.matchCategories.includes(product.category)) {
        return true;
      }
      if (Array.isArray(finderGroup.extraProductIds) && finderGroup.extraProductIds.includes(product.id)) {
        return true;
      }
    }
    return false;
  }

  // بررسی انطباق با خودرو
  function matchesVehicle(product, selectedVehicle) {
    if (!selectedVehicle || selectedVehicle === "all") return true;
    return Array.isArray(product.vehicles) && product.vehicles.includes(selectedVehicle);
  }

  // بررسی انطباق با عبارت جستجو
  function matchesSearch(product, query) {
    const normQuery = normalizeText(query);
    if (!normQuery) return true;

    const catObj = getCategoryById(product.category);
    const vehicleNames = (product.vehicles || [])
      .map((vId) => getVehicleById(vId)?.finderLabel || "")
      .join(" ");

    const haystack = normalizeText(
      [
        product.title,
        product.shortDesc,
        product.fullDesc,
        product.brand,
        product.code,
        catObj ? catObj.title : "",
        vehicleNames,
        (product.compatibilityLabels || []).join(" ")
      ].join(" ")
    );

    const terms = normQuery.split(" ").filter(Boolean);
    return terms.every((term) => haystack.includes(term));
  }

  function getFilteredProducts() {
    const filtered = products.filter(
      (p) =>
        matchesVehicle(p, state.vehicle) &&
        matchesCategory(p, state.category) &&
        matchesSearch(p, state.searchQuery)
    );

    if (state.sortBy === "price-asc") {
      filtered.sort((a, b) => a.price - b.price);
    } else if (state.sortBy === "price-desc") {
      filtered.sort((a, b) => b.price - a.price);
    }
    return filtered;
  }

  function getActiveCategoryLabel(catId) {
    const cat = getCategoryById(catId);
    if (cat) return cat.title;
    const fg = finderGroups.find((g) => g.id === catId);
    return fg ? fg.label : "";
  }

  function scrollToCatalog() {
    if (!els.catalogSection) return;
    const headerHeight = document.getElementById("site-header")?.offsetHeight || 80;
    const topPos = els.catalogSection.getBoundingClientRect().top + window.scrollY - headerHeight - 12;
    window.scrollTo({ top: Math.max(0, topPos), behavior: "smooth" });
  }

  // نمایش اعلان سریع (Toast)
  function showToast(message, actionLabel, onAction) {
    if (!els.toastContainer) return;
    const toast = document.createElement("div");
    toast.className = "toast-msg";
    toast.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true">
        <path d="M20 6 9 17l-5-5"/>
      </svg>
      <span>${escapeHtml(message)}</span>
    `;

    if (actionLabel && typeof onAction === "function") {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.style.cssText =
        "margin-inline-start:8px;padding:4px 10px;border-radius:6px;background:var(--amber-600);color:#fff;font-size:12px;font-weight:800;";
      btn.textContent = actionLabel;
      btn.addEventListener("click", () => {
        onAction();
        toast.remove();
      });
      toast.appendChild(btn);
    }

    els.toastContainer.appendChild(toast);
    setTimeout(() => {
      if (toast.parentElement) {
        toast.style.opacity = "0";
        toast.style.transition = "opacity 220ms ease";
        setTimeout(() => toast.remove(), 220);
      }
    }, 3200);
  }

  // ۱. مقداردهی لیست دسته‌بندی هدر
  function initHeaderCategories() {
    if (!els.headerCategorySelect) return;
    const frag = document.createDocumentFragment();
    categories.forEach((cat) => {
      const opt = document.createElement("option");
      opt.value = cat.id;
      opt.textContent = cat.shortTitle || cat.title;
      frag.appendChild(opt);
    });
    els.headerCategorySelect.appendChild(frag);
  }

  // ۲. رندر نوار انتخاب سریع ۵ خودروی اصلی
  function renderVehiclesStrip() {
    if (!els.vehiclesQuickStrip) return;
    const mainVehicles = vehicles.filter((v) => !v.hideInQuickStrip);

    els.vehiclesQuickStrip.innerHTML = mainVehicles
      .map((veh) => {
        const count = products.filter((p) => Array.isArray(p.vehicles) && p.vehicles.includes(veh.id)).length;
        const isActive = state.vehicle === veh.id;
        return `
          <button
            type="button"
            class="vehicle-pill-card ${isActive ? "is-active" : ""}"
            data-vehicle-id="${escapeHtml(veh.id)}"
            id="quick-vehicle-${escapeHtml(veh.id)}"
            aria-pressed="${isActive ? "true" : "false"}"
          >
            <div class="vehicle-pill-card__top">
              <span class="vehicle-pill-card__icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1">
                  <path d="M14 16H9m10 0h3v-3.15a1 1 0 0 0-.84-.99L16 11l-2.7-3.6a1 1 0 0 0-.8-.4H5.24a2 2 0 0 0-1.8 1.1l-.8 1.63A6 6 0 0 0 2 12.42V16h2"/>
                  <circle cx="6.5" cy="16.5" r="2.3"/>
                  <circle cx="16.5" cy="16.5" r="2.3"/>
                </svg>
              </span>
              <span class="vehicle-pill-card__count">${toPersianDigits(count)} کالا</span>
            </div>
            <span class="vehicle-pill-card__name">${escapeHtml(veh.name)}</span>
            <span class="vehicle-pill-card__sub">${escapeHtml(veh.subtitle)}</span>
          </button>
        `;
      })
      .join("");
  }

  // ۳. رندر شبکه ۶ کارت دسته‌بندی منتخب
  function renderFeaturedCategories() {
    if (!els.featuredCategoriesGrid) return;
    els.featuredCategoriesGrid.innerHTML = categories
      .map((cat) => {
        const count = products.filter((p) => p.category === cat.id).length;
        const isActive = state.category === cat.id;
        const iconSvg = CATEGORY_ICONS[cat.icon] || CATEGORY_ICONS.engine;
        return `
          <button
            type="button"
            class="category-card ${isActive ? "is-active" : ""}"
            data-category-id="${escapeHtml(cat.id)}"
            id="featured-cat-${escapeHtml(cat.id)}"
            aria-pressed="${isActive ? "true" : "false"}"
          >
            <div class="category-card__header">
              <span class="category-card__icon" aria-hidden="true">${iconSvg}</span>
              <span class="category-card__badge">${toPersianDigits(count)} محصول</span>
            </div>
            <div>
              <h3 class="category-card__title">${escapeHtml(cat.title)}</h3>
              <p class="category-card__desc">${escapeHtml(cat.description)}</p>
            </div>
            <span class="category-card__cta">
              <span>مشاهده محصولات</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true">
                <path d="M19 12H5M12 19l-7-7 7-7"/>
              </svg>
            </span>
          </button>
        `;
      })
      .join("");
  }

  // ۴. همگام‌سازی کنترل‌های انتخابی و چیپ‌های فیلتر فعال
  function syncFilterControls() {
    if (els.finderVehicleSelect) {
      els.finderVehicleSelect.value = state.vehicle;
    }

    if (els.headerCategorySelect) {
      const existsInHeader = categories.some((c) => c.id === state.category);
      els.headerCategorySelect.value = existsInHeader ? state.category : "all";
    }

    if (els.finderCategorySelect) {
      const existsInFinder = finderGroups.some((g) => g.id === state.category);
      els.finderCategorySelect.value = existsInFinder ? state.category : "all";
    }

    if (els.liveSearchInput && els.liveSearchInput.value !== state.searchQuery) {
      els.liveSearchInput.value = state.searchQuery;
    }

    if (els.clearSearchBtn) {
      els.clearSearchBtn.hidden = !state.searchQuery.trim();
    }

    renderVehiclesStrip();
    renderFeaturedCategories();
    renderActiveFilterChips();
  }

  function renderActiveFilterChips() {
    if (!els.activeFiltersBar) return;
    const chips = [];

    if (state.vehicle !== "all") {
      const veh = getVehicleById(state.vehicle);
      chips.push(`
        <span class="filter-chip">
          <span>خودرو: ${escapeHtml(veh ? veh.finderLabel : state.vehicle)}</span>
          <button type="button" class="filter-chip__remove" data-clear-filter="vehicle" aria-label="حذف فیلتر خودرو">×</button>
        </span>
      `);
    }

    if (state.category !== "all") {
      const catLabel = getActiveCategoryLabel(state.category);
      chips.push(`
        <span class="filter-chip">
          <span>دسته: ${escapeHtml(catLabel)}</span>
          <button type="button" class="filter-chip__remove" data-clear-filter="category" aria-label="حذف فیلتر دسته‌بندی">×</button>
        </span>
      `);
    }

    if (state.searchQuery.trim() !== "") {
      chips.push(`
        <span class="filter-chip">
          <span>جستجو: «${escapeHtml(toPersianDigits(state.searchQuery.trim()))}»</span>
          <button type="button" class="filter-chip__remove" data-clear-filter="search" aria-label="حذف عبارت جستجو">×</button>
        </span>
      `);
    }

    if (chips.length === 0) {
      els.activeFiltersBar.hidden = true;
      els.activeFiltersBar.innerHTML = "";
      return;
    }

    els.activeFiltersBar.hidden = false;
    els.activeFiltersBar.innerHTML = `
      ${chips.join("")}
      <button type="button" class="btn-reset-filters" data-clear-filter="all">حذف همه فیلترها</button>
    `;
  }

  // ۵. ساخت اولیه و فیلتر پایدار کارت‌های کاتالوگ (بدون تخریب و بارگذاری مجدد تصاویر)
  const productCardNodes = new Map();

  function ensureProductCardsCreated() {
    if (!els.productsGrid || productCardNodes.size > 0) return;

    const frag = document.createDocumentFragment();
    products.forEach((item) => {
      const catObj = getCategoryById(item.category);
      const catTitle = catObj ? catObj.shortTitle : "قطعه یدکی";
      const compatTags = (item.compatibilityLabels || [])
        .slice(0, 3)
        .map((lbl) => `<span class="compat-tag">${escapeHtml(lbl)}</span>`)
        .join("");

      const card = document.createElement("article");
      card.className = "product-card";
      card.dataset.productId = item.id;
      card.id = `product-card-${item.id}`;
      card.innerHTML = `
        <div class="product-card__media" data-open-modal="${escapeHtml(item.id)}">
          <img
            src="${escapeHtml(item.image)}"
            alt="${escapeHtml(item.title)}"
            class="product-card__img"
            decoding="async"
            onerror="window.handleImageFallback(this, '${escapeHtml(item.title)}', '${escapeHtml(catTitle)}')"
          />
          <div class="product-card__badges">
            <span class="badge-stock ${item.inStock === false ? "badge-stock--out" : ""}">
              <span class="badge-stock__dot" aria-hidden="true"></span>
              <span>${escapeHtml(item.stockLabel || (item.inStock === false ? "ناموجود" : "موجود در انبار"))}</span>
            </span>
            ${
              item.featuredBadge
                ? `<span class="badge-featured">${escapeHtml(item.featuredBadge)}</span>`
                : ""
            }
          </div>
        </div>

        <div class="product-card__body">
          <div class="product-card__meta">
            <span class="product-card__brand">${escapeHtml(item.brand)}</span>
            <span class="product-card__code">کد: ${escapeHtml(item.code)}</span>
          </div>

          <h3 class="product-card__title" data-open-modal="${escapeHtml(item.id)}">
            ${escapeHtml(item.title)}
          </h3>

          <p class="product-card__desc">${escapeHtml(item.shortDesc)}</p>

          <div class="product-card__vehicles">${compatTags}</div>

          <div class="product-card__footer">
            <div class="product-card__price-row">
              <span class="product-card__price-label">قیمت مصرف‌کننده:</span>
              <div>
                <span class="product-card__price">${formatPersianPrice(item.price)}</span>
                <span class="product-card__currency">تومان</span>
              </div>
            </div>

            <div class="product-card__actions">
              <button
                type="button"
                class="btn-details"
                data-open-modal="${escapeHtml(item.id)}"
                id="btn-details-${escapeHtml(item.id)}"
              >
                جزئیات فنی
              </button>
              ${
                item.inStock === false
                  ? `<a href="tel:${escapeHtml(config.phoneRaw || "09143525501")}" class="btn-add-cart btn-out-of-stock">
                      <span>تماس برای موجودی</span>
                    </a>`
                  : `<button
                      type="button"
                      class="btn-add-cart"
                      data-add-cart="${escapeHtml(item.id)}"
                      id="btn-add-${escapeHtml(item.id)}"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" aria-hidden="true">
                        <path d="M12 5v14M5 12h14"/>
                      </svg>
                      <span>افزودن به سبد</span>
                    </button>`
              }
            </div>
          </div>
        </div>
      `;
      productCardNodes.set(item.id, card);
      frag.appendChild(card);
    });

    els.productsGrid.appendChild(frag);
  }

  function renderCatalog() {
    if (!els.productsGrid) return;
    ensureProductCardsCreated();

    const list = getFilteredProducts();
    const matchedIds = new Set(list.map((p) => p.id));

    if (els.catalogResultsCount) {
      els.catalogResultsCount.innerHTML = `نمایش <strong>${toPersianDigits(list.length)}</strong> قلم کالا از ${toPersianDigits(products.length)} محصول`;
    }

    if (els.emptyCatalogState) {
      els.emptyCatalogState.hidden = list.length > 0;
    }

    // نمایش و مرتب‌سازی کارت‌های منطبق
    list.forEach((item) => {
      const card = productCardNodes.get(item.id);
      if (card) {
        card.hidden = false;
        els.productsGrid.appendChild(card);
      }
    });

    // پنهان‌سازی کارت‌های غیرمنطبق بدون حذف تصویر بارگذاری‌شده
    productCardNodes.forEach((card, id) => {
      if (!matchedIds.has(id)) {
        card.hidden = true;
      }
    });
  }

  // ۶. رندر بخش نکات فنی و نگهداری خودرو
  function renderAutomotiveTips() {
    if (!els.tipsGrid) return;
    els.tipsGrid.innerHTML = tips
      .map((tip) => {
        const bullets = (tip.bulletPoints || [])
          .map((bp) => `<li>${escapeHtml(bp)}</li>`)
          .join("");
        return `
          <article class="tip-card">
            <div style="display:flex;flex-direction:column;gap:12px;">
              <div class="tip-card__meta">
                <span class="tip-card__tag">${escapeHtml(tip.tag)}</span>
                <span class="tip-card__time">${escapeHtml(tip.readTime)}</span>
              </div>
              <h3 class="tip-card__title">${escapeHtml(tip.title)}</h3>
              <p class="tip-card__summary">${escapeHtml(tip.summary)}</p>
              <ul class="tip-card__list">${bullets}</ul>
            </div>
            <button
              type="button"
              class="tip-card__cta"
              data-tip-category="${escapeHtml(tip.relatedCategory)}"
            >
              <span>${escapeHtml(tip.ctaLabel)}</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true">
                <path d="M19 12H5M12 19l-7-7 7-7"/>
              </svg>
            </button>
          </article>
        `;
      })
      .join("");
  }

  // ۷. مودال جزئیات فنی محصول
  function openProductModal(productId) {
    const product = getProductById(productId);
    if (!product || !els.modalBackdrop || !els.modalBody) return;

    state.activeModalProductId = product.id;
    state.modalQty = 1;

    const catObj = getCategoryById(product.category);
    const compatList = (product.compatibilityLabels || [])
      .map((lbl) => `<span class="compat-tag">${escapeHtml(lbl)}</span>`)
      .join("");

    const specsRows = (product.specs || [])
      .map(
        (row) => `
          <tr>
            <th>${escapeHtml(row.label)}</th>
            <td>${escapeHtml(row.value)}</td>
          </tr>
        `
      )
      .join("");

    const phoneRaw = config.phoneRaw || "09143525501";
    const phoneDisp = toPersianDigits(config.phoneDisplay || phoneRaw);

    els.modalBody.innerHTML = `
      <div class="product-modal__media">
        <img
          src="${escapeHtml(product.image)}"
          alt="${escapeHtml(product.title)}"
          onerror="window.handleImageFallback(this, '${escapeHtml(product.title)}', '${escapeHtml(catObj ? catObj.title : "")}')"
        />
      </div>

      <div class="product-modal__info">
        <div class="product-modal__badges">
          <span class="badge-stock ${product.inStock === false ? "badge-stock--out" : ""}">
            <span class="badge-stock__dot" aria-hidden="true"></span>
            <span>${escapeHtml(product.stockLabel || (product.inStock === false ? "ناموجود" : "موجود در انبار"))}</span>
          </span>
          <span class="product-card__brand">برند: ${escapeHtml(product.brand)}</span>
          ${
            catObj
              ? `<span class="product-card__brand">${escapeHtml(catObj.shortTitle)}</span>`
              : ""
          }
        </div>

        <h2 class="product-modal__title" id="modal-product-title">${escapeHtml(product.title)}</h2>
        <p class="product-modal__desc">${escapeHtml(product.fullDesc)}</p>

        <div>
          <h3 class="modal-sub-heading">خودروها و موارد سازگار:</h3>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">${compatList}</div>
        </div>

        <div>
          <h3 class="modal-sub-heading">جدول مشخصات فنی:</h3>
          <table class="specs-table">
            <tbody>${specsRows}</tbody>
          </table>
        </div>

        <div class="product-modal__buy-box">
          <div class="product-modal__price-line">
            <span style="font-size:13.5px;font-weight:700;color:var(--slate-600);">قیمت واحد قطعه:</span>
            <div>
              <span style="font-size:21px;font-weight:900;color:var(--slate-900);">${formatPersianPrice(product.price)}</span>
              <span style="font-size:13px;font-weight:700;color:var(--slate-600);">تومان</span>
            </div>
          </div>

          ${
            product.inStock === false
              ? `<a href="tel:${escapeHtml(phoneRaw)}" class="btn-modal-add btn-out-of-stock" style="text-align:center;">
                  <span>ناموجود — استعلام تلفنی (${escapeHtml(phoneDisp)})</span>
                </a>`
              : `<div class="product-modal__actions-row">
                  <div class="qty-stepper" aria-label="تعداد سفارش">
                    <button type="button" id="modal-qty-inc" aria-label="افزایش تعداد">+</button>
                    <span id="modal-qty-value">۱</span>
                    <button type="button" id="modal-qty-dec" aria-label="کاهش تعداد">−</button>
                  </div>

                  <button type="button" class="btn-modal-add" id="modal-add-to-cart-btn">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="width:19px;height:19px;" aria-hidden="true">
                      <circle cx="9" cy="21" r="1.5"/>
                      <circle cx="19" cy="21" r="1.5"/>
                      <path d="M2.5 3h2.8l2.4 11.4a2 2 0 0 0 2 1.6h9.5a2 2 0 0 0 1.95-1.55L22.5 7H6.2"/>
                    </svg>
                    <span>افزودن به سبد خرید</span>
                  </button>
                </div>`
          }

          <a href="tel:${escapeHtml(phoneRaw)}" class="btn-modal-call">
            <span>مشاوره تلفنی درباره این قطعه:</span>
            <span class="ltr-inline">${escapeHtml(phoneDisp)}</span>
          </a>
        </div>
      </div>
    `;

    const qtyDisplay = document.getElementById("modal-qty-value");
    document.getElementById("modal-qty-inc")?.addEventListener("click", () => {
      state.modalQty = Math.min(99, state.modalQty + 1);
      if (qtyDisplay) qtyDisplay.textContent = toPersianDigits(state.modalQty);
    });
    document.getElementById("modal-qty-dec")?.addEventListener("click", () => {
      state.modalQty = Math.max(1, state.modalQty - 1);
      if (qtyDisplay) qtyDisplay.textContent = toPersianDigits(state.modalQty);
    });
    document.getElementById("modal-add-to-cart-btn")?.addEventListener("click", () => {
      addToCart(product.id, state.modalQty);
      closeProductModal();
      openCartDrawer();
    });

    els.modalBackdrop.classList.add("is-open");
    els.modalBackdrop.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
  }

  function closeProductModal() {
    if (!els.modalBackdrop) return;
    els.modalBackdrop.classList.remove("is-open");
    els.modalBackdrop.setAttribute("aria-hidden", "true");
    state.activeModalProductId = null;
    if (!els.cartDrawer?.classList.contains("is-open")) {
      document.body.classList.remove("modal-open");
    }
  }

  // ۸. مدیریت سبد خرید و تولید متن سفارش تلگرام
  function openCartDrawer() {
    if (!els.cartDrawer || !els.cartBackdrop) return;
    els.cartBackdrop.classList.add("is-open");
    els.cartDrawer.classList.add("is-open");
    els.cartDrawer.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
  }

  function closeCartDrawer() {
    if (!els.cartDrawer || !els.cartBackdrop) return;
    els.cartBackdrop.classList.remove("is-open");
    els.cartDrawer.classList.remove("is-open");
    els.cartDrawer.setAttribute("aria-hidden", "true");
    if (!els.modalBackdrop?.classList.contains("is-open")) {
      document.body.classList.remove("modal-open");
    }
  }

  function addToCart(productId, quantity = 1) {
    const product = getProductById(productId);
    if (!product) return;

    const existing = state.cart.find((item) => item.productId === productId);
    if (existing) {
      existing.qty = Math.min(99, existing.qty + quantity);
    } else {
      state.cart.push({ productId, qty: Math.min(99, Math.max(1, quantity)) });
    }

    saveCartToStorage();
    renderCart();

    if (els.openCartBtn) {
      els.openCartBtn.classList.remove("bump");
      void els.openCartBtn.offsetWidth;
      els.openCartBtn.classList.add("bump");
      setTimeout(() => els.openCartBtn.classList.remove("bump"), 240);
    }

    // بازخورد بصری روی دکمه کارت
    const cardBtn = document.getElementById(`btn-add-${productId}`);
    if (cardBtn) {
      cardBtn.classList.add("is-added");
      const span = cardBtn.querySelector("span");
      const prevText = span ? span.textContent : "افزودن به سبد";
      if (span) span.textContent = "اضافه شد ✓";
      setTimeout(() => {
        cardBtn.classList.remove("is-added");
        if (span) span.textContent = prevText;
      }, 1300);
    }

    showToast(`«${product.title}» به سبد اضافه شد`, "مشاهده سبد", openCartDrawer);
  }

  function updateCartItemQty(productId, delta) {
    const idx = state.cart.findIndex((i) => i.productId === productId);
    if (idx === -1) return;
    const nextQty = state.cart[idx].qty + delta;
    if (nextQty <= 0) {
      state.cart.splice(idx, 1);
    } else {
      state.cart[idx].qty = Math.min(99, nextQty);
    }
    saveCartToStorage();
    renderCart();
  }

  function removeCartItem(productId) {
    state.cart = state.cart.filter((i) => i.productId !== productId);
    saveCartToStorage();
    renderCart();
  }

  function clearCart() {
    state.cart = [];
    saveCartToStorage();
    renderCart();
  }

  function getCartTotals() {
    let totalQty = 0;
    let totalPrice = 0;
    const detailedItems = [];

    state.cart.forEach((entry) => {
      const prod = getProductById(entry.productId);
      if (!prod) return;
      const lineTotal = prod.price * entry.qty;
      totalQty += entry.qty;
      totalPrice += lineTotal;
      detailedItems.push({
        product: prod,
        qty: entry.qty,
        lineTotal
      });
    });

    return { totalQty, totalPrice, detailedItems };
  }

  function buildPersianOrderMessage() {
    const { totalQty, totalPrice, detailedItems } = getCartTotals();
    const lines = [
      `سلام، سفارش جدید از وب‌سایت «${config.name || "لوازم یدکی محمدرضا"}»:`,
      ""
    ];

    const cName = state.customer.name.trim();
    const cPhone = state.customer.phone.trim();
    const cCar = state.customer.car.trim();

    if (cName || cPhone || cCar) {
      lines.push("مشخصات سفارش‌دهنده:");
      if (cName) lines.push(`• نام: ${cName}`);
      if (cPhone) lines.push(`• شماره تماس: ${toPersianDigits(cPhone)}`);
      if (cCar) lines.push(`• مدل خودرو: ${toPersianDigits(cCar)}`);
      lines.push("");
    }

    lines.push("اقلام انتخاب‌شده:");
    detailedItems.forEach((item, index) => {
      lines.push(
        `${toPersianDigits(index + 1)}. ${item.product.title} — ${toPersianDigits(item.qty)} عدد — ${formatPersianPrice(item.lineTotal)} تومان`
      );
    });

    lines.push("");
    lines.push(`تعداد کل اقلام: ${toPersianDigits(totalQty)} عدد`);
    lines.push(`جمع کل سفارش: ${formatPersianPrice(totalPrice)} تومان`);
    lines.push("لطفاً موجودی و هماهنگی ارسال را تایید فرمایید. با سپاس");

    return lines.join("\n");
  }

  async function copyTextToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_e) {
        // ادامه به روش جایگزین
      }
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch (_e) {
      return false;
    }
  }

  function updateTelegramOrderLink() {
    if (!els.telegramCheckoutBtn) return;
    const baseTelegram = config.telegramUrl || "https://t.me/+989147008247";
    const msg = buildPersianOrderMessage();
    els.telegramCheckoutBtn.href = `${baseTelegram}?text=${encodeURIComponent(msg)}`;
  }

  function renderCart() {
    const { totalQty, totalPrice, detailedItems } = getCartTotals();

    if (els.headerCartBadge) {
      els.headerCartBadge.textContent = toPersianDigits(totalQty);
    }

    const isEmpty = detailedItems.length === 0;

    if (els.cartEmptyState) els.cartEmptyState.hidden = !isEmpty;
    if (els.cartCustomerForm) els.cartCustomerForm.hidden = isEmpty;
    if (els.cartFooter) els.cartFooter.hidden = isEmpty;
    if (els.clearCartBtn) els.clearCartBtn.hidden = isEmpty;

    if (!els.cartItemsContainer) return;

    if (isEmpty) {
      els.cartItemsContainer.innerHTML = "";
      return;
    }

    els.cartItemsContainer.innerHTML = detailedItems
      .map(
        ({ product, qty, lineTotal }) => `
        <div class="cart-item" data-cart-item="${escapeHtml(product.id)}">
          <div class="cart-item__thumb">
            <img
              src="${escapeHtml(product.image)}"
              alt="${escapeHtml(product.title)}"
              onerror="window.handleImageFallback(this, '${escapeHtml(product.code)}', '')"
            />
          </div>
          <div class="cart-item__details">
            <div class="cart-item__top">
              <span class="cart-item__title">${escapeHtml(product.title)}</span>
              <button
                type="button"
                class="cart-item__remove"
                data-cart-remove="${escapeHtml(product.id)}"
                aria-label="حذف از سبد خرید"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14Z"/>
                </svg>
              </button>
            </div>

            <div class="cart-item__bottom">
              <div class="cart-item__qty">
                <button type="button" data-cart-inc="${escapeHtml(product.id)}" aria-label="افزایش تعداد">+</button>
                <span>${toPersianDigits(qty)}</span>
                <button type="button" data-cart-dec="${escapeHtml(product.id)}" aria-label="کاهش تعداد">−</button>
              </div>
              <span class="cart-item__price">${formatPersianPrice(lineTotal)} تومان</span>
            </div>
          </div>
        </div>
      `
      )
      .join("");

    if (els.cartTotalQty) els.cartTotalQty.textContent = toPersianDigits(totalQty);
    if (els.cartTotalPrice) els.cartTotalPrice.textContent = formatPersianPrice(totalPrice);

    updateTelegramOrderLink();
  }

  // ۹. ثبت رویدادها (Event Listeners)
  function bindEvents() {
    // جایگزین امن برای بنر هیرو در صورت نیاز
    if (els.heroBannerImg) {
      els.heroBannerImg.addEventListener("error", function () {
        window.handleImageFallback(this, "لوازم یدکی محمدرضا", "تامین قطعات اصلی خودرو در خلخال");
      });
    }

    // جستجوی زنده هدر
    els.liveSearchInput?.addEventListener("input", (e) => {
      state.searchQuery = e.target.value || "";
      if (els.clearSearchBtn) {
        els.clearSearchBtn.hidden = !state.searchQuery.trim();
      }
      renderActiveFilterChips();
      renderCatalog();
    });

    els.clearSearchBtn?.addEventListener("click", () => {
      state.searchQuery = "";
      syncFilterControls();
      renderCatalog();
      els.liveSearchInput?.focus();
    });

    // انتخاب دسته‌بندی از هدر
    els.headerCategorySelect?.addEventListener("change", (e) => {
      state.category = e.target.value || "all";
      syncFilterControls();
      renderCatalog();
      scrollToCatalog();
    });

    // فرم جستجوگر قطعه در بخش هیرو
    els.partFinderForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      state.vehicle = els.finderVehicleSelect?.value || "all";
      state.category = els.finderCategorySelect?.value || "all";
      syncFilterControls();
      renderCatalog();
      scrollToCatalog();
    });

    // نوار انتخاب سریع خودرو (۵ خودروی اصلی)
    els.vehiclesQuickStrip?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-vehicle-id]");
      if (!btn) return;
      const vId = btn.getAttribute("data-vehicle-id");
      state.vehicle = state.vehicle === vId ? "all" : vId;
      syncFilterControls();
      renderCatalog();
      scrollToCatalog();
    });

    // شبکه ۶ کارت دسته‌بندی
    els.featuredCategoriesGrid?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-category-id]");
      if (!btn) return;
      const cId = btn.getAttribute("data-category-id");
      state.category = state.category === cId ? "all" : cId;
      syncFilterControls();
      renderCatalog();
      scrollToCatalog();
    });

    // مرتب‌سازی کاتالوگ
    els.catalogSortSelect?.addEventListener("change", (e) => {
      state.sortBy = e.target.value || "featured";
      renderCatalog();
    });

    // حذف فیلترهای فعال
    els.activeFiltersBar?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-clear-filter]");
      if (!btn) return;
      const type = btn.getAttribute("data-clear-filter");
      if (type === "vehicle") state.vehicle = "all";
      else if (type === "category") state.category = "all";
      else if (type === "search") state.searchQuery = "";
      else if (type === "all") {
        state.vehicle = "all";
        state.category = "all";
        state.searchQuery = "";
      }
      syncFilterControls();
      renderCatalog();
    });

    els.emptyResetFiltersBtn?.addEventListener("click", () => {
      state.vehicle = "all";
      state.category = "all";
      state.searchQuery = "";
      syncFilterControls();
      renderCatalog();
    });

    // رویدادهای کارت محصولات (باز کردن مودال یا افزودن به سبد)
    els.productsGrid?.addEventListener("click", (e) => {
      const addBtn = e.target.closest("[data-add-cart]");
      if (addBtn) {
        addToCart(addBtn.getAttribute("data-add-cart"), 1);
        return;
      }
      const modalTrigger = e.target.closest("[data-open-modal]");
      if (modalTrigger) {
        openProductModal(modalTrigger.getAttribute("data-open-modal"));
      }
    });

    // دکمه‌های بخش نکات فنی خودرو
    els.tipsGrid?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-tip-category]");
      if (!btn) return;
      state.category = btn.getAttribute("data-tip-category") || "all";
      state.vehicle = "all";
      syncFilterControls();
      renderCatalog();
      scrollToCatalog();
    });

    // لینک‌های سریع فوتر
    els.footerQuickLinks?.addEventListener("click", (e) => {
      const vehBtn = e.target.closest("[data-filter-vehicle]");
      if (vehBtn) {
        state.vehicle = vehBtn.getAttribute("data-filter-vehicle") || "all";
        state.category = "all";
        syncFilterControls();
        renderCatalog();
        scrollToCatalog();
        return;
      }
      const catBtn = e.target.closest("[data-filter-category]");
      if (catBtn) {
        state.category = catBtn.getAttribute("data-filter-category") || "all";
        state.vehicle = "all";
        syncFilterControls();
        renderCatalog();
        scrollToCatalog();
      }
    });

    // بستن مودال جزئیات محصول
    els.closeModalBtn?.addEventListener("click", closeProductModal);
    els.modalBackdrop?.addEventListener("click", (e) => {
      if (e.target === els.modalBackdrop) closeProductModal();
    });

    // باز و بسته کردن سبد خرید
    els.openCartBtn?.addEventListener("click", openCartDrawer);
    els.closeCartBtn?.addEventListener("click", closeCartDrawer);
    els.cartBackdrop?.addEventListener("click", closeCartDrawer);
    els.clearCartBtn?.addEventListener("click", clearCart);
    els.cartBrowseBtn?.addEventListener("click", () => {
      closeCartDrawer();
      scrollToCatalog();
    });

    // مدیریت اقلام داخل سبد خرید
    els.cartItemsContainer?.addEventListener("click", (e) => {
      const inc = e.target.closest("[data-cart-inc]");
      if (inc) {
        updateCartItemQty(inc.getAttribute("data-cart-inc"), 1);
        return;
      }
      const dec = e.target.closest("[data-cart-dec]");
      if (dec) {
        updateCartItemQty(dec.getAttribute("data-cart-dec"), -1);
        return;
      }
      const rem = e.target.closest("[data-cart-remove]");
      if (rem) {
        removeCartItem(rem.getAttribute("data-cart-remove"));
      }
    });

    // ذخیره لحظه‌ای فرم مشخصات مشتری در سبد خرید
    if (els.customerNameInput) els.customerNameInput.value = state.customer.name;
    if (els.customerPhoneInput) els.customerPhoneInput.value = state.customer.phone;
    if (els.customerCarInput) els.customerCarInput.value = state.customer.car;

    const handleCustomerChange = () => {
      state.customer.name = els.customerNameInput?.value || "";
      state.customer.phone = els.customerPhoneInput?.value || "";
      state.customer.car = els.customerCarInput?.value || "";
      saveCustomerToStorage();
      updateTelegramOrderLink();
    };

    els.customerNameInput?.addEventListener("input", handleCustomerChange);
    els.customerPhoneInput?.addEventListener("input", handleCustomerChange);
    els.customerCarInput?.addEventListener("input", handleCustomerChange);

    // کپی خودکار متن سفارش هنگام کلیک روی دکمه سفارش تلگرام
    els.telegramCheckoutBtn?.addEventListener("click", async () => {
      const msg = buildPersianOrderMessage();
      updateTelegramOrderLink();
      await copyTextToClipboard(msg);
      showToast("متن سفارش کپی شد؛ در گفتگوی تلگرام ارسال فرمایید");
    });

    // دکمه جایگزین یک‌کلیکی «کپی متن سفارش»
    els.copyOrderTextBtn?.addEventListener("click", async () => {
      const msg = buildPersianOrderMessage();
      const copied = await copyTextToClipboard(msg);
      if (copied) {
        if (els.copyOrderBtnLabel) {
          els.copyOrderBtnLabel.textContent = "کپی شد ✓";
          setTimeout(() => {
            if (els.copyOrderBtnLabel) els.copyOrderBtnLabel.textContent = "کپی متن سفارش";
          }, 2000);
        }
        showToast("متن کامل فاکتور سفارش در حافظه کپی شد");
      }
    });

    // دکمه شناور ارتباط سریع
    els.floatingToggle?.addEventListener("click", (e) => {
      e.stopPropagation();
      const isOpen = els.floatingWidget?.classList.toggle("is-open");
      els.floatingToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
    });

    document.addEventListener("click", (e) => {
      if (els.floatingWidget?.classList.contains("is-open") && !els.floatingWidget.contains(e.target)) {
        els.floatingWidget.classList.remove("is-open");
        els.floatingToggle?.setAttribute("aria-expanded", "false");
      }
    });

    // کلید Escape برای بستن مودال‌ها
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (els.modalBackdrop?.classList.contains("is-open")) closeProductModal();
        else if (els.cartDrawer?.classList.contains("is-open")) closeCartDrawer();
        else if (els.floatingWidget?.classList.contains("is-open")) {
          els.floatingWidget.classList.remove("is-open");
          els.floatingToggle?.setAttribute("aria-expanded", "false");
        }
      }
    });
  }

  // همگام‌سازی کامل تمام بخش‌های سایت با تنظیمات ذخیره‌شده در پنل مدیریت
  function hydrateStoreConfig() {
    if (!config) return;

    const storeName = config.name || "لوازم یدکی محمدرضا";
    const phoneRaw = config.phoneRaw || "09143525501";
    const phoneDisp = toPersianDigits(config.phoneDisplay || phoneRaw);
    const tgUrl = config.telegramUrl || "https://t.me/+989147008247";
    const tgDisp = toPersianDigits(config.telegramPhoneDisplay || config.telegramPhoneRaw || "۰۹۱۴۷۰۰۸۲۴۷");
    const igUrl = config.instagramUrl || "https://instagram.com/mohammadreza.yadak";
    const igHandle = config.instagramHandle || "@mohammadreza.yadak";

    // نوار اطلاعیه ویژه
    const annBar = document.getElementById("announcement-bar");
    const annText = document.getElementById("announcement-bar-text");
    if (annBar && annText) {
      if (config.announcementEnabled && config.announcementText) {
        annText.textContent = toPersianDigits(config.announcementText);
        annBar.hidden = false;
      } else {
        annBar.hidden = true;
      }
    }

    // عنوان تب مرورگر
    if (config.name) {
      document.title = `${storeName} | ${config.tagline || "تامین تخصصی قطعات اصلی خودرو"}`;
    }

    // لوگوها، نام فروشگاه و شعار در هدر و فوتر
    document.querySelectorAll(".brand-logo__img").forEach((img) => {
      if (config.logoImage) img.src = config.logoImage;
      img.alt = `لوگوی ${storeName}`;
    });
    const headerTitle = document.querySelector("#brand-home-link .brand-logo__title");
    const headerSub = document.querySelector("#brand-home-link .brand-logo__subtitle");
    if (headerTitle) headerTitle.textContent = storeName;
    if (headerSub && config.tagline) headerSub.textContent = config.tagline;

    const footerTitle = document.querySelector(".brand-logo--footer .brand-logo__title");
    const footerSub = document.querySelector(".brand-logo--footer .brand-logo__subtitle");
    const footerAboutDesc = document.querySelector(".footer-about__desc");
    if (footerTitle) footerTitle.textContent = storeName;
    if (footerSub && config.footerSubtitle) footerSub.textContent = config.footerSubtitle;
    if (footerAboutDesc && config.footerAbout) footerAboutDesc.textContent = config.footerAbout;

    // نوار بالایی (آدرس و ساعات کاری)
    const topBarSpans = document.querySelectorAll(".top-bar__info .top-bar__item > span");
    if (topBarSpans[0] && config.address) topBarSpans[0].textContent = config.address;
    if (topBarSpans[1] && config.workingHours) topBarSpans[1].textContent = toPersianDigits(config.workingHours);

    // لینک‌های تماس، تلگرام و اینستاگرام در سراسر صفحه
    const headerCall = document.getElementById("header-call-btn");
    if (headerCall) {
      headerCall.href = `tel:${phoneRaw}`;
      const numEl = headerCall.querySelector(".btn-call-header__number");
      if (numEl) numEl.textContent = phoneDisp;
    }

    const cartCall = document.getElementById("cart-direct-call-btn");
    if (cartCall) cartCall.href = `tel:${phoneRaw}`;

    const floatPhone = document.getElementById("floating-phone-link");
    if (floatPhone) {
      floatPhone.href = `tel:${phoneRaw}`;
      const numSpan = floatPhone.querySelector(".ltr-inline");
      if (numSpan) numSpan.textContent = phoneDisp;
    }

    const floatTg = document.getElementById("floating-telegram-link");
    if (floatTg) floatTg.href = tgUrl;
    const topTg = document.getElementById("topbar-telegram-link");
    if (topTg) topTg.href = tgUrl;
    const topIg = document.getElementById("topbar-instagram-link");
    if (topIg) topIg.href = igUrl;

    // بخش هیرو (متون و بنر)
    const eyebrowSpan = document.querySelector(".hero-eyebrow > span:last-child");
    if (eyebrowSpan && config.heroEyebrow) eyebrowSpan.textContent = config.heroEyebrow;

    const heroTitle = document.getElementById("hero-main-heading");
    if (heroTitle && (config.heroTitleStart || config.heroTitleHighlight || config.heroTitleEnd)) {
      heroTitle.innerHTML = `
        ${escapeHtml(config.heroTitleStart || "")}
        <span class="hero-title__highlight">${escapeHtml(config.heroTitleHighlight || "")}</span>
        ${escapeHtml(config.heroTitleEnd || "")}
      `;
    }

    const heroSub = document.querySelector(".hero-subtitle");
    if (heroSub && config.heroSubtitle) heroSub.textContent = config.heroSubtitle;

    if (els.heroBannerImg && config.heroBannerImage) {
      els.heroBannerImg.src = config.heroBannerImage;
    }

    const overlayTitle = document.querySelector(".hero-overlay-stat__title");
    const overlaySub = document.querySelector(".hero-overlay-stat__sub");
    if (overlayTitle && config.heroOverlayTitle) overlayTitle.textContent = config.heroOverlayTitle;
    if (overlaySub) {
      overlaySub.innerHTML = `مشاوره مستقیم فنی پیش از خرید: <span class="ltr-inline">${escapeHtml(phoneDisp)}</span>`;
    }

    // کارت‌های ضمانت و اعتماد
    if (Array.isArray(config.trustItems) && config.trustItems.length > 0) {
      const trustCards = document.querySelectorAll(".trust-section .trust-card");
      config.trustItems.forEach((item, idx) => {
        const card = trustCards[idx];
        if (!card) return;
        const tEl = card.querySelector(".trust-card__title");
        const dEl = card.querySelector(".trust-card__desc");
        if (tEl && item.title) tEl.textContent = item.title;
        if (dEl && item.desc) dEl.textContent = item.desc;
      });
    }

    // فوتر (اطلاعات تماس و کپی‌رایت)
    const footerContactItems = document.querySelectorAll(".footer-contact-list .footer-contact-item");
    if (footerContactItems[0]) {
      const st = footerContactItems[0].querySelector("strong");
      if (st) st.textContent = storeName;
    }
    if (footerContactItems[1] && config.address) {
      const st = footerContactItems[1].querySelector("strong");
      if (st) st.textContent = config.address;
    }
    if (footerContactItems[2]) {
      const a = footerContactItems[2].querySelector("a");
      if (a) {
        a.href = `tel:${phoneRaw}`;
        a.textContent = phoneDisp;
      }
    }
    if (footerContactItems[3]) {
      const a = footerContactItems[3].querySelector("a");
      if (a) {
        a.href = tgUrl;
        a.textContent = tgDisp;
      }
    }
    if (footerContactItems[4]) {
      const a = footerContactItems[4].querySelector("a");
      if (a) {
        a.href = igUrl;
        a.textContent = igHandle;
      }
    }

    const copyText = document.getElementById("footer-copyright-text");
    if (copyText) copyText.textContent = `تمامی حقوق برای فروشگاه «${storeName}» محفوظ است.`;
    const endTag = document.getElementById("footer-tagline-end");
    if (endTag && config.address) endTag.textContent = `${config.address} — عرضه قطعات اصلی خودرو`;

    // بروزرسانی لیست خودروها در فرم جستجوگر هیرو
    if (els.finderVehicleSelect && vehicles.length > 0) {
      const currentVal = els.finderVehicleSelect.value || "all";
      els.finderVehicleSelect.innerHTML =
        `<option value="all">همه خودروها</option>` +
        vehicles
          .map((v) => `<option value="${escapeHtml(v.id)}">${escapeHtml(v.finderLabel || v.name)}</option>`)
          .join("");
      els.finderVehicleSelect.value = currentVal;
    }
  }

  async function tryLoadFreshStoreData() {
    if (!window.location.search.includes("fresh=")) return;
    try {
      const res = await fetch(`./products.js?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return;
      const txt = await res.text();
      const startMarker = "/* __STORE_DATA_JSON_START__ */";
      const endMarker = "/* __STORE_DATA_JSON_END__ */";
      const sIdx = txt.indexOf(startMarker);
      const eIdx = txt.indexOf(endMarker);
      if (sIdx === -1 || eIdx === -1) return;
      const block = txt
        .slice(sIdx + startMarker.length, eIdx)
        .trim()
        .replace(/^const\s+__STORE_DATA__\s*=\s*/, "")
        .replace(/;\s*$/, "");
      const parsed = JSON.parse(block);
      if (parsed && typeof parsed === "object") {
        config = parsed.config || config;
        vehicles = Array.isArray(parsed.vehicles) ? parsed.vehicles : vehicles;
        categories = Array.isArray(parsed.categories) ? parsed.categories : categories;
        finderGroups = Array.isArray(parsed.finderGroups) ? parsed.finderGroups : finderGroups;
        products = Array.isArray(parsed.products) ? parsed.products : products;
        tips = Array.isArray(parsed.tips) ? parsed.tips : tips;
      }
    } catch (_err) {
      // ادامه با داده‌های بارگذاری‌شده اولیه
    }
  }

  // راه‌اندازی اولیه
  async function init() {
    await tryLoadFreshStoreData();
    hydrateStoreConfig();
    initHeaderCategories();
    syncFilterControls();
    renderCatalog();
    renderAutomotiveTips();
    renderCart();
    bindEvents();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
