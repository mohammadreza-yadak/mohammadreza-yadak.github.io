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

  const isLivePreviewMode = window.location.search.includes("preview=1");
  const previewImageMap = new Map();
  const defaultIconSlotHtml = new Map();

  function resolveAssetSrc(relPath) {
    if (!relPath) return "";
    if (previewImageMap.has(relPath)) {
      return previewImageMap.get(relPath);
    }
    return relPath;
  }

  function setIconSlot(slotId, customImgPath) {
    const slot = typeof slotId === "string" ? document.getElementById(slotId) : slotId;
    if (!slot) return;
    const key = slot.id || slotId;
    if (!defaultIconSlotHtml.has(key)) {
      defaultIconSlotHtml.set(key, slot.innerHTML);
    }
    if (customImgPath) {
      slot.innerHTML = `<img src="${escapeHtml(resolveAssetSrc(customImgPath))}" alt="" class="btn-custom-icon" />`;
    } else {
      slot.innerHTML = defaultIconSlotHtml.get(key) || "";
    }
  }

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
    activePaymentTab: null,
    modalQty: 1
  };

  // عناصر DOM
  const els = {
    scrollProgressTrack: document.getElementById("scroll-progress-track"),
    scrollProgressBar: document.getElementById("scroll-progress-bar"),
    siteHeader: document.getElementById("site-header"),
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
    cartShippingFeeRow: document.getElementById("cart-shipping-fee-row"),
    cartShippingFeeVal: document.getElementById("cart-shipping-fee-val"),
    cartShippingNote: document.getElementById("cart-shipping-note"),
    customerNameInput: document.getElementById("customer-name-input"),
    customerPhoneInput: document.getElementById("customer-phone-input"),
    customerCarInput: document.getElementById("customer-car-input"),
    customerAddressInput: document.getElementById("customer-address-input"),
    onlinePayBtn: document.getElementById("online-pay-btn"),
    onlinePayBtnLabel: document.getElementById("online-pay-btn-label"),
    onlinePayBtnIcon: document.getElementById("online-pay-btn-icon"),
    cardToCardBtn: document.getElementById("card-to-card-btn"),
    cardToCardBtnLabel: document.getElementById("card-to-card-btn-label"),
    smsCheckoutBtn: document.getElementById("sms-checkout-btn"),
    smsCheckoutBtnLabel: document.getElementById("sms-checkout-btn-label"),
    cartAltPayRow: document.getElementById("cart-alt-pay-row"),
    telegramCheckoutBtn: document.getElementById("telegram-checkout-btn"),
    telegramCheckoutBtnLabel: document.getElementById("telegram-checkout-btn-label"),
    copyOrderTextBtn: document.getElementById("copy-order-text-btn"),
    copyOrderBtnLabel: document.getElementById("copy-order-btn-label"),
    cartDirectCallBtn: document.getElementById("cart-direct-call-btn"),
    cartDirectCallLabel: document.getElementById("cart-direct-call-label"),

    paymentModalBackdrop: document.getElementById("payment-modal-backdrop"),
    closePaymentModalBtn: document.getElementById("close-payment-modal-btn"),
    paymentModalBody: document.getElementById("payment-modal-body"),

    floatingWidget: document.getElementById("floating-contact-widget"),
    floatingToggle: document.getElementById("floating-contact-toggle"),
    floatingTriggerIcon: document.getElementById("floating-trigger-icon"),
    floatingTriggerLabel: document.getElementById("floating-trigger-label"),
    toastContainer: document.getElementById("toast-container")
  };

  function getButtonIconSvg(iconName, customImg) {
    if (customImg) {
      return `<img src="${escapeHtml(resolveAssetSrc(customImg))}" alt="" class="btn-custom-icon" />`;
    }
    switch (iconName) {
      case "none":
        return "";
      case "cart":
        return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="9" cy="21" r="1.5"/><circle cx="19" cy="21" r="1.5"/><path d="M2.5 3h2.8l2.4 11.4a2 2 0 0 0 2 1.6h9.5a2 2 0 0 0 1.95-1.55L22.5 7H6.2"/></svg>`;
      case "bolt":
        return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M13 2 3 14h8l-1 8 10-12h-8l1-8z"/></svg>`;
      case "check":
        return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`;
      case "search":
        return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`;
      case "phone":
        return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.9.33 1.78.63 2.63a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.45-1.2a2 2 0 0 1 2.11-.45c.85.3 1.73.51 2.63.63A2 2 0 0 1 22 16.92Z"/></svg>`;
      case "plus":
      default:
        return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`;
    }
  }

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
      if (!raw) return { name: "", phone: "", car: "", address: "" };
      const parsed = JSON.parse(raw);
      return {
        name: String(parsed?.name || ""),
        phone: String(parsed?.phone || ""),
        car: String(parsed?.car || ""),
        address: String(parsed?.address || "")
      };
    } catch (_e) {
      return { name: "", phone: "", car: "", address: "" };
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

  // ۱. مقداردهی لیست دسته‌بندی هدر و باکس جستجوی سریع
  function initHeaderCategories() {
    const lbls = config.labels || {};
    const allCatTxt = lbls.allCategoriesText || "همه دسته‌ها";

    if (els.headerCategorySelect) {
      const prev = els.headerCategorySelect.value || "all";
      els.headerCategorySelect.innerHTML = `<option value="all">${escapeHtml(allCatTxt)}</option>`;
      const frag = document.createDocumentFragment();
      categories.forEach((cat) => {
        const opt = document.createElement("option");
        opt.value = cat.id;
        opt.textContent = cat.shortTitle || cat.title;
        frag.appendChild(opt);
      });
      els.headerCategorySelect.appendChild(frag);
      els.headerCategorySelect.value = categories.some((c) => c.id === prev) ? prev : "all";
    }

    if (els.finderCategorySelect) {
      const prevFinder = els.finderCategorySelect.value || "all";
      if (finderGroups.length > 0) {
        els.finderCategorySelect.innerHTML = finderGroups
          .map((grp) => {
            const label = grp.id === "all" ? allCatTxt : grp.label;
            return `<option value="${escapeHtml(grp.id)}">${escapeHtml(label)}</option>`;
          })
          .join("");
      }
      els.finderCategorySelect.value = finderGroups.some((g) => g.id === prevFinder) ? prevFinder : "all";
    }
  }

  // ۲. رندر نوار انتخاب سریع خودروها (با پشتیبانی از لوگو/عکس اختصاصی هر خودرو)
  function renderVehiclesStrip() {
    if (!els.vehiclesQuickStrip) return;
    const mainVehicles = vehicles.filter((v) => !v.hideInQuickStrip);

    els.vehiclesQuickStrip.innerHTML = mainVehicles
      .map((veh, idx) => {
        const count = products.filter((p) => Array.isArray(p.vehicles) && p.vehicles.includes(veh.id)).length;
        const isActive = state.vehicle === veh.id;
        const vehIconHtml = veh.customImage
          ? `<img src="${escapeHtml(resolveAssetSrc(veh.customImage))}" alt="${escapeHtml(veh.name)}" />`
          : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1">
              <path d="M14 16H9m10 0h3v-3.15a1 1 0 0 0-.84-.99L16 11l-2.7-3.6a1 1 0 0 0-.8-.4H5.24a2 2 0 0 0-1.8 1.1l-.8 1.63A6 6 0 0 0 2 12.42V16h2"/>
              <circle cx="6.5" cy="16.5" r="2.3"/>
              <circle cx="16.5" cy="16.5" r="2.3"/>
            </svg>`;
        return `
          <button
            type="button"
            class="vehicle-pill-card reveal-on-scroll ${isActive ? "is-active" : ""}"
            style="--stagger-idx:${idx};"
            data-vehicle-id="${escapeHtml(veh.id)}"
            id="quick-vehicle-${escapeHtml(veh.id)}"
            aria-pressed="${isActive ? "true" : "false"}"
          >
            <div class="vehicle-pill-card__top">
              <span class="vehicle-pill-card__icon" aria-hidden="true">${vehIconHtml}</span>
              <span class="vehicle-pill-card__count">${toPersianDigits(count)} کالا</span>
            </div>
            <span class="vehicle-pill-card__name">${escapeHtml(veh.name)}</span>
            <span class="vehicle-pill-card__sub">${escapeHtml(veh.subtitle)}</span>
          </button>
        `;
      })
      .join("");
    observeScrollReveals(els.vehiclesQuickStrip);
  }

  // ۳. رندر شبکه کارت‌های دسته‌بندی منتخب (با پشتیبانی از عکس اختصاصی و دکمه قابل ویرایش هر دسته)
  function renderFeaturedCategories() {
    if (!els.featuredCategoriesGrid) return;
    const catCtaText = config.buttons?.categoryCardCtaText || "مشاهده محصولات";

    els.featuredCategoriesGrid.innerHTML = categories
      .map((cat, idx) => {
        const count = products.filter((p) => p.category === cat.id).length;
        const isActive = state.category === cat.id;
        const iconHtml = cat.customImage
          ? `<img src="${escapeHtml(resolveAssetSrc(cat.customImage))}" alt="${escapeHtml(cat.title)}" />`
          : CATEGORY_ICONS[cat.icon] || CATEGORY_ICONS.engine;
        return `
          <button
            type="button"
            class="category-card reveal-on-scroll ${isActive ? "is-active" : ""}"
            style="--stagger-idx:${idx};"
            data-category-id="${escapeHtml(cat.id)}"
            id="featured-cat-${escapeHtml(cat.id)}"
            aria-pressed="${isActive ? "true" : "false"}"
          >
            <div class="category-card__header">
              <span class="category-card__icon" aria-hidden="true">${iconHtml}</span>
              <span class="category-card__badge">${toPersianDigits(count)} محصول</span>
            </div>
            <div>
              <h3 class="category-card__title">${escapeHtml(cat.title)}</h3>
              <p class="category-card__desc">${escapeHtml(cat.description)}</p>
            </div>
            <span class="category-card__cta">
              <span>${escapeHtml(catCtaText)}</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true">
                <path d="M19 12H5M12 19l-7-7 7-7"/>
              </svg>
            </span>
          </button>
        `;
      })
      .join("");
    observeScrollReveals(els.featuredCategoriesGrid);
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

    const resetBtnTxt = config.buttons?.resetFiltersBtnText || "حذف همه فیلترها";
    els.activeFiltersBar.hidden = false;
    els.activeFiltersBar.innerHTML = `
      ${chips.join("")}
      <button type="button" class="btn-reset-filters" data-clear-filter="all">${escapeHtml(resetBtnTxt)}</button>
    `;
  }

  // ۵. ساخت اولیه و فیلتر پایدار کارت‌های کاتالوگ (با متن و آیکون قابل شخصی‌سازی دکمه‌ها)
  const productCardNodes = new Map();

  function ensureProductCardsCreated() {
    if (!els.productsGrid || productCardNodes.size > 0) return;

    const btnCfg = config.buttons || {};
    const lblCfg = config.labels || {};
    const detailsText = btnCfg.detailsBtnText || "جزئیات فنی";
    const detailsIconHtml = btnCfg.detailsBtnCustomImg
      ? `<img src="${escapeHtml(resolveAssetSrc(btnCfg.detailsBtnCustomImg))}" alt="" class="btn-custom-icon" />`
      : "";
    const addText = btnCfg.addToCartText || "افزودن به سبد";
    const outText = btnCfg.outOfStockBtnText || "تماس برای موجودی";
    const addIconHtml = getButtonIconSvg(btnCfg.addToCartIcon || "plus", btnCfg.addToCartCustomImg || "");
    const priceLbl = lblCfg.priceLabelText || "قیمت مصرف‌کننده:";
    const currLbl = lblCfg.currencyLabel || "تومان";

    const frag = document.createDocumentFragment();
    products.forEach((item, idx) => {
      const catObj = getCategoryById(item.category);
      const catTitle = catObj ? catObj.shortTitle : "قطعه یدکی";
      const compatTags = (item.compatibilityLabels || [])
        .slice(0, 3)
        .map((lbl) => `<span class="compat-tag">${escapeHtml(lbl)}</span>`)
        .join("");

      const card = document.createElement("article");
      card.className = "product-card reveal-on-scroll";
      card.style.setProperty("--stagger-idx", String(idx % 4));
      card.dataset.productId = item.id;
      card.id = `product-card-${item.id}`;
      card.innerHTML = `
        <div class="product-card__media" data-open-modal="${escapeHtml(item.id)}">
          <img
            src="${escapeHtml(resolveAssetSrc(item.image))}"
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
              <span class="product-card__price-label">${escapeHtml(priceLbl)}</span>
              <div>
                <span class="product-card__price">${formatPersianPrice(item.price)}</span>
                <span class="product-card__currency">${escapeHtml(currLbl)}</span>
              </div>
            </div>

            <div class="product-card__actions">
              <button
                type="button"
                class="btn-details"
                data-open-modal="${escapeHtml(item.id)}"
                id="btn-details-${escapeHtml(item.id)}"
              >
                ${detailsIconHtml}
                <span>${escapeHtml(detailsText)}</span>
              </button>
              ${
                item.inStock === false
                  ? `<a href="tel:${escapeHtml(config.phoneRaw || "09143525501")}" class="btn-add-cart btn-out-of-stock">
                      <span>${escapeHtml(outText)}</span>
                    </a>`
                  : `<button
                      type="button"
                      class="btn-add-cart"
                      data-add-cart="${escapeHtml(item.id)}"
                      id="btn-add-${escapeHtml(item.id)}"
                    >
                      ${addIconHtml}
                      <span>${escapeHtml(addText)}</span>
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
    observeScrollReveals(els.productsGrid);
  }

  function renderCatalog(animateFilterChange = false) {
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
    list.forEach((item, idx) => {
      const card = productCardNodes.get(item.id);
      if (card) {
        card.hidden = false;
        card.style.setProperty("--stagger-idx", String(idx % 4));
        if (animateFilterChange && config.theme?.animationLevel !== "none") {
          card.classList.remove("filter-pop");
          void card.offsetWidth;
          card.classList.add("filter-pop");
        }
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
      .map((tip, idx) => {
        const bullets = (tip.bulletPoints || [])
          .map((bp) => `<li>${escapeHtml(bp)}</li>`)
          .join("");
        return `
          <article class="tip-card reveal-on-scroll" style="--stagger-idx:${idx};">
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
    observeScrollReveals(els.tipsGrid);
  }

  // ۷. مودال جزئیات فنی محصول
  function openProductModal(productId) {
    const product = getProductById(productId);
    if (!product || !els.modalBackdrop || !els.modalBody) return;

    state.activeModalProductId = product.id;
    state.modalQty = 1;

    const btnCfg = config.buttons || {};
    const lblCfg = config.labels || {};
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
    const modalAddTxt = btnCfg.modalAddBtnText || "افزودن به سبد خرید";
    const modalOutTxt = btnCfg.modalOutBtnText || "ناموجود — استعلام تلفنی";
    const modalCallTxt = btnCfg.modalCallBtnText || "مشاوره تلفنی درباره این قطعه:";
    const modalAddIcon = btnCfg.modalAddBtnCustomImg
      ? `<img src="${escapeHtml(resolveAssetSrc(btnCfg.modalAddBtnCustomImg))}" alt="" class="btn-custom-icon" />`
      : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="width:19px;height:19px;" aria-hidden="true">
          <circle cx="9" cy="21" r="1.5"/>
          <circle cx="19" cy="21" r="1.5"/>
          <path d="M2.5 3h2.8l2.4 11.4a2 2 0 0 0 2 1.6h9.5a2 2 0 0 0 1.95-1.55L22.5 7H6.2"/>
        </svg>`;

    els.modalBody.innerHTML = `
      <div class="product-modal__media">
        <img
          src="${escapeHtml(resolveAssetSrc(product.image))}"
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
          <h3 class="modal-sub-heading">${escapeHtml(lblCfg.modalCompatHeading || "خودروها و موارد سازگار:")}</h3>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">${compatList}</div>
        </div>

        <div>
          <h3 class="modal-sub-heading">${escapeHtml(lblCfg.modalSpecsHeading || "جدول مشخصات فنی:")}</h3>
          <table class="specs-table">
            <tbody>${specsRows}</tbody>
          </table>
        </div>

        <div class="product-modal__buy-box">
          <div class="product-modal__price-line">
            <span style="font-size:13.5px;font-weight:700;color:var(--slate-600);">${escapeHtml(lblCfg.modalUnitPriceLabel || "قیمت واحد قطعه:")}</span>
            <div>
              <span style="font-size:21px;font-weight:900;color:var(--slate-900);">${formatPersianPrice(product.price)}</span>
              <span style="font-size:13px;font-weight:700;color:var(--slate-600);">${escapeHtml(lblCfg.currencyLabel || "تومان")}</span>
            </div>
          </div>

          ${
            product.inStock === false
              ? `<a href="tel:${escapeHtml(phoneRaw)}" class="btn-modal-add btn-out-of-stock" style="text-align:center;">
                  <span>${escapeHtml(modalOutTxt)} (${escapeHtml(phoneDisp)})</span>
                </a>`
              : `<div class="product-modal__actions-row">
                  <div class="qty-stepper" aria-label="تعداد سفارش">
                    <button type="button" id="modal-qty-inc" aria-label="افزایش تعداد">+</button>
                    <span id="modal-qty-value">۱</span>
                    <button type="button" id="modal-qty-dec" aria-label="کاهش تعداد">−</button>
                  </div>

                  <button type="button" class="btn-modal-add" id="modal-add-to-cart-btn">
                    ${modalAddIcon}
                    <span>${escapeHtml(modalAddTxt)}</span>
                  </button>
                </div>`
          }

          <a href="tel:${escapeHtml(phoneRaw)}" class="btn-modal-call">
            <span>${escapeHtml(modalCallTxt)}</span>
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
    document.getElementById("modal-add-to-cart-btn")?.addEventListener("click", (ev) => {
      addToCart(product.id, state.modalQty, ev.currentTarget);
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
    if (!els.cartDrawer?.classList.contains("is-open") && !els.paymentModalBackdrop?.classList.contains("is-open")) {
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
    if (!els.modalBackdrop?.classList.contains("is-open") && !els.paymentModalBackdrop?.classList.contains("is-open")) {
      document.body.classList.remove("modal-open");
    }
  }

  function addToCart(productId, quantity = 1, sourceEl = null) {
    const product = getProductById(productId);
    if (!product) return;

    const existing = state.cart.find((item) => item.productId === productId);
    if (existing) {
      existing.qty = Math.min(99, existing.qty + quantity);
    } else {
      state.cart.push({ productId, qty: Math.min(99, Math.max(1, quantity)) });
    }

    if (!isLivePreviewMode) {
      saveCartToStorage();
    }
    renderCart();

    const cardBtn = sourceEl || document.getElementById(`btn-add-${productId}`);
    animateFlyToCart(cardBtn);

    if (els.openCartBtn) {
      els.openCartBtn.classList.remove("bump");
      void els.openCartBtn.offsetWidth;
      els.openCartBtn.classList.add("bump");
      setTimeout(() => els.openCartBtn.classList.remove("bump"), 360);
    }

    // بازخورد بصری روی دکمه کارت
    const gridBtn = document.getElementById(`btn-add-${productId}`);
    if (gridBtn) {
      gridBtn.classList.add("is-added");
      const span = gridBtn.querySelector("span");
      const prevText = span ? span.textContent : config.buttons?.addToCartText || "افزودن به سبد";
      if (span) span.textContent = config.buttons?.addToCartAddedText || "اضافه شد ✓";
      setTimeout(() => {
        gridBtn.classList.remove("is-added");
        if (span) span.textContent = config.buttons?.addToCartText || prevText;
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
    let itemsSubtotal = 0;
    const detailedItems = [];

    state.cart.forEach((entry) => {
      const prod = getProductById(entry.productId);
      if (!prod) return;
      const lineTotal = prod.price * entry.qty;
      totalQty += entry.qty;
      itemsSubtotal += lineTotal;
      detailedItems.push({
        product: prod,
        qty: entry.qty,
        lineTotal
      });
    });

    const shippingFee = totalQty > 0 ? Math.max(0, Number(config.payment?.shippingFee) || 0) : 0;
    const totalPrice = itemsSubtotal + shippingFee;

    return { totalQty, itemsSubtotal, shippingFee, totalPrice, detailedItems };
  }

  function buildPersianOrderMessage(paymentNote = "") {
    const { totalQty, shippingFee, totalPrice, detailedItems } = getCartTotals();
    const lines = [
      `سلام، سفارش جدید از وب‌سایت «${config.name || "لوازم یدکی محمدرضا"}»:`,
      ""
    ];

    const cName = state.customer.name.trim();
    const cPhone = state.customer.phone.trim();
    const cCar = state.customer.car.trim();
    const cAddr = (state.customer.address || "").trim();

    if (cName || cPhone || cCar || cAddr) {
      lines.push("مشخصات خریدار:");
      if (cName) lines.push(`• نام: ${cName}`);
      if (cPhone) lines.push(`• موبایل: ${toPersianDigits(cPhone)}`);
      if (cCar) lines.push(`• خودرو: ${toPersianDigits(cCar)}`);
      if (cAddr) lines.push(`• تحویل/آدرس: ${toPersianDigits(cAddr)}`);
      lines.push("");
    }

    lines.push("اقلام سفارش:");
    detailedItems.forEach((item, index) => {
      lines.push(
        `${toPersianDigits(index + 1)}. ${item.product.title} — ${toPersianDigits(item.qty)} عدد — ${formatPersianPrice(item.lineTotal)} تومان`
      );
    });

    lines.push("");
    if (shippingFee > 0) {
      lines.push(`هزینه ارسال: ${formatPersianPrice(shippingFee)} تومان`);
    }
    lines.push(`تعداد کل: ${toPersianDigits(totalQty)} عدد`);
    lines.push(`مبلغ کل: ${formatPersianPrice(totalPrice)} تومان`);
    if (paymentNote) {
      lines.push(`وضعیت پرداخت: ${toPersianDigits(paymentNote)}`);
    } else {
      lines.push("لطفاً موجودی و هماهنگی ارسال را تایید فرمایید. با سپاس");
    }

    return lines.join("\n");
  }

  async function copyTextToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_e) {}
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

  function buildSmsHref(messageText) {
    const phoneRaw = config.phoneRaw || "09143525501";
    const isIOS = /iPad|iPhone|iPod/i.test(navigator.userAgent || "");
    const sep = isIOS ? "&" : "?";
    return `sms:${phoneRaw}${sep}body=${encodeURIComponent(messageText)}`;
  }

  function computeOnlineGatewayUrl(totalToman) {
    const gw = config.payment?.onlineGateway || {};
    const provider = gw.provider || "payping";
    const rawId = String(gw.merchantIdOrUsername || "").trim().replace(/^@/, "");
    const rawUrl = String(gw.gatewayUrl || "").trim();

    if (rawUrl) {
      return rawUrl
        .replace(/\{amount\}/g, String(totalToman))
        .replace(/\{amount_rial\}/g, String(totalToman * 10));
    }
    if (!rawId) return "";
    if (provider === "payping") {
      return `https://www.payping.ir/@${encodeURIComponent(rawId)}/${totalToman}`;
    }
    if (provider === "zarinpal") {
      if (rawId.startsWith("http")) return rawId;
      return `https://zarinp.al/${encodeURIComponent(rawId)}`;
    }
    return rawId.startsWith("http") ? rawId : "";
  }

  function formatCardNumberDisplay(rawCard) {
    const digits = String(rawCard || "").replace(/[^\d۰-۹]/g, "");
    const ascii = digits.replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
    if (!ascii) return "";
    const groups = ascii.match(/.{1,4}/g) || [ascii];
    return toPersianDigits(groups.join(" - "));
  }

  function updateTelegramOrderLink() {
    const msg = buildPersianOrderMessage();
    if (els.telegramCheckoutBtn) {
      const baseTelegram = config.telegramUrl || "https://t.me/+989147008247";
      els.telegramCheckoutBtn.href = `${baseTelegram}?text=${encodeURIComponent(msg)}`;
    }
    if (els.smsCheckoutBtn) {
      els.smsCheckoutBtn.href = buildSmsHref(msg);
    }
  }

  function openPaymentModal(initialTab = "online") {
    if (!els.paymentModalBackdrop || !els.paymentModalBody) return;
    const { totalPrice } = getCartTotals();
    if (totalPrice <= 0) return;

    const payCfg = config.payment || {};
    const btnCfg = config.buttons || {};
    const lblCfg = config.labels || {};
    const gwCfg = payCfg.onlineGateway || {};
    const cardCfg = payCfg.cardToCard || {};
    const gatewayUrl = computeOnlineGatewayUrl(totalPrice);
    const hasCardNumber = Boolean(String(cardCfg.cardNumber || "").replace(/\s+/g, ""));
    const activeTab =
      initialTab === "card" && cardCfg.enabled !== false
        ? "card"
        : gwCfg.enabled !== false
        ? "online"
        : "card";

    state.activePaymentTab = activeTab;

    const rialFormatted = formatPersianPrice(totalPrice * 10);
    const tomanFormatted = formatPersianPrice(totalPrice);
    const currLbl = lblCfg.currencyLabel || "تومان";
    const baseTelegram = config.telegramUrl || "https://t.me/+989147008247";

    function renderModalTab(tab) {
      state.activePaymentTab = tab;
      const showTabs = gwCfg.enabled !== false && cardCfg.enabled !== false;
      const tabsHtml = showTabs
        ? `
        <div class="pay-tabs">
          <button type="button" class="pay-tab-btn ${tab === "online" ? "is-active" : ""}" data-switch-pay-tab="online">
            ${escapeHtml(lblCfg.payTabOnlineText || "درگاه آنلاین شاپرک")}
          </button>
          <button type="button" class="pay-tab-btn ${tab === "card" ? "is-active" : ""}" data-switch-pay-tab="card">
            ${escapeHtml(lblCfg.payTabCardText || "کارت‌به‌کارت بانکی")}
          </button>
        </div>`
        : "";

      const amountBannerHtml = `
        <div class="pay-amount-banner">
          <span style="font-size:12.5px;color:var(--slate-600);font-weight:700;">مبلغ نهایی قابل پرداخت:</span>
          <div class="pay-amount-banner__toman">${tomanFormatted} ${escapeHtml(currLbl)}</div>
          <div class="pay-amount-banner__rial">معادل ${rialFormatted} ریال در سامانه شاپرک</div>
        </div>
      `;

      let methodBodyHtml = "";
      if (tab === "online") {
        const proceedTxt = btnCfg.shaparakProceedBtnText || "ورود به درگاه امن بانکی و پرداخت";
        const noticeTxt =
          lblCfg.shaparakNoticeText ||
          "نکته مهم شاپرک: پیش از ورود به صفحه درگاه بانکی، فیلترشکن گوشی خود را خاموش کنید تا پرداخت بدون خطا انجام شود.";
        methodBodyHtml = gatewayUrl
          ? `
            <div class="shaparak-notice">
              ${escapeHtml(noticeTxt)}
            </div>
            <a
              href="${escapeHtml(gatewayUrl)}"
              target="_blank"
              rel="noopener noreferrer"
              class="btn-online-pay"
              id="proceed-shaparak-link"
              style="min-height:48px;font-size:15px;text-decoration:none;"
            >
              <span>${escapeHtml(proceedTxt)} (${tomanFormatted} ${escapeHtml(currLbl)})</span>
            </a>
          `
          : `
            <div class="shaparak-notice">
              درگاه پرداخت مستقیم شاپرک در حال تکمیل اتصال است. هم‌اکنون می‌توانید با روش سریع <strong>کارت‌به‌کارت</strong>، <strong>ارسال پیامک</strong> یا <strong>تماس تلفنی</strong> سفارش خود را نهایی فرمایید.
            </div>
            ${
              cardCfg.enabled !== false
                ? `<button type="button" class="btn-add-cart" data-switch-pay-tab="card" style="width:100%;">
                    <span>مشاهده شماره کارت و پرداخت کارت‌به‌کارت</span>
                  </button>`
                : ""
            }
          `;
      } else {
        const cleanCardDigits = String(cardCfg.cardNumber || "")
          .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
          .replace(/[^\d]/g, "");
        const copyCardTxt = btnCfg.copyCardBtnText || "کپی شماره کارت";
        methodBodyHtml = hasCardNumber
          ? `
            <div class="bank-card-visual">
              <div class="bank-card-visual__top">
                <span>${escapeHtml(cardCfg.bankName || "کارت بانکی عضو شتاب")}</span>
                <span>کارت‌به‌کارت</span>
              </div>
              <div class="bank-card-visual__num">${escapeHtml(formatCardNumberDisplay(cardCfg.cardNumber))}</div>
              <div class="bank-card-visual__holder">
                <span>به نام: <strong>${escapeHtml(cardCfg.cardHolder || config.name || "محمدرضا")}</strong></span>
                <button type="button" id="copy-bank-card-btn" style="background:var(--amber-600);color:#fff;padding:4px 10px;border-radius:7px;font-size:12px;font-weight:800;" data-raw-card="${escapeHtml(cleanCardDigits)}">
                  ${escapeHtml(copyCardTxt)}
                </button>
              </div>
              ${
                cardCfg.shebaNumber
                  ? `<div style="font-size:11.5px;color:var(--slate-300);direction:ltr;text-align:center;">${escapeHtml(cardCfg.shebaNumber)}</div>`
                  : ""
              }
            </div>
          `
          : `
            <div class="shaparak-notice">
              برای دریافت شماره کارت روز فروشگاه و هماهنگی فوری ارسال، با شماره <span class="ltr-inline">${escapeHtml(toPersianDigits(config.phoneDisplay || config.phoneRaw || "۰۹۱۴۳۵۲۵۵۰۱"))}</span> تماس بگیرید یا سفارش را با پیامک/تلگرام بفرستید.
            </div>
          `;
      }

      const recSmsTxt = btnCfg.receiptSmsBtnText || "ارسال رسید با پیامک";
      const recTgTxt = btnCfg.receiptTgBtnText || "ارسال رسید در تلگرام";

      const trackingSectionHtml = `
        <div class="tracking-box">
          <label for="pay-tracking-input" style="font-size:12.5px;font-weight:800;color:var(--slate-800);">
            ثبت کد پیگیری پرداخت یا ۴ رقم آخر کارت شما (پس از واریز):
          </label>
          <input
            type="text"
            id="pay-tracking-input"
            placeholder="مثلاً: کد پیگیری ۱۲۸۴۹۰ یا ۴ رقم آخر کارت"
          />
          <div class="cart-secondary-actions">
            <a href="${escapeHtml(buildSmsHref(buildPersianOrderMessage("پرداخت انجام شد")))}" id="send-receipt-sms-btn" class="btn-sms-order" style="background:var(--slate-900);color:#fff;border:none;">
              <span>${escapeHtml(recSmsTxt)}</span>
            </a>
            <a href="${escapeHtml(`${baseTelegram}?text=${encodeURIComponent(buildPersianOrderMessage("پرداخت انجام شد"))}`)}" target="_blank" rel="noopener noreferrer" id="send-receipt-tg-btn" class="btn-card-pay">
              <span>${escapeHtml(recTgTxt)}</span>
            </a>
          </div>
        </div>
      `;

      els.paymentModalBody.innerHTML = tabsHtml + amountBannerHtml + methodBodyHtml + trackingSectionHtml;

      // رویدادهای داخلی پنجره پرداخت
      els.paymentModalBody.querySelectorAll("[data-switch-pay-tab]").forEach((btn) => {
        btn.addEventListener("click", () => renderModalTab(btn.getAttribute("data-switch-pay-tab")));
      });

      const copyCardBtn = document.getElementById("copy-bank-card-btn");
      copyCardBtn?.addEventListener("click", async () => {
        const raw = copyCardBtn.getAttribute("data-raw-card") || "";
        if (await copyTextToClipboard(raw)) {
          copyCardBtn.textContent = "کپی شد ✓";
          showToast("شماره کارت ۱۶ رقمی کپی شد");
        }
      });

      const trackInp = document.getElementById("pay-tracking-input");
      const smsReceiptBtn = document.getElementById("send-receipt-sms-btn");
      const tgReceiptBtn = document.getElementById("send-receipt-tg-btn");

      const updateReceiptLinks = () => {
        const trk = trackInp?.value.trim();
        const note = trk
          ? `${tab === "online" ? "پرداخت آنلاین" : "کارت‌به‌کارت"} — کد پیگیری/کارت: ${trk}`
          : `${tab === "online" ? "پرداخت آنلاین" : "کارت‌به‌کارت"} انجام شد`;
        const fullMsg = buildPersianOrderMessage(note);
        if (smsReceiptBtn) smsReceiptBtn.href = buildSmsHref(fullMsg);
        if (tgReceiptBtn) tgReceiptBtn.href = `${baseTelegram}?text=${encodeURIComponent(fullMsg)}`;
      };

      trackInp?.addEventListener("input", updateReceiptLinks);
      tgReceiptBtn?.addEventListener("click", async () => {
        updateReceiptLinks();
        await copyTextToClipboard(buildPersianOrderMessage(trackInp?.value.trim() ? `کد پیگیری: ${trackInp.value.trim()}` : "پرداخت انجام شد"));
      });
    }

    renderModalTab(activeTab);
    els.paymentModalBackdrop.classList.add("is-open");
    els.paymentModalBackdrop.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
  }

  function closePaymentModal() {
    if (!els.paymentModalBackdrop) return;
    els.paymentModalBackdrop.classList.remove("is-open");
    els.paymentModalBackdrop.setAttribute("aria-hidden", "true");
    state.activePaymentTab = null;
    if (!els.cartDrawer?.classList.contains("is-open") && !els.modalBackdrop?.classList.contains("is-open")) {
      document.body.classList.remove("modal-open");
    }
  }

  function renderCart() {
    const { totalQty, shippingFee, totalPrice, detailedItems } = getCartTotals();
    const currLbl = config.labels?.currencyLabel || "تومان";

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
              src="${escapeHtml(resolveAssetSrc(product.image))}"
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
              <span class="cart-item__price">${formatPersianPrice(lineTotal)} ${escapeHtml(currLbl)}</span>
            </div>
          </div>
        </div>
      `
      )
      .join("");

    if (els.cartShippingFeeRow && els.cartShippingFeeVal) {
      els.cartShippingFeeRow.hidden = shippingFee <= 0;
      els.cartShippingFeeVal.textContent = formatPersianPrice(shippingFee);
    }

    if (els.cartTotalQty) els.cartTotalQty.textContent = toPersianDigits(totalQty);
    if (els.cartTotalPrice) els.cartTotalPrice.textContent = formatPersianPrice(totalPrice);

    updateTelegramOrderLink();
  }

  // ۹. ثبت رویدادها (Event Listeners)
  function bindEvents() {
    // جایگزین امن برای بنر هیرو در صورت نیاز
    if (els.heroBannerImg) {
      els.heroBannerImg.addEventListener("error", function () {
        window.handleImageFallback(this, config.name || "لوازم یدکی محمدرضا", "تامین قطعات اصلی خودرو");
      });
    }

    // جستجوی زنده هدر
    els.liveSearchInput?.addEventListener("input", (e) => {
      state.searchQuery = e.target.value || "";
      if (els.clearSearchBtn) {
        els.clearSearchBtn.hidden = !state.searchQuery.trim();
      }
      renderActiveFilterChips();
      renderCatalog(false);
    });

    els.clearSearchBtn?.addEventListener("click", () => {
      state.searchQuery = "";
      syncFilterControls();
      renderCatalog(true);
      els.liveSearchInput?.focus();
    });

    // انتخاب دسته‌بندی از هدر
    els.headerCategorySelect?.addEventListener("change", (e) => {
      state.category = e.target.value || "all";
      syncFilterControls();
      renderCatalog(true);
      scrollToCatalog();
    });

    // فرم جستجوگر قطعه در بخش هیرو
    els.partFinderForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      state.vehicle = els.finderVehicleSelect?.value || "all";
      state.category = els.finderCategorySelect?.value || "all";
      syncFilterControls();
      renderCatalog(true);
      scrollToCatalog();
    });

    // نوار انتخاب سریع خودرو (۵ خودروی اصلی)
    els.vehiclesQuickStrip?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-vehicle-id]");
      if (!btn) return;
      const vId = btn.getAttribute("data-vehicle-id");
      state.vehicle = state.vehicle === vId ? "all" : vId;
      syncFilterControls();
      renderCatalog(true);
      scrollToCatalog();
    });

    // شبکه ۶ کارت دسته‌بندی
    els.featuredCategoriesGrid?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-category-id]");
      if (!btn) return;
      const cId = btn.getAttribute("data-category-id");
      state.category = state.category === cId ? "all" : cId;
      syncFilterControls();
      renderCatalog(true);
      scrollToCatalog();
    });

    // مرتب‌سازی کاتالوگ
    els.catalogSortSelect?.addEventListener("change", (e) => {
      state.sortBy = e.target.value || "featured";
      renderCatalog(true);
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
      renderCatalog(true);
    });

    els.emptyResetFiltersBtn?.addEventListener("click", () => {
      state.vehicle = "all";
      state.category = "all";
      state.searchQuery = "";
      syncFilterControls();
      renderCatalog(true);
    });

    // رویدادهای کارت محصولات (باز کردن مودال یا افزودن به سبد)
    els.productsGrid?.addEventListener("click", (e) => {
      const addBtn = e.target.closest("[data-add-cart]");
      if (addBtn) {
        addToCart(addBtn.getAttribute("data-add-cart"), 1, addBtn);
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
      renderCatalog(true);
      scrollToCatalog();
    });

    // لینک‌های سریع فوتر
    els.footerQuickLinks?.addEventListener("click", (e) => {
      const vehBtn = e.target.closest("[data-filter-vehicle]");
      if (vehBtn) {
        state.vehicle = vehBtn.getAttribute("data-filter-vehicle") || "all";
        state.category = "all";
        syncFilterControls();
        renderCatalog(true);
        scrollToCatalog();
        return;
      }
      const catBtn = e.target.closest("[data-filter-category]");
      if (catBtn) {
        state.category = catBtn.getAttribute("data-filter-category") || "all";
        state.vehicle = "all";
        syncFilterControls();
        renderCatalog(true);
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
    if (els.customerAddressInput) els.customerAddressInput.value = state.customer.address || "";

    const handleCustomerChange = () => {
      state.customer.name = els.customerNameInput?.value || "";
      state.customer.phone = els.customerPhoneInput?.value || "";
      state.customer.car = els.customerCarInput?.value || "";
      state.customer.address = els.customerAddressInput?.value || "";
      saveCustomerToStorage();
      updateTelegramOrderLink();
    };

    els.customerNameInput?.addEventListener("input", handleCustomerChange);
    els.customerPhoneInput?.addEventListener("input", handleCustomerChange);
    els.customerCarInput?.addEventListener("input", handleCustomerChange);
    els.customerAddressInput?.addEventListener("input", handleCustomerChange);

    // باز کردن پنجره درگاه پرداخت آنلاین و کارت‌به‌کارت
    els.onlinePayBtn?.addEventListener("click", () => openPaymentModal("online"));
    els.cardToCardBtn?.addEventListener("click", () => openPaymentModal("card"));
    els.closePaymentModalBtn?.addEventListener("click", closePaymentModal);
    els.paymentModalBackdrop?.addEventListener("click", (e) => {
      if (e.target === els.paymentModalBackdrop) closePaymentModal();
    });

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
          const origLabel = config.buttons?.copyOrderBtnText || "کپی متن سفارش";
          els.copyOrderBtnLabel.textContent = "کپی شد ✓";
          setTimeout(() => {
            if (els.copyOrderBtnLabel) els.copyOrderBtnLabel.textContent = config.buttons?.copyOrderBtnText || origLabel;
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
        if (els.paymentModalBackdrop?.classList.contains("is-open")) closePaymentModal();
        else if (els.modalBackdrop?.classList.contains("is-open")) closeProductModal();
        else if (els.cartDrawer?.classList.contains("is-open")) closeCartDrawer();
        else if (els.floatingWidget?.classList.contains("is-open")) {
          els.floatingWidget.classList.remove("is-open");
          els.floatingToggle?.setAttribute("aria-expanded", "false");
        }
      }
    });
  }

  // اعمال زنده تنظیمات ظاهر، رنگ‌بندی، اندازه/شکل/عکس تمام دکمه‌ها و روش‌های پرداخت
  function applyVisualThemeAndButtons() {
    const theme = config.theme || {};
    const btns = config.buttons || {};
    const pay = config.payment || {};
    const root = document.documentElement;

    if (theme.primaryColor) root.style.setProperty("--amber-600", theme.primaryColor);
    if (theme.primaryHoverColor) root.style.setProperty("--amber-700", theme.primaryHoverColor);
    if (theme.accentColor) {
      root.style.setProperty("--amber-500", theme.accentColor);
      root.style.setProperty("--amber-400", theme.accentColor);
    }
    if (theme.headerBgColor) {
      root.style.setProperty("--slate-900", theme.headerBgColor);
      root.style.setProperty("--slate-950", theme.headerBgColor);
    }
    if (theme.secondaryDarkColor) root.style.setProperty("--slate-800", theme.secondaryDarkColor);
    if (theme.pageBgColor) root.style.setProperty("--slate-50", theme.pageBgColor);
    if (theme.cardBgColor) root.style.setProperty("--white", theme.cardBgColor);

    // رنگ‌های سفارشی دکمه‌های فرعی، پرداخت آنلاین و تلگرام
    root.style.setProperty("--secondary-btn-bg", theme.secondaryBtnBg || "#F1F5F9");
    root.style.setProperty("--secondary-btn-text", theme.secondaryBtnText || "#1E293B");
    root.style.setProperty("--online-pay-color", theme.onlinePayBtnColor || "#16A34A");
    root.style.setProperty("--telegram-btn-color", theme.telegramBtnColor || "#0284C7");

    // شکل گوشه دکمه‌ها
    const shapeMap = { sharp: "5px", rounded: "12px", pill: "999px" };
    root.style.setProperty("--btn-radius", shapeMap[theme.buttonShape] || "12px");

    // اندازه دکمه‌ها
    const sizeMap = {
      sm: { h: "36px", fs: "12.5px", px: "11px" },
      md: { h: "43px", fs: "13.5px", px: "15px" },
      lg: { h: "51px", fs: "15px", px: "19px" }
    };
    const sz = sizeMap[theme.buttonSize] || sizeMap.md;
    root.style.setProperty("--btn-height", sz.h);
    root.style.setProperty("--btn-font-size", sz.fs);
    root.style.setProperty("--btn-px", sz.px);

    // استایل سایه یا دورخط دکمه‌ها
    if (theme.buttonStyle === "flat") {
      root.style.setProperty("--btn-shadow", "none");
      root.style.setProperty("--btn-border", "none");
    } else if (theme.buttonStyle === "bordered") {
      root.style.setProperty("--btn-shadow", "none");
      root.style.setProperty("--btn-border", "2px solid rgba(255, 255, 255, 0.35)");
    } else {
      root.style.setProperty("--btn-shadow", "0 6px 16px rgba(15, 23, 42, 0.16)");
      root.style.setProperty("--btn-border", "none");
    }

    // گردی کارت‌ها
    const cardRadiusMap = {
      sharp: { md: "6px", lg: "8px", xl: "10px" },
      md: { md: "12px", lg: "16px", xl: "20px" },
      lg: { md: "18px", lg: "24px", xl: "28px" }
    };
    const cr = cardRadiusMap[theme.cardRadius] || cardRadiusMap.md;
    root.style.setProperty("--radius-md", cr.md);
    root.style.setProperty("--radius-lg", cr.lg);
    root.style.setProperty("--radius-xl", cr.xl);

    // اندازه نوشته‌های سایت
    const fontScaleMap = { sm: "14px", md: "15px", lg: "16.5px" };
    document.body.style.fontSize = fontScaleMap[theme.fontSizeScale] || "15px";

    // سطح انیمیشن‌های اسکرول و کلیک سایت
    const animLevel = theme.animationLevel || "rich";
    document.body.classList.toggle("anim-rich", animLevel === "rich");
    document.body.classList.toggle("anim-subtle", animLevel === "subtle");
    document.body.classList.toggle("anim-none", animLevel === "none");
    if (animLevel === "none") {
      document.querySelectorAll(".reveal-on-scroll").forEach((el) => el.classList.add("is-revealed"));
    }

    // کلاس‌های چیدمان موبایل/دسکتاپ، برش تصویر و مکان دکمه شناور
    document.body.classList.toggle("mobile-cols-2", Number(theme.mobileGridCols) === 2);
    document.body.classList.toggle("desktop-cols-3", Number(theme.desktopGridCols) === 3);
    document.body.classList.toggle("img-fit-cover", theme.productImageFit === "cover");
    document.body.classList.toggle("floating-pos-right", theme.floatingPosition === "right");

    // نمایش یا مخفی‌سازی بخش‌های سایت
    const sec = theme.sections || {};
    const topBarEl = document.querySelector(".top-bar");
    if (topBarEl) topBarEl.hidden = sec.showTopBar === false;
    const finderEl = document.getElementById("vehicle-part-finder");
    if (finderEl) finderEl.hidden = sec.showPartFinder === false;
    const vehStripEl = document.querySelector(".vehicles-strip-section");
    if (vehStripEl) vehStripEl.hidden = sec.showVehiclesStrip === false;
    const catSecEl = document.getElementById("featured-categories-grid")?.closest(".section-block");
    if (catSecEl) catSecEl.hidden = sec.showCategoriesGrid === false;
    const trustSecEl = document.querySelector(".trust-section");
    if (trustSecEl) trustSecEl.hidden = sec.showTrustSection === false;
    const tipsSecEl = document.getElementById("tips-section");
    if (tipsSecEl) tipsSecEl.hidden = sec.showTipsSection === false;
    if (els.floatingWidget) els.floatingWidget.hidden = sec.showFloatingContact === false;
    if (els.scrollProgressTrack) els.scrollProgressTrack.hidden = sec.showScrollProgress === false || animLevel === "none";
    const footerAdminLink = document.getElementById("footer-admin-link");
    if (footerAdminLink) {
      footerAdminLink.hidden = sec.showFooterAdminLink === false;
      footerAdminLink.textContent = btns.footerAdminLinkText || "پنل مدیریت";
    }

    // متن و آیکون/عکس اختصاصی تمام دکمه‌های سایت
    const setTxt = (id, val, fallback) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val || fallback;
    };

    setTxt("topbar-telegram-text", btns.topbarTelegramText, "سفارش تلگرامی");
    setTxt("topbar-instagram-text", btns.topbarInstagramText, "اینستاگرام");

    const callShort = document.querySelector(".btn-call-header__short");
    if (callShort) callShort.textContent = btns.headerCallText || "تماس";
    setIconSlot("header-call-icon", btns.headerCallCustomImg || "");

    const cartLbl = document.querySelector(".btn-cart-header__label");
    if (cartLbl) cartLbl.textContent = btns.headerCartText || "سبد خرید";
    setIconSlot("header-cart-icon", btns.headerCartCustomImg || "");

    const finderBtn = document.getElementById("finder-submit-btn");
    if (finderBtn) {
      const fIcon = getButtonIconSvg(btns.finderBtnIcon || "search", btns.finderBtnCustomImg || "");
      finderBtn.innerHTML = `${fIcon}<span>${escapeHtml(btns.finderBtnText || "مشاهده قطعات")}</span>`;
    }

    setTxt("empty-reset-filters-btn", btns.emptyResetBtnText, "نمایش همه محصولات فروشگاه");
    setTxt("empty-call-btn-prefix", btns.emptyCallBtnText, "استعلام تلفنی:");

    setTxt("clear-cart-btn", btns.clearCartBtnText, "خالی کردن سبد");
    setTxt("cart-browse-btn", btns.cartBrowseBtnText, "مشاهده کاتالوگ قطعات");
    setTxt("copy-order-btn-label", btns.copyOrderBtnText, "کپی متن سفارش");
    setIconSlot("copy-order-btn-icon", btns.copyOrderCustomImg || "");

    if (els.floatingTriggerLabel) {
      els.floatingTriggerLabel.textContent = btns.floatingBtnText || "ارتباط سریع";
    }
    setIconSlot("floating-trigger-icon", btns.floatingBtnCustomImg || "");
    setTxt("floating-telegram-label", btns.floatingTelegramText, "پیام و سفارش در تلگرام");
    setTxt("floating-phone-prefix", btns.floatingPhoneText, "مشاوره تلفنی:");

    // تنظیم متن، آیکون و نمایش دکمه‌های روش‌های پرداخت در سبد خرید
    if (els.cartShippingNote) {
      els.cartShippingNote.textContent = toPersianDigits(
        pay.shippingNote || "تحویل حضوری در خلخال (جاده سنتو) رایگان — ارسال سریع به سراسر کشور"
      );
    }

    if (els.onlinePayBtn) {
      const onCfg = pay.onlineGateway || {};
      els.onlinePayBtn.hidden = onCfg.enabled === false;
      if (els.onlinePayBtnLabel) els.onlinePayBtnLabel.textContent = onCfg.buttonText || "پرداخت آنلاین با کارت‌های عضو شتاب";
      setIconSlot("online-pay-btn-icon", onCfg.buttonCustomImg || "");
    }

    const c2cEnabled = pay.cardToCard?.enabled !== false;
    const smsEnabled = pay.smsOrder?.enabled !== false;
    if (els.cardToCardBtn) {
      els.cardToCardBtn.hidden = !c2cEnabled;
      if (els.cardToCardBtnLabel) {
        els.cardToCardBtnLabel.textContent = pay.cardToCard?.buttonText || "پرداخت کارت‌به‌کارت";
      }
      setIconSlot("card-to-card-btn-icon", pay.cardToCard?.buttonCustomImg || "");
    }
    if (els.smsCheckoutBtn) {
      els.smsCheckoutBtn.hidden = !smsEnabled;
      if (els.smsCheckoutBtnLabel) {
        els.smsCheckoutBtnLabel.textContent = pay.smsOrder?.buttonText || "سفارش با پیامک";
      }
      setIconSlot("sms-checkout-btn-icon", pay.smsOrder?.buttonCustomImg || "");
    }
    if (els.cartAltPayRow) {
      els.cartAltPayRow.hidden = !c2cEnabled && !smsEnabled;
      els.cartAltPayRow.style.gridTemplateColumns = c2cEnabled && smsEnabled ? "1fr 1fr" : "1fr";
    }

    if (els.telegramCheckoutBtn) {
      els.telegramCheckoutBtn.hidden = pay.telegramOrder?.enabled === false;
      if (els.telegramCheckoutBtnLabel) {
        els.telegramCheckoutBtnLabel.textContent = pay.telegramOrder?.buttonText || "ثبت و ارسال سفارش در تلگرام";
      }
      setIconSlot("telegram-checkout-btn-icon", pay.telegramOrder?.buttonCustomImg || "");
    }

    if (els.cartDirectCallBtn) {
      els.cartDirectCallBtn.hidden = pay.phoneOrder?.enabled === false;
      if (els.cartDirectCallLabel) {
        els.cartDirectCallLabel.textContent = pay.phoneOrder?.buttonText || "تماس مستقیم برای سفارش";
      }
      setIconSlot("cart-direct-call-icon", pay.phoneOrder?.buttonCustomImg || "");
    }
  }

  // همگام‌سازی کامل تمام نوشته‌ها، تیترها، برچسب‌ها و بخش‌های سایت با پنل مدیریت
  function hydrateStoreConfig() {
    if (!config) return;

    const lbls = config.labels || {};
    const storeName = config.name || "لوازم یدکی محمدرضا";
    const phoneRaw = config.phoneRaw || "09143525501";
    const phoneDisp = toPersianDigits(config.phoneDisplay || phoneRaw);
    const tgUrl = config.telegramUrl || "https://t.me/+989147008247";
    const tgDisp = toPersianDigits(config.telegramPhoneDisplay || config.telegramPhoneRaw || "۰۹۱۴۷۰۰۸۲۴۷");
    const igUrl = config.instagramUrl || "https://instagram.com/mohammadreza.yadak";
    const igHandle = config.instagramHandle || "@mohammadreza.yadak";

    const setTxt = (id, val, fallback) => {
      const el = document.getElementById(id);
      if (el && (val || fallback)) el.textContent = val || fallback;
    };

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
      if (config.logoImage) img.src = resolveAssetSrc(config.logoImage);
      img.alt = `لوگوی ${storeName}`;
    });
    const headerTitle = document.querySelector("#brand-home-link .brand-logo__title");
    const headerSub = document.querySelector("#brand-home-link .brand-logo__subtitle");
    if (headerTitle) headerTitle.textContent = storeName;
    if (headerSub && config.tagline !== undefined) headerSub.textContent = config.tagline;

    const footerTitle = document.querySelector(".brand-logo--footer .brand-logo__title");
    const footerSub = document.querySelector(".brand-logo--footer .brand-logo__subtitle");
    const footerAboutDesc = document.querySelector(".footer-about__desc");
    if (footerTitle) footerTitle.textContent = storeName;
    if (footerSub && config.footerSubtitle !== undefined) footerSub.textContent = config.footerSubtitle;
    if (footerAboutDesc && config.footerAbout !== undefined) footerAboutDesc.textContent = config.footerAbout;

    // جستجوی هدر
    if (els.liveSearchInput && lbls.searchPlaceholder) {
      els.liveSearchInput.placeholder = lbls.searchPlaceholder;
    }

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

    const emptyCallBtn = document.getElementById("empty-call-btn");
    if (emptyCallBtn) {
      emptyCallBtn.href = `tel:${phoneRaw}`;
      setTxt("empty-call-btn-num", phoneDisp, phoneDisp);
    }

    const cartCall = document.getElementById("cart-direct-call-btn");
    if (cartCall) cartCall.href = `tel:${phoneRaw}`;

    const floatPhone = document.getElementById("floating-phone-link");
    if (floatPhone) {
      floatPhone.href = `tel:${phoneRaw}`;
      setTxt("floating-phone-num", phoneDisp, phoneDisp);
    }

    const floatTg = document.getElementById("floating-telegram-link");
    if (floatTg) floatTg.href = tgUrl;
    const topTg = document.getElementById("topbar-telegram-link");
    if (topTg) topTg.href = tgUrl;
    const topIg = document.getElementById("topbar-instagram-link");
    if (topIg) topIg.href = igUrl;

    // بخش هیرو و باکس جستجوگر خودرو
    const eyebrowSpan = document.querySelector(".hero-eyebrow > span:last-child");
    if (eyebrowSpan && config.heroEyebrow !== undefined) eyebrowSpan.textContent = config.heroEyebrow;

    const heroTitle = document.getElementById("hero-main-heading");
    if (heroTitle && (config.heroTitleStart || config.heroTitleHighlight || config.heroTitleEnd)) {
      heroTitle.innerHTML = `
        ${escapeHtml(config.heroTitleStart || "")}
        <span class="hero-title__highlight">${escapeHtml(config.heroTitleHighlight || "")}</span>
        ${escapeHtml(config.heroTitleEnd || "")}
      `;
    }

    const heroSub = document.querySelector(".hero-subtitle");
    if (heroSub && config.heroSubtitle !== undefined) heroSub.textContent = config.heroSubtitle;

    if (els.heroBannerImg && config.heroBannerImage) {
      els.heroBannerImg.src = resolveAssetSrc(config.heroBannerImage);
    }

    const overlayTitle = document.querySelector(".hero-overlay-stat__title");
    const overlaySub = document.querySelector(".hero-overlay-stat__sub");
    if (overlayTitle && config.heroOverlayTitle !== undefined) overlayTitle.textContent = config.heroOverlayTitle;
    if (overlaySub) {
      const ovPrefix = lbls.heroOverlaySubPrefix || "مشاوره مستقیم فنی پیش از خرید:";
      overlaySub.innerHTML = `${escapeHtml(ovPrefix)} <span class="ltr-inline">${escapeHtml(phoneDisp)}</span>`;
    }

    setTxt("finder-box-title-text", lbls.finderBoxTitle, "جستجوی سریع قطعه بر اساس خودرو");
    setTxt("finder-box-hint", lbls.finderBoxHint, "انتخاب خودرو و نوع قطعه");
    setTxt("finder-vehicle-label", lbls.finderVehicleLabel, "نوع خودرو");
    setTxt("finder-category-label", lbls.finderCategoryLabel, "دسته‌بندی قطعه");

    // تیترها و زیرتیترهای تمام بخش‌های صفحه
    setTxt("vehicles-strip-heading", lbls.vehiclesSectionTitle, "انتخاب سریع بر اساس خودرو");
    setTxt("vehicles-strip-desc", lbls.vehiclesSectionDesc, "با کلیک روی خودروی خود، تمامی قطعات و روانکارهای سازگار با آن را ببینید");
    setTxt("categories-heading", lbls.categoriesSectionTitle, "دسته‌بندی قطعات و ملزومات خودرو");
    setTxt("categories-desc", lbls.categoriesSectionDesc, "تامین یکجای قطعات فنی، لوازم مصرفی، روغن موتور و چسب‌های تخصصی");
    setTxt("catalog-heading", lbls.catalogSectionTitle, "فهرست موجودی و قیمت قطعات");
    setTxt("catalog-desc", lbls.catalogSectionDesc, "برای مشاهده مشخصات کامل فنی روی هر محصول کلیک کنید یا مستقیماً به سبد سفارش بیفزایید");
    setTxt("catalog-sort-label", lbls.sortLabel, "مرتب‌سازی:");
    setTxt("sort-opt-featured", lbls.sortFeaturedText, "پیشنهادی فروشگاه");
    setTxt("sort-opt-asc", lbls.sortPriceAscText, "ارزان‌ترین به گران‌ترین");
    setTxt("sort-opt-desc", lbls.sortPriceDescText, "گران‌ترین به ارزان‌ترین");
    setTxt("empty-catalog-title", lbls.emptyCatalogTitle, "قطعه‌ای با این مشخصات در فیلتر فعلی پیدا نشد");
    setTxt(
      "empty-catalog-desc",
      lbls.emptyCatalogDesc,
      "بسیاری از قطعات کمیاب و خرده‌ریزهای موتوری و برقی در انبار فروشگاه موجود است. فیلترها را پاک کنید یا برای استعلام فوری موجودی تماس بگیرید."
    );
    setTxt("tips-heading", lbls.tipsSectionTitle, "نکات فنی و نگهداری خودرو");
    setTxt("tips-desc", lbls.tipsSectionDesc, "توصیه‌های کاربردی برای افزایش عمر موتور، کاهش مصرف سوخت و تعمیرات اصولی");

    // تیترهای پنجره جزئیات، سبد خرید و پنجره پرداخت
    setTxt("product-modal-header-title", lbls.productModalHeaderTitle, "مشخصات فنی و بررسی قطعه");
    setTxt("cart-drawer-title-text", lbls.cartTitle, "سبد سفارش قطعات");
    setTxt("empty-cart-title", lbls.emptyCartTitle, "سبد خرید شما فعلاً خالی است");
    setTxt(
      "empty-cart-desc",
      lbls.emptyCartDesc,
      "قطعات، روغن موتور یا ملزومات موردنیاز خود را از کاتالوگ انتخاب کنید تا فاکتور سفارش شما آماده ارسال شود."
    );
    setTxt("customer-form-title", lbls.customerFormTitle, "مشخصات خریدار و نحوه تحویل");
    setTxt("cart-total-label-prefix", lbls.cartTotalLabel, "مبلغ قابل پرداخت");
    setTxt("cart-currency-label", lbls.currencyLabel, "تومان");
    setTxt("payment-modal-heading", lbls.paymentModalTitle, "تکمیل پرداخت و نهایی‌سازی سفارش");

    // کارت‌های ضمانت و اعتماد
    if (Array.isArray(config.trustItems) && config.trustItems.length > 0) {
      const trustCards = document.querySelectorAll(".trust-section .trust-card");
      config.trustItems.forEach((item, idx) => {
        const card = trustCards[idx];
        if (!card) return;
        const tEl = card.querySelector(".trust-card__title");
        const dEl = card.querySelector(".trust-card__desc");
        if (tEl && item.title !== undefined) tEl.textContent = item.title;
        if (dEl && item.desc !== undefined) dEl.textContent = item.desc;
      });
    }

    // دکمه‌های دسترسی سریع فوتر (کاملاً قابل ویرایش از پنل)
    setTxt("footer-quick-heading", lbls.footerQuickHeading, "دسترسی سریع به قطعات");
    setTxt("footer-contact-heading", lbls.footerContactHeading, "اطلاعات تماس و نشانی فروشگاه");
    if (els.footerQuickLinks && Array.isArray(config.footerLinks) && config.footerLinks.length > 0) {
      els.footerQuickLinks.innerHTML = config.footerLinks
        .map((lnk) => {
          const attr = lnk.filterType === "category" ? "data-filter-category" : "data-filter-vehicle";
          return `<li><button type="button" ${attr}="${escapeHtml(lnk.targetId || "all")}">${escapeHtml(lnk.label || "")}</button></li>`;
        })
        .join("");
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
    if (copyText) {
      copyText.textContent = lbls.footerCopyright || `تمامی حقوق برای فروشگاه «${storeName}» محفوظ است.`;
    }
    const endTag = document.getElementById("footer-tagline-end");
    if (endTag) {
      endTag.textContent = lbls.footerEndTagline || `${config.address || "خلخال، جاده سنتو"} — عرضه قطعات اصلی خودرو`;
    }

    // بروزرسانی لیست خودروها در فرم جستجوگر هیرو
    if (els.finderVehicleSelect && vehicles.length > 0) {
      const currentVal = els.finderVehicleSelect.value || "all";
      const allVehTxt = lbls.allVehiclesText || "همه خودروها";
      els.finderVehicleSelect.innerHTML =
        `<option value="all">${escapeHtml(allVehTxt)}</option>` +
        vehicles
          .map((v) => `<option value="${escapeHtml(v.id)}">${escapeHtml(v.finderLabel || v.name)}</option>`)
          .join("");
      els.finderVehicleSelect.value = vehicles.some((v) => v.id === currentVal) ? currentVal : "all";
    }
  }

  // ==================== ۱۰. موتور انیمیشن‌های اسکرول، جابه‌جایی و کلیک ====================
  let revealObserver = null;

  function observeScrollReveals(rootContainer = document) {
    const animLevel = config.theme?.animationLevel || "rich";
    const targets = rootContainer.querySelectorAll(".reveal-on-scroll:not(.is-revealed)");
    if (!targets.length) return;

    if (
      animLevel === "none" ||
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      targets.forEach((el) => el.classList.add("is-revealed"));
      return;
    }

    if (!revealObserver) {
      revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-revealed");
              revealObserver.unobserve(entry.target);
            }
          });
        },
        { rootMargin: "0px 0px -36px 0px", threshold: 0.08 }
      );
    }

    targets.forEach((el) => revealObserver.observe(el));
  }

  function animateFlyToCart(sourceEl) {
    if (!sourceEl || !els.openCartBtn) return;
    const animLevel = config.theme?.animationLevel || "rich";
    if (animLevel === "none" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const srcRect = sourceEl.getBoundingClientRect();
    const dstRect = els.openCartBtn.getBoundingClientRect();
    if (!srcRect.width || !dstRect.width) return;

    const orb = document.createElement("span");
    orb.className = "cart-fly-orb";
    const startX = srcRect.left + srcRect.width / 2 - 11;
    const startY = srcRect.top + srcRect.height / 2 - 11;
    const dx = dstRect.left + dstRect.width / 2 - 11 - startX;
    const dy = dstRect.top + dstRect.height / 2 - 11 - startY;

    orb.style.left = `${startX}px`;
    orb.style.top = `${startY}px`;
    document.body.appendChild(orb);

    requestAnimationFrame(() => {
      orb.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(0.35)`;
      orb.style.opacity = "0.2";
    });

    setTimeout(() => {
      orb.remove();
      if (els.headerCartBadge) {
        els.headerCartBadge.classList.remove("badge-pop");
        void els.headerCartBadge.offsetWidth;
        els.headerCartBadge.classList.add("badge-pop");
      }
    }, 520);
  }

  function initAnimationsEngine() {
    // علامت‌گذاری بخش‌های ثابت صفحه برای انیمیشن ورود هنگام اسکرول
    document
      .querySelectorAll(
        ".hero-content, .hero-visual, .section-header, .catalog-toolbar, .trust-card, .site-footer .footer-grid > div"
      )
      .forEach((el, idx) => {
        el.classList.add("reveal-on-scroll");
        el.style.setProperty("--stagger-idx", String(idx % 4));
      });
    observeScrollReveals(document);

    // نوار پیشرفت اسکرول و سایه پویای هدر هنگام اسکرول
    let scrollTicking = false;
    const updateScrollEffects = () => {
      scrollTicking = false;
      const scrollY = window.scrollY || window.pageYOffset || 0;
      if (els.siteHeader) {
        els.siteHeader.classList.toggle("is-scrolled", scrollY > 18);
      }
      if (els.scrollProgressBar && !els.scrollProgressTrack?.hidden) {
        const docH = document.documentElement.scrollHeight - window.innerHeight;
        const progress = docH > 0 ? Math.min(1, Math.max(0, scrollY / docH)) : 0;
        els.scrollProgressBar.style.transform = `scaleX(${progress})`;
      }
    };

    window.addEventListener(
      "scroll",
      () => {
        if (!scrollTicking) {
          scrollTicking = true;
          requestAnimationFrame(updateScrollEffects);
        }
      },
      { passive: true }
    );
    updateScrollEffects();

    // موج نورانی لمس و کلیک (Click Ripple) روی تمام دکمه‌ها و کارت‌های تعاملی
    const rippleSelector =
      ".btn-add-cart, .btn-details, .btn-finder-submit, .btn-call-header, .btn-cart-header, .btn-modal-add, .btn-online-pay, .btn-card-pay, .btn-sms-order, .btn-telegram-order, .btn-copy-order, .btn-direct-call, .vehicle-pill-card, .category-card, .tip-card__cta, .floating-contact__trigger";

    document.addEventListener(
      "pointerdown",
      (e) => {
        if (config.theme?.animationLevel === "none") return;
        const target = e.target.closest(rippleSelector);
        if (!target) return;

        const rect = target.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height) * 1.65;
        const x = e.clientX - rect.left - size / 2;
        const y = e.clientY - rect.top - size / 2;

        const ripple = document.createElement("span");
        ripple.className = "click-ripple";
        ripple.style.width = `${size}px`;
        ripple.style.height = `${size}px`;
        ripple.style.left = `${x}px`;
        ripple.style.top = `${y}px`;

        target.classList.add("ripple-host");
        target.appendChild(ripple);
        setTimeout(() => ripple.remove(), 580);
      },
      { passive: true }
    );
  }

  // ==================== ۱۱. پل ارتباطی پیش‌نمایش زنده در پنل مدیریت ====================
  function ensurePreviewSampleCartItem() {
    if (state.cart.length === 0 && products.length > 0) {
      state.cart = [{ productId: products[0].id, qty: 1 }];
      renderCart();
    }
  }

  function initLivePreviewBridge() {
    window.addEventListener("message", (e) => {
      if (e.origin !== window.location.origin) return;
      const msg = e.data;
      if (!msg || typeof msg !== "object") return;

      if (msg.type === "MR_YADAK_PREVIEW_SYNC" && msg.storeData) {
        const d = msg.storeData;
        previewImageMap.clear();
        if (msg.imageOverrides && typeof msg.imageOverrides === "object") {
          Object.entries(msg.imageOverrides).forEach(([k, v]) => {
            if (k && v) previewImageMap.set(k, v);
          });
        }

        config = d.config || config;
        vehicles = Array.isArray(d.vehicles) ? d.vehicles : vehicles;
        categories = Array.isArray(d.categories) ? d.categories : categories;
        finderGroups = Array.isArray(d.finderGroups) ? d.finderGroups : finderGroups;
        products = Array.isArray(d.products) ? d.products : products;
        tips = Array.isArray(d.tips) ? d.tips : tips;

        // بازسازی کامل کارت‌های کاتالوگ و تمام بخش‌ها با حفظ اسکرول
        productCardNodes.clear();
        if (els.productsGrid) els.productsGrid.innerHTML = "";

        hydrateStoreConfig();
        applyVisualThemeAndButtons();
        initHeaderCategories();
        syncFilterControls();
        renderCatalog(false);
        renderAutomotiveTips();
        renderCart();
        observeScrollReveals(document);

        // اگر مودال محصول یا پنجره پرداخت در پیش‌نمایش باز است، محتوای آن را هم زنده بروزرسانی کن
        if (state.activeModalProductId && els.modalBackdrop?.classList.contains("is-open")) {
          const stillExists = getProductById(state.activeModalProductId) || products[0];
          if (stillExists) openProductModal(stillExists.id);
        }
        if (state.activePaymentTab && els.paymentModalBackdrop?.classList.contains("is-open")) {
          ensurePreviewSampleCartItem();
          openPaymentModal(state.activePaymentTab);
        }
      } else if (msg.type === "MR_YADAK_PREVIEW_ACTION") {
        const act = msg.action;
        if (act === "scroll-top") {
          closePaymentModal();
          closeProductModal();
          closeCartDrawer();
          window.scrollTo({ top: 0, behavior: "smooth" });
        } else if (act === "scroll-catalog") {
          closePaymentModal();
          closeProductModal();
          closeCartDrawer();
          scrollToCatalog();
        } else if (act === "open-product-modal") {
          closePaymentModal();
          closeCartDrawer();
          if (products[0]) openProductModal(products[0].id);
        } else if (act === "open-cart") {
          closePaymentModal();
          closeProductModal();
          ensurePreviewSampleCartItem();
          openCartDrawer();
        } else if (act === "open-payment") {
          closeProductModal();
          closeCartDrawer();
          ensurePreviewSampleCartItem();
          openPaymentModal("online");
        } else if (act === "scroll-footer") {
          closePaymentModal();
          closeProductModal();
          closeCartDrawer();
          document.getElementById("site-footer")?.scrollIntoView({ behavior: "smooth" });
          els.floatingWidget?.classList.add("is-open");
        }
      }
    });

    if (isLivePreviewMode && window.parent && window.parent !== window) {
      window.parent.postMessage({ type: "MR_YADAK_PREVIEW_READY" }, window.location.origin);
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
    applyVisualThemeAndButtons();
    initHeaderCategories();
    syncFilterControls();
    renderCatalog(false);
    renderAutomotiveTips();
    renderCart();
    bindEvents();
    initAnimationsEngine();
    initLivePreviewBridge();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
