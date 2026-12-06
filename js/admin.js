/**
 * ==========================================================================
 * TARA'S COLLECTION - DISCRETE ACCOUNT & CRYPTOGRAPHIC ADMIN AUTHENTICATION
 * Masks admin inventory controls behind a standard Customer Account portal.
 * Features automatic Draft Saving and full Customer Proofs of Transaction management!
 * Protected via Web Crypto API Salted SHA-256 Hashing & Supabase Cloud JWTs.
 * ==========================================================================
 */

const ADMIN_DRAFT_KEY = "tara_admin_unsaved_product_draft";
const ADMIN_SALT = "TARA_CRYPTO_SALT_2026_#@!9981::";
const TARGET_ADMIN_HASH = "e6c345d24fa13bc852f3d873ae854f5919eca47a00bd3bd54935b9b173b0c2a4";

async function verifySecurePin(inputPin) {
  try {
    if (!window.crypto || !window.crypto.subtle) return false;
    const encoder = new TextEncoder();
    const data = encoder.encode(ADMIN_SALT + inputPin);
    const hashBuffer = await window.crypto.subtle.digest("SHA-256", data);
    const hashHex = Array.from(new Uint8Array(hashBuffer))
      .map(b => b.toString(16).padStart(2, "0"))
      .join("");
    return hashHex === TARGET_ADMIN_HASH;
  } catch (e) {
    console.error("Crypto hashing error:", e);
    return false;
  }
}

const CATALOG_PAGE_SIZE = 20;
const adminText = value => String(value ?? "").replace(/[&<>"']/g, character =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);

function adminMediaUrl(value, image = false) {
  if (!value) return "";
  if (image && /^data:image\/(?:jpeg|png|webp|gif);base64,/i.test(value)) return value;
  try {
    const url = new URL(value, location.href);
    return ["https:", "http:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function listedSales(product) {
  const quantity = Math.max(0, Number.parseInt(product.soldCount, 10) || 0);
  const price = Number.parseFloat(product.price) || 0;
  return { quantity, price, value: quantity * price };
}

class AdminDashboard {
  constructor() {
    this.isAdminLoggedIn = localStorage.getItem("tara_admin_authenticated") === "true";
    this.currentCustomer = JSON.parse(localStorage.getItem("tara_active_customer")) || null;

    this.editingProductId = null;
    this.uploadedImageBase64 = null;
    this.uploadedProofBase64 = null;
    this.catalogPage = 1;
    this.catalogSelection = new Set();
    this.catalogMatches = [];
    this.catalogOnPage = [];
    this.catalogBusy = false;
    this.deletingProofs = new Set();
  }

  init() {
    this.bindAccountPortal();
    this.bindProductForm();
    this.bindAutoDraftSaver();
    this.bindProofForm();
    this.bindCatalogActions();
    this.checkSession();

    window.addEventListener("storeUpdated", () => {
      if (this.isAdminLoggedIn) {
        this.renderInventoryList();
        this.renderProofsList();
      }
    });

    console.log("Discrete Account & Admin Auth with Auto-Draft & Proof Management Initialized.");
  }

  /* --- AUTO-DRAFT SAVER ENGINE --- */
  bindAutoDraftSaver() {
    const inputs = ["#form-prod-name", "#form-prod-price", "#form-prod-cat", "#form-prod-rings", "#form-prod-necklaces", "#form-prod-status", "#form-prod-badge", "#form-prod-qty", "#form-prod-sold", "#form-prod-img-url", "#form-prod-desc", "#form-prod-sale-pct", "#form-prod-sale-until"];
    inputs.forEach(sel => {
      const el = document.querySelector(sel);
      if (el) {
        el.addEventListener("input", () => { this.saveUnfinishedDraft(); this.updateSalePricePreview(); });
        el.addEventListener("change", () => { this.saveUnfinishedDraft(); this.updateSalePricePreview(); });
      }
    });
  }

  saveUnfinishedDraft() {
    if (this.editingProductId !== null) return;

    const draft = {
      name: document.getElementById("form-prod-name")?.value || "",
      price: document.getElementById("form-prod-price")?.value || "",
      salePct: document.getElementById("form-prod-sale-pct")?.value || "",
      saleUntil: document.getElementById("form-prod-sale-until")?.value || "",
      cat: document.getElementById("form-prod-cat")?.value || "bracelets-featured",
      status: document.getElementById("form-prod-status")?.value || "Available",
      badge: document.getElementById("form-prod-badge")?.value || "",
      qty: document.getElementById("form-prod-qty")?.value || "",
      sold: document.getElementById("form-prod-sold")?.value || "",
      url: document.getElementById("form-prod-img-url")?.value || "",
      desc: document.getElementById("form-prod-desc")?.value || "",
      images: this.uploadedImages || [],
      ringSizes: document.getElementById("form-prod-rings").value,
      necklaceLengths: document.getElementById("form-prod-necklaces").value,
      sizes: this.selectedWristSizes || ["14cm", "15cm", "16cm", "17cm", "18cm", "19cm", "20cm"],
      stoneSizes: this.selectedStoneSizes || [],
      savedAt: Date.now()
    };

    if (!draft.name && !draft.price && !draft.desc && (!draft.images || draft.images.length === 0) && !draft.url) {
      localStorage.removeItem(ADMIN_DRAFT_KEY);
      return;
    }

    localStorage.setItem(ADMIN_DRAFT_KEY, JSON.stringify(draft));
  }

  clearUnfinishedDraft() {
    localStorage.removeItem(ADMIN_DRAFT_KEY);
    this.uploadedImages = [];
    document.getElementById("form-prod-rings").value = "";
    document.getElementById("form-prod-necklaces").value = "";
    this.selectedWristSizes = ["14cm", "15cm", "16cm", "17cm", "18cm", "19cm", "20cm"];
    this.selectedStoneSizes = [];
    if (document.getElementById("form-prod-name")) document.getElementById("form-prod-name").value = "";
    if (document.getElementById("form-prod-price")) document.getElementById("form-prod-price").value = "";
    if (document.getElementById("form-prod-sale-pct")) document.getElementById("form-prod-sale-pct").value = "";
    if (document.getElementById("form-prod-sale-until")) document.getElementById("form-prod-sale-until").value = "";
    if (document.getElementById("form-prod-cat")) document.getElementById("form-prod-cat").value = "bracelets-featured";
    if (document.getElementById("form-prod-status")) document.getElementById("form-prod-status").value = "Available";
    if (document.getElementById("form-prod-badge")) document.getElementById("form-prod-badge").value = "NEW";
    if (document.getElementById("form-prod-img-url")) document.getElementById("form-prod-img-url").value = "";
    if (document.getElementById("form-prod-desc")) document.getElementById("form-prod-desc").value = "";
    if (document.getElementById("admin-file-upload")) document.getElementById("admin-file-upload").value = "";
    this.updateSalePricePreview();
    this.renderMultiImagePreview();
    this.renderWristSizeSelector();
    if (this.renderStoneSizeSelector) this.renderStoneSizeSelector();
    this.updateSizeSectionVisibility();
    window.TaraApp?.showToast("Draft cleared. Ready for a new item!", "info");
  }

  /* --- ACCOUNT PORTAL & DISCRETE AUTH ENGINE --- */
  checkSession() {
    const loginBox = document.getElementById("account-login-box");
    const regBox = document.getElementById("account-register-box");
    const custWorkspace = document.getElementById("customer-workspace-box");
    const adminWorkspace = document.getElementById("admin-workspace-box");
    if (!loginBox) return;

    if (this.isAdminLoggedIn) {
      loginBox.classList.add("hidden");
      regBox.classList.add("hidden");
      custWorkspace.classList.add("hidden");
      adminWorkspace.classList.remove("hidden");
      this.renderInventoryList();
      this.renderProofsList();
    } else if (this.currentCustomer) {
      loginBox.classList.add("hidden");
      regBox.classList.add("hidden");
      adminWorkspace.classList.add("hidden");
      custWorkspace.classList.remove("hidden");
      const nameEl = document.getElementById("customer-profile-name");
      if (nameEl) nameEl.textContent = this.currentCustomer.name || "Collector";
    } else {
      loginBox.classList.remove("hidden");
      regBox.classList.add("hidden");
      custWorkspace.classList.add("hidden");
      adminWorkspace.classList.add("hidden");
    }
  }

  bindAccountPortal() {
    const loginBtn = document.getElementById("account-login-btn");
    const userInput = document.getElementById("account-user-input");
    const pwInput = document.getElementById("account-pw-input");
    const errorMsg = document.getElementById("account-login-error");

    const toRegBtn = document.getElementById("switch-to-register");
    const toLogBtn = document.getElementById("switch-to-login");
    const regBtn = document.getElementById("account-register-btn");

    if (toRegBtn) {
      toRegBtn.addEventListener("click", (e) => {
        if (e) e.preventDefault();
        alert("On-going upgrade - Please use the messenger icon or chat with us button to connect with us. Thank you!");
        window.TaraApp?.showToast("⚠️ On-going upgrade - Please use the chat with us button to connect with us. Thank you!", "info");
      });
    }

    if (toLogBtn) {
      toLogBtn.addEventListener("click", () => {
        document.getElementById("account-register-box")?.classList.add("hidden");
        document.getElementById("account-login-box")?.classList.remove("hidden");
      });
    }

    if (loginBtn) {
      const handleLogin = async () => {
        const userVal = (userInput?.value || "").trim().toLowerCase();
        const pwVal = (pwInput?.value || "").trim();

        if (!userVal || !pwVal) {
          if (errorMsg) {
            errorMsg.textContent = "Please enter both username/email and password.";
            errorMsg.classList.remove("hidden");
          }
          return;
        }

        const isPinValid = await verifySecurePin(pwVal);
        if ((userVal === "tara" || userVal === "admin" || userVal === "tara@admin.com" || userVal === "admin@tarascollection.store") && isPinValid) {
          this.isAdminLoggedIn = true;
          localStorage.setItem("tara_admin_authenticated", "true");
          this.currentCustomer = null;
          if (userInput) userInput.value = "";
          if (pwInput) pwInput.value = "";
          if (errorMsg) errorMsg.classList.add("hidden");
          this.checkSession();

          // Simultaneously authenticate with Supabase Cloud for Row-Level Security JWT write privileges
          if (window.TaraStore && window.TaraStore.supabase && window.TaraStore.supabase.auth) {
            try {
              const { error: authErr } = await window.TaraStore.supabase.auth.signInWithPassword({
                email: "admin@tarascollection.store",
                password: pwVal
              });
              if (authErr) {
                console.warn("Notice: Supabase Cloud Auth login notice (ensure admin account is created in dashboard):", authErr.message);
              } else {
                console.log("☁️ Successfully authenticated with Supabase Cloud Engine (RLS Write Enabled)!");
              }
            } catch (authEx) {
              console.warn("Supabase auth exception:", authEx);
            }
          }

          window.TaraApp?.showToast("Authenticated as Store Manager! 👑", "success");
          return;
        }

        const savedCustomers = JSON.parse(localStorage.getItem("tara_registered_customers") || "{}");
        const account = savedCustomers[userVal];

        if (account && account.password === pwVal) {
          this.currentCustomer = { name: account.name, email: userVal };
          localStorage.setItem("tara_active_customer", JSON.stringify(this.currentCustomer));
          this.isAdminLoggedIn = false;
          if (userInput) userInput.value = "";
          if (pwInput) pwInput.value = "";
          if (errorMsg) errorMsg.classList.add("hidden");
          this.checkSession();
          window.TaraApp?.showToast(`Welcome back, ${account.name}! ✨`, "success");
        } else {
          if (errorMsg) {
            errorMsg.textContent = "Invalid username or password. If new, create an account!";
            errorMsg.classList.remove("hidden");
          }
        }
      };

      loginBtn.addEventListener("click", handleLogin);
      pwInput?.addEventListener("keyup", (e) => { if (e.key === "Enter") handleLogin(); });
    }

    if (regBtn) {
      regBtn.addEventListener("click", () => {
        const nameVal = document.getElementById("reg-name-input")?.value.trim() || "Client";
        const emailVal = document.getElementById("reg-email-input")?.value.trim().toLowerCase() || "";
        const regError = document.getElementById("reg-error");

        if (!emailVal) {
          if (regError) {
            regError.textContent = "Please enter a valid email address.";
            regError.classList.remove("hidden");
          }
          return;
        }

        const savedCustomers = JSON.parse(localStorage.getItem("tara_registered_customers") || "{}");
        savedCustomers[emailVal] = { name: nameVal, email: emailVal, password: "client" };
        localStorage.setItem("tara_registered_customers", JSON.stringify(savedCustomers));

        this.currentCustomer = { name: nameVal, email: emailVal };
        localStorage.setItem("tara_active_customer", JSON.stringify(this.currentCustomer));
        
        if (regError) regError.classList.add("hidden");
        this.checkSession();
        window.TaraApp?.showToast("Customer profile created! ✨", "success");
      });
    }

    document.querySelectorAll(".account-logout-btn").forEach(btn => {
      btn.addEventListener("click", async () => {
        if (window.TaraStore && window.TaraStore.supabase && window.TaraStore.supabase.auth) {
          try {
            await window.TaraStore.supabase.auth.signOut();
          } catch (e) {
            console.warn("Supabase sign out notice:", e);
          }
        }
        this.isAdminLoggedIn = false;
        this.catalogSelection.clear();
        this.catalogPage = 1;
        this.renderInventoryList();
        localStorage.removeItem("tara_admin_authenticated");
        this.currentCustomer = null;
        localStorage.removeItem("tara_active_customer");
        this.checkSession();
        window.TaraApp?.selectTab('home');
        window.TaraApp?.showToast("You have signed out. All inventory updates are safely stored!", "info");
      });
    });
  }

  /* --- INVENTORY LIST & STATUS FILTERING --- */
  filterByStatus(status) {
    if (this.catalogBusy) return;
    this.activeStatusFilter = status;
    ["all", "Available", "Sold", "Hidden", "Sale"].forEach(k => {
      const cardId = k === "Sold Out" || k === "Sold" ? "stat-card-Sold" : `stat-card-${k}`;
      const card = document.getElementById(cardId);
      if (card) {
        const isMatch = (status === "all" && k === "all") || (status === k) || (status === "Sold Out" && (k === "Sold" || k === "Sold Out"));
        if (isMatch) {
          card.classList.add("ring-2", "ring-ocean", "bg-ocean/5");
        } else {
          card.classList.remove("ring-2", "ring-ocean", "bg-ocean/5");
        }
      }
    });
    this.renderInventoryList();
  }

  bindCatalogActions() {
    const get = id => document.getElementById(id);
    if (!get("catalog-selection")) return;
    const dialog = get("catalog-bulk-edit");
    const form = get("catalog-bulk-form");

    get("catalog-select-page").onchange = event => {
      this.selectCatalogItems(this.catalogOnPage, event.target.checked);
    };
    get("catalog-select-results").onclick = () => this.selectCatalogItems(this.catalogMatches, true);
    get("catalog-clear-selection").onclick = () => this.selectCatalogItems(this.catalogMatches, false);
    for (const button of document.querySelectorAll("[data-change-catalog-page]")) {
      button.onclick = () => this.goToCatalogPage(Number(button.dataset.changeCatalogPage));
    }
    get("catalog-delete-selected").onclick = () => this.requestCatalogDelete([...this.catalogSelection]);
    get("catalog-edit-selected").onclick = () => {
      const ids = [...this.catalogSelection];
      if (ids.length === 1) {
        this.openEditModal(ids[0]);
      } else if (ids.length > 1) {
        form.reset();
        get("catalog-bulk-title").textContent = `Edit ${ids.length} items`;
        get("catalog-bulk-result").textContent = "";
        dialog.showModal();
      }
    };
    get("catalog-bulk-cancel").onclick = () => dialog.close();
    dialog.addEventListener("cancel", event => {
      if (this.catalogBusy) event.preventDefault();
    });
    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (this.catalogBusy) return;
      const values = new FormData(form);
      const changes = {};
      if (values.get("price") !== "") changes.price = Number(values.get("price"));
      if (values.get("status")) changes.status = values.get("status");
      if (values.get("featured")) changes.featured = values.get("featured") === "yes";
      const result = get("catalog-bulk-result");
      if (!Object.keys(changes).length) {
        result.textContent = "Choose at least one field to update.";
        return;
      }
      const ids = [...this.catalogSelection];
      result.textContent = `Saving ${ids.length} items…`;
      const confirmed = await this.applyCatalogChanges(ids, changes);
      if (confirmed.size === ids.length) {
        dialog.close();
        get("catalog-action-result").focus();
      } else {
        const remaining = this.catalogSelection.size;
        get("catalog-bulk-title").textContent = `Edit ${remaining} remaining ${remaining === 1 ? "item" : "items"}`;
        result.textContent = get("catalog-action-result").textContent;
        get("catalog-bulk-save").focus();
      }
    });
  }

  goToCatalogPage(delta) {
    this.catalogPage += delta;
    this.renderInventoryList();
    const heading = document.getElementById("catalog-manager-title");
    heading?.focus();
    heading?.scrollIntoView({ block: "start" });
  }

  selectCatalogItems(products, checked) {
    for (const product of products) {
      if (checked) this.catalogSelection.add(product.id);
      else this.catalogSelection.delete(product.id);
    }
    document.getElementById("catalog-action-result").textContent = "";
    this.updateCatalogControls();
  }

  updateCatalogControls() {
    const get = id => document.getElementById(id);
    const pageCheck = get("catalog-select-page");
    if (!pageCheck) return;
    const selected = this.catalogSelection;
    const onPage = this.catalogOnPage;
    const matches = this.catalogMatches.length;
    const selectedOnPage = onPage.filter(product => selected.has(product.id)).length;
    const pages = Math.ceil(matches / CATALOG_PAGE_SIZE);
    get("catalog-selected-count").textContent = `${selected.size} selected`;

    pageCheck.checked = onPage.length > 0 && selectedOnPage === onPage.length;
    pageCheck.indeterminate = selectedOnPage > 0 && !pageCheck.checked;
    pageCheck.disabled = this.catalogBusy || !onPage.length;
    const selectResults = get("catalog-select-results");
    selectResults.hidden = matches <= onPage.length || !pageCheck.checked || selected.size === matches;
    selectResults.textContent = `Select all ${matches} matching items`;
    const clear = get("catalog-clear-selection");
    clear.hidden = !selected.size;
    selectResults.disabled = clear.disabled = this.catalogBusy;
    get("catalog-edit-selected").disabled = get("catalog-delete-selected").disabled = this.catalogBusy || !selected.size;
    for (const id of ["admin-search-catalog", "admin-category-filter", "admin-status-filter", "admin-clear-filters"]) {
      const control = get(id);
      if (control) control.disabled = this.catalogBusy;
    }
    for (const control of get("catalog-bulk-form").elements) control.disabled = this.catalogBusy;

    for (const nav of document.querySelectorAll("[data-catalog-pages]")) {
      nav.hidden = pages <= 1;
      nav.querySelector('[data-change-catalog-page="-1"]').disabled = this.catalogBusy || this.catalogPage <= 1;
      nav.querySelector('[data-change-catalog-page="1"]').disabled = this.catalogBusy || this.catalogPage >= pages;
      nav.querySelector("[data-catalog-page-number]").textContent = `Page ${this.catalogPage} of ${Math.max(pages, 1)}`;
    }
    for (const checkbox of get("admin-product-list").querySelectorAll("[data-catalog-check]")) {
      checkbox.checked = selected.has(checkbox.value);
      checkbox.disabled = this.catalogBusy;
    }
    for (const button of get("admin-product-list").querySelectorAll("button")) button.disabled = this.catalogBusy;
  }

  async applyCatalogChanges(ids, changes) {
    const result = document.getElementById("catalog-action-result");
    this.catalogBusy = true;
    this.updateCatalogControls();
    result.textContent = changes ? "Saving changes…" : "Deleting items…";
    let confirmed = new Set();
    try {
      confirmed = await window.TaraStore.changeProducts(ids, changes);
      for (const id of confirmed) this.catalogSelection.delete(id);
    } catch (error) {
      console.warn("Catalog changes could not be confirmed:", error.message);
    } finally {
      this.catalogBusy = false;
      this.renderInventoryList();
      const remaining = ids.length - confirmed.size;
      const done = changes ? "updated" : "deleted";
      result.textContent = remaining
        ? `${confirmed.size} ${done}. ${remaining} could not be confirmed. Refresh the catalog and review those items before trying again.`
        : `${confirmed.size} ${confirmed.size === 1 ? "item" : "items"} ${done}.`;
    }
    return confirmed;
  }

  async requestCatalogDelete(ids, productName) {
    if (!ids.length || this.catalogBusy) return;
    const description = productName ? `“${productName}”` : `${ids.length} selected ${ids.length === 1 ? "item" : "items"}`;
    if (!confirm(`Permanently delete ${description}? This removes the selected items from the store.`)) return;
    await this.applyCatalogChanges(ids);
    document.getElementById("catalog-action-result").focus();
  }

  renderInventoryList() {
    const list = document.getElementById("admin-product-list");
    if (!list || !window.TaraStore) return;

    const products = window.TaraStore.data?.products || [];
    list.innerHTML = "";

    let total = products.length;
    let avail = 0;
    let sold = 0;
    let hidden = 0;
    let sale = 0;
    let grossSales = 0;

    products.forEach(prod => {
      if (prod.status === "Available") avail++;
      else if (prod.status === "Sold Out") sold++;
      else if (prod.status === "Hidden") hidden++;
      if (window.TaraPricing.quote(prod).active) sale++;

      grossSales += listedSales(prod).value;
    });

    const searchQuery = document.getElementById("admin-search-catalog")?.value.trim().toLowerCase() || "";
    const statusFilter = this.activeStatusFilter === "Sold" ? "Sold Out" : this.activeStatusFilter || "all";
    const categoryFilter=document.getElementById("admin-category-filter")?.value||"all";
    const filterKey = JSON.stringify([searchQuery, statusFilter, categoryFilter]);
    if (this.catalogFilterKey !== filterKey) {
      this.catalogFilterKey = filterKey;
      this.catalogPage = 1;
      this.catalogSelection.clear();
      const result = document.getElementById("catalog-action-result");
      if (result) result.textContent = "";
    }
    let visibleProducts = products.filter(p => {
      const matchesSearch = !searchQuery || (p.name || "").toLowerCase().includes(searchQuery) || (p.category && p.category.toLowerCase().includes(searchQuery));
      const matchesStatus = statusFilter === "all" || (statusFilter === "Sale" ? window.TaraPricing.quote(p).active : statusFilter === "Available" ? window.TaraPricing.available(p) : statusFilter === "Sold Out" ? p.status!=="Hidden"&&!window.TaraPricing.available(p) : p.status === statusFilter);
      const matchesCategory=categoryFilter==="all"||p.category===categoryFilter||(categoryFilter==="stones"&&["gemstones","charms","charms_grid","natural-stones"].includes(p.category));
      return matchesSearch && matchesStatus && matchesCategory;
    });

    // Ensure NEW items and recently added items are always displayed at the very top
    visibleProducts = visibleProducts.sort((a, b) => {
      const aNew = (a.badge === "NEW" || a.isNew === true) ? 1 : 0;
      const bNew = (b.badge === "NEW" || b.isNew === true) ? 1 : 0;
      if (aNew !== bNew) return bNew - aNew;
      const aTime = typeof a.createdAt === "number" ? a.createdAt : (Date.parse(a.createdAt) || 0);
      const bTime = typeof b.createdAt === "number" ? b.createdAt : (Date.parse(b.createdAt) || 0);
      return bTime - aTime;
    });

    this.catalogMatches = visibleProducts;
    const presentIds = new Set(visibleProducts.map(product => product.id));
    for (const id of this.catalogSelection) {
      if (!presentIds.has(id)) this.catalogSelection.delete(id);
    }
    const pages = Math.max(1, Math.ceil(visibleProducts.length / CATALOG_PAGE_SIZE));
    this.catalogPage = Math.min(this.catalogPage, pages);
    const offset = (this.catalogPage - 1) * CATALOG_PAGE_SIZE;
    this.catalogOnPage = visibleProducts.slice(offset, offset + CATALOG_PAGE_SIZE);
    const count = document.getElementById("admin-filter-count");
    if (count) count.textContent = visibleProducts.length
      ? `Showing ${offset + 1}–${offset + this.catalogOnPage.length} of ${visibleProducts.length} matching items · ${products.length} total`
      : `No matching items · ${products.length} total`;
    if (!visibleProducts.length) {
      list.innerHTML = '<p class="catalog-empty">No catalog items match your search or filters.</p>';
    }

    this.catalogOnPage.forEach(prod => {

      const row = document.createElement("div");
      row.className = "flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-white rounded-xl border border-stone/25 shadow-sm gap-3 transition-all hover:border-ocean/40";

      const thumb = adminMediaUrl(prod.images?.[0], true) || "assets/brand/logo.jpg";
      const saleQuote = window.TaraPricing.quote(prod);
      const availability = prod.status === "Hidden" ? "Hidden" : window.TaraPricing.available(prod) ? "Available" : "Sold Out";
      const badgeColor = {
        Available: "bg-green-100 text-green-800 border-green-300",
        "Sold Out": "bg-red-100 text-red-800 border-red-300",
        Hidden: "bg-gray-100 text-gray-800 border-gray-300"
      }[availability];

      const sectionLabel = (prod.category === "personalized" ? "Custom" : (prod.category || "")) + (prod.featured ? " + Featured ⭐" : "");
      const formattedPrice = (parseFloat(prod.price) || 0).toLocaleString();

      row.innerHTML = `
        <div class="flex items-start sm:items-center space-x-3.5 min-w-0 flex-1">
          <label class="catalog-row-check"><input type="checkbox" data-catalog-check aria-label="Select ${adminText(prod.name || 'item')}"></label>
          <img src="${adminText(thumb)}" alt="" loading="lazy" class="w-14 h-14 rounded-xl object-cover border border-stone/30 flex-shrink-0">
          <div class="min-w-0 flex-1">
            <div class="catalog-item-heading flex items-center justify-between gap-2">
              <h4 class="font-serif font-bold text-base text-charcoal">${adminText(prod.name || 'Unnamed Item')}</h4>
              <span class="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border flex-shrink-0 ${badgeColor}">${availability}</span>
            </div>
            <div class="flex flex-wrap items-center gap-2 mt-1.5">
              <span class="text-sm font-extrabold text-ocean">₱${formattedPrice}</span>
              ${saleQuote.active ? `<span class="text-[10px] bg-rust text-white border border-rust/30 px-2 py-0.5 rounded font-extrabold">${saleQuote.discount}% off</span>` : ""}
              <span class="text-[10px] bg-sand/80 px-2 py-0.5 rounded text-charcoal font-bold truncate">${adminText(sectionLabel)}</span>
              ${Number(prod.stockQty) > 0 ? `<span class="text-[10px] bg-green-100 text-green-800 border border-green-300 px-2 py-0.5 rounded font-extrabold">Qty: ${Number(prod.stockQty)}</span>` : ""}
            </div>
          </div>
        </div>
        <div class="flex items-center justify-between sm:justify-end gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-stone/15 flex-shrink-0">
          <div class="flex items-center bg-sand/60 border border-stone/30 rounded-lg px-2 py-1 text-xs font-bold text-charcoal shadow-sm" title="Quickly adjust sold count">
            <button type="button" data-sold-down aria-label="Decrease sold count" class="w-6 h-6 rounded hover:bg-stone/20 text-charcoal flex items-center justify-center font-extrabold text-sm cursor-pointer">−</button>
            <span class="px-2.5 text-xs text-rust font-extrabold whitespace-nowrap">${listedSales(prod).quantity} Sold</span>
            <button type="button" data-sold-up aria-label="Increase sold count" class="w-6 h-6 rounded hover:bg-stone/20 text-charcoal flex items-center justify-center font-extrabold text-sm cursor-pointer">+</button>
          </div>
          <div class="flex items-center gap-2">
            <button type="button" data-edit-product class="px-4 py-2 bg-charcoal hover:bg-ocean text-white rounded-lg text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shadow-sm">
              Edit
            </button>
            <button type="button" data-delete-product class="text-red-500 hover:text-red-700 p-2 rounded-lg cursor-pointer transition-colors border border-red-200 hover:border-red-400 bg-red-50/50" aria-label="Delete ${adminText(prod.name || 'item')}">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
            </button>
          </div>
        </div>
      `;
      const checkbox = row.querySelector("[data-catalog-check]");
      checkbox.value = prod.id;
      checkbox.onchange = () => this.selectCatalogItems([prod], checkbox.checked);
      row.querySelector("img").addEventListener("error", event => {
        event.target.src = "assets/brand/logo.jpg";
      }, { once: true });
      row.querySelector("[data-sold-down]").onclick = () => this.adjustSoldCount(prod.id, -1);
      row.querySelector("[data-sold-up]").onclick = () => this.adjustSoldCount(prod.id, 1);
      row.querySelector("[data-edit-product]").onclick = () => this.openEditModal(prod.id);
      row.querySelector("[data-delete-product]").onclick = () => this.deleteProduct(prod.id);
      list.appendChild(row);
    });
    this.updateCatalogControls();

    const elTotal = document.getElementById("stat-total");
    const elAvail = document.getElementById("stat-available");
    const elSold = document.getElementById("stat-sold");
    const elHidden = document.getElementById("stat-hidden");
    const elSale = document.getElementById("stat-sale");
    const elGross = document.getElementById("stat-gross-sales");

    if (elTotal) elTotal.textContent = total;
    if (elAvail) elAvail.textContent = avail;
    if (elSold) elSold.textContent = sold;
    if (elHidden) elHidden.textContent = hidden;
    if (elSale) elSale.textContent = sale;
    if (elGross) elGross.textContent = `₱ ${grossSales.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
  }

  async adjustSoldCount(id, delta) {
    const p = window.TaraStore?.getProductById(id);
    if (!p) return;
    const current = parseInt(p.soldCount || 0, 10);
    const updated = Math.max(0, current + delta);
    const result=await window.TaraStore.saveProductToCloud({...p,soldCount:updated});
    if(!result?.ok)return;
    p.soldCount=updated;window.TaraStore.saveData();
    window.TaraApp?.showToast(`🏷️ "${p.name}" marked as ${updated} sold!`, "success");
  }

  async toggleStatus(productId) {
    const product = window.TaraStore.getProductById(productId);
    if (!product) return;
    const next={...product};
    const statuses = ["Available", "Sold Out", "Hidden"];
    const currentIdx = statuses.indexOf(product.status || "Available");
    const nextIdx = (currentIdx + 1) % statuses.length;
    next.status = statuses[nextIdx];
    if (next.status === "Sold Out") {
      next.badge = "SOLD OUT";
    } else if (next.badge === "SOLD OUT" && next.status !== "Sold Out") {
      next.badge = "NEW";
    }
    const result=await window.TaraStore.saveProductToCloud(next);if(!result?.ok)return;
    Object.assign(product,next);window.TaraStore.saveData();
    window.TaraApp?.showToast(`Updated "${product.name}" to ${product.status}`, "info");
  }

  deleteProduct(productId) {
    const product = window.TaraStore.getProductById(productId);
    if (product) return this.requestCatalogDelete([productId], product.name);
  }

  /* --- PRODUCT FORM & EXPLICIT FEATURED OPTIONS --- */
  /* --- PRODUCT FORM & EXPLICIT FEATURED OPTIONS --- */
  bindProductForm() {
    const openAddBtn = document.getElementById("admin-open-add-modal-btn");
    const saveBtn = document.getElementById("admin-save-product-btn");
    const fileInput = document.getElementById("admin-file-upload");
    const exportBtn = document.getElementById("admin-export-github-btn");
    const importInput = document.getElementById("admin-import-json");
    const searchCat = document.getElementById("admin-search-catalog");
    const catSelect = document.getElementById("form-prod-cat");

    if (openAddBtn) openAddBtn.addEventListener("click", () => this.openAddModal());
    if (saveBtn) saveBtn.addEventListener("click", () => this.saveProductFromForm());
    if (exportBtn) exportBtn.addEventListener("click", () => this.openExportModal());
    if (fileInput) fileInput.addEventListener("change", (e) => this.handleMobilePhotoUpload(e));
    if (importInput) importInput.addEventListener("change", (e) => this.importDraftJsonFile(e));
    if (searchCat) searchCat.addEventListener("input", () => this.renderInventoryList());
    if (catSelect) catSelect.addEventListener("change", () => this.updateSizeSectionVisibility());

    const statusSelect = document.getElementById("form-prod-status");
    if (statusSelect) {
      statusSelect.addEventListener("change", () => {
        const badgeInput = document.getElementById("form-prod-badge");
        if (badgeInput && statusSelect.value === "Sold Out") {
          badgeInput.value = "SOLD OUT";
        } else if (badgeInput && badgeInput.value.toUpperCase() === "SOLD OUT" && statusSelect.value !== "Sold Out") {
          badgeInput.value = "NEW";
        }
        this.saveUnfinishedDraft();
      });
    }
  }

  updateSizeSectionVisibility() {
    const wrapper = document.getElementById("form-prod-sizes-wrapper");
    const stonesWrapper = document.getElementById("form-prod-stones-wrapper");
    const catVal = document.getElementById("form-prod-cat")?.value || "";
    const isBracelet = catVal.startsWith("bracelets") || catVal.startsWith("personalized");
    for (const category of ["rings", "necklaces"]) {
      document.getElementById(`form-prod-${category}-wrapper`).classList.toggle("hidden", catVal.replace("-featured", "") !== category);
    }
    if (wrapper) {
      if (isBracelet) wrapper.classList.remove("hidden");
      else wrapper.classList.add("hidden");
    }
    if (stonesWrapper) {
      if (isBracelet) stonesWrapper.classList.remove("hidden");
      else stonesWrapper.classList.add("hidden");
    }
  }

  renderWristSizeSelector() {
    const container = document.getElementById("form-prod-sizes-container");
    if (!container) return;
    container.innerHTML = "";
    const standardSizes = ["14cm", "15cm", "16cm", "17cm", "18cm", "19cm", "20cm"];
    if (!this.selectedWristSizes) this.selectedWristSizes = [...standardSizes];

    standardSizes.forEach(size => {
      const isSelected = this.selectedWristSizes.includes(size);
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = `px-3 py-1.5 rounded-lg text-xs font-extrabold uppercase border transition-all cursor-pointer ${
        isSelected ? "bg-green-100 text-green-800 border-green-400 shadow-sm" : "bg-red-50 text-red-700/60 border-red-200 line-through"
      }`;
      chip.textContent = isSelected ? `${size} 🟢` : `${size} 🚫`;
      chip.onclick = () => this.toggleWristSize(size);
      container.appendChild(chip);
    });
  }

  toggleWristSize(size) {
    if (!this.selectedWristSizes) this.selectedWristSizes = [];
    const idx = this.selectedWristSizes.indexOf(size);
    if (idx > -1) {
      this.selectedWristSizes.splice(idx, 1);
    } else {
      this.selectedWristSizes.push(size);
    }
    this.renderWristSizeSelector();
    this.saveUnfinishedDraft();
  }

  renderStoneSizeSelector() {
    const container = document.getElementById("form-prod-stones-container");
    if (!container) return;
    container.innerHTML = "";
    const standardStones = ["6mm", "6mm+", "7mm+", "8mm", "8mm+", "9mm+", "10mm", "10mm+", "11mm", "11mm+", "12mm", "12mm+", "13mm", "13mm+", "14mm", "14mm+", "Other Sizes"];
    if (!this.selectedStoneSizes) this.selectedStoneSizes = [];

    standardStones.forEach(size => {
      const isSelected = this.selectedStoneSizes.includes(size);
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = `px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
        isSelected ? "bg-ocean text-white border-ocean shadow-sm font-extrabold" : "bg-white text-charcoal border-stone/40 hover:border-ocean"
      }`;
      chip.textContent = isSelected ? `💎 ${size}` : size;
      chip.onclick = () => this.toggleStoneSize(size);
      container.appendChild(chip);
    });
  }

  toggleStoneSize(size) {
    if (!this.selectedStoneSizes) this.selectedStoneSizes = [];
    const idx = this.selectedStoneSizes.indexOf(size);
    if (idx > -1) {
      this.selectedStoneSizes.splice(idx, 1);
    } else {
      this.selectedStoneSizes.push(size);
    }
    this.renderStoneSizeSelector();
    this.saveUnfinishedDraft();
  }

  compressImage(file, callback) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = async () => {
        const maxW = 1200; // Crisp Full HD e-commerce standard
        const maxH = 1200;
        let w = img.width;
        let h = img.height;
        if (w > h) {
          if (w > maxW) { h = Math.round(h * maxW / w); w = maxW; }
        } else {
          if (h > maxH) { w = Math.round(w * maxH / h); h = maxH; }
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);

        // Upload directly to Supabase Storage 'media' bucket if connected
        if (window.TaraStore && window.TaraStore.supabase) {
          try {
            canvas.toBlob(async (blob) => {
              if (blob) {
                const cleanName = file.name ? file.name.toLowerCase().replace(/[^a-z0-9.]+/g, "_") : "photo.jpg";
                const fileName = `hd_${Date.now()}_${Math.random().toString(36).substr(2, 5)}_${cleanName}`;
                window.TaraApp?.showToast("☁️ Uploading HD photo to Supabase Cloud...", "info");
                const { data, error } = await window.TaraStore.supabase.storage
                  .from("media")
                  .upload(fileName, blob, { contentType: "image/jpeg", cacheControl: "3600", upsert: true });

                if (!error && data) {
                  const { data: publicUrlData } = window.TaraStore.supabase.storage
                    .from("media")
                    .getPublicUrl(fileName);
                  if (publicUrlData && publicUrlData.publicUrl) {
                    window.TaraApp?.showToast("✨ HD Photo uploaded successfully!", "success");
                    callback(publicUrlData.publicUrl);
                    return;
                  }
                } else {
                  console.warn("Supabase upload failed, falling back to data URL:", error?.message);
                }
              }
              callback(canvas.toDataURL("image/jpeg", 0.85));
            }, "image/jpeg", 0.85);
            return;
          } catch (cloudErr) {
            console.warn("Cloud media upload exception:", cloudErr);
          }
        }

        const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
        callback(dataUrl);
      };
      img.onerror = () => callback(e.target.result);
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  handleMobilePhotoUpload(event) {
    const files = event.target.files;
    if (!files || files.length === 0) return;
    if (!this.uploadedImages) this.uploadedImages = [];

    Array.from(files).forEach(file => {
      if (file.size > 25 * 1024 * 1024) {
        alert(`Image "${file.name}" exceeds 25MB limit!`);
        return;
      }
      this.compressImage(file, (compressedDataUrl) => {
        this.uploadedImages.push(compressedDataUrl);
        this.renderMultiImagePreview();
        this.saveUnfinishedDraft();
      });
    });
  }

  addPhotoFromUrl() {
    const input = document.getElementById("form-prod-img-url");
    const val = input?.value.trim();
    if (!val) {
      alert("⚠️ Please paste an image URL first!");
      return;
    }
    if (!this.uploadedImages) this.uploadedImages = [];
    this.uploadedImages.push(val);
    input.value = "";
    this.renderMultiImagePreview();
    this.saveUnfinishedDraft();
  }

  removePhoto(index) {
    if (!this.uploadedImages || !this.uploadedImages[index]) return;
    this.uploadedImages.splice(index, 1);
    this.renderMultiImagePreview();
    this.saveUnfinishedDraft();
  }

  renderMultiImagePreview() {
    const container = document.getElementById("admin-image-preview-container");
    const grid = document.getElementById("admin-multi-image-preview");
    if (!container || !grid) return;

    grid.innerHTML = "";
    if (!this.uploadedImages || this.uploadedImages.length === 0) {
      container.classList.add("hidden");
      return;
    }

    container.classList.remove("hidden");
    this.uploadedImages.forEach((src, idx) => {
      const thumbBox = document.createElement("div");
      thumbBox.className = "relative group aspect-square rounded-xl overflow-hidden border-2 bg-white shadow-sm flex flex-col justify-between " + (idx === 0 ? "border-green-600 shadow-md" : "border-stone/30");
      thumbBox.setAttribute("draggable", "true");
      thumbBox.ondragstart = (e) => { e.dataTransfer.setData("text/plain", idx.toString()); };
      thumbBox.ondragover = (e) => { e.preventDefault(); };
      thumbBox.ondrop = (e) => {
        e.preventDefault();
        const fromIdx = parseInt(e.dataTransfer.getData("text/plain"), 10);
        if (!isNaN(fromIdx)) this.movePhoto(fromIdx, idx);
      };

      const coverTag = idx === 0 ? `<span class="absolute top-1.5 left-1.5 bg-green-600 text-white text-[9px] font-extrabold px-2 py-0.5 rounded shadow z-10">⭐ #1 COVER</span>` : "";

      thumbBox.innerHTML = `
        <img src="${src}" class="w-full h-full object-cover absolute inset-0">
        ${coverTag}
        <button type="button" onclick="window.TaraAdmin.removePhoto(${idx})" class="absolute top-1.5 right-1.5 bg-red-600/95 text-white w-6 h-6 rounded-full text-xs font-extrabold flex items-center justify-center hover:bg-red-700 shadow-md cursor-pointer z-10" title="Delete Photo">✕</button>
        <div class="absolute bottom-0 inset-x-0 bg-charcoal/85 py-1 px-1 flex items-center justify-between gap-1 z-10 backdrop-blur-xs">
          <button type="button" ${idx === 0 ? "disabled class='opacity-20 pointer-events-none px-2 py-0.5 text-[11px] text-white'" : `onclick="window.TaraAdmin.movePhoto(${idx}, ${idx-1})" class="px-2 py-0.5 bg-white/20 hover:bg-ocean text-white rounded text-[11px] font-extrabold cursor-pointer"`} title="Move Left / Towards Front">⬅️</button>
          <span class="text-[10px] font-bold text-sand">${idx + 1} of ${this.uploadedImages.length}</span>
          <button type="button" ${idx === this.uploadedImages.length - 1 ? "disabled class='opacity-20 pointer-events-none px-2 py-0.5 text-[11px] text-white'" : `onclick="window.TaraAdmin.movePhoto(${idx}, ${idx+1})" class="px-2 py-0.5 bg-white/20 hover:bg-ocean text-white rounded text-[11px] font-extrabold cursor-pointer"`} title="Move Right">➡️</button>
        </div>
      `;
      grid.appendChild(thumbBox);
    });
  }

  movePhoto(fromIdx, toIdx) {
    if (!this.uploadedImages || fromIdx < 0 || toIdx < 0 || fromIdx >= this.uploadedImages.length || toIdx >= this.uploadedImages.length) return;
    const item = this.uploadedImages.splice(fromIdx, 1)[0];
    this.uploadedImages.splice(toIdx, 0, item);
    this.renderMultiImagePreview();
    this.saveUnfinishedDraft();
  }

  openAddModal() {
    this.editingProductId = null;
    this.uploadedImages = [];
    document.getElementById("form-prod-rings").value = "";
    document.getElementById("form-prod-necklaces").value = "";
    this.selectedWristSizes = ["14cm", "15cm", "16cm", "17cm", "18cm", "19cm", "20cm"];
    this.selectedStoneSizes = [];
    document.getElementById("admin-modal-title").innerHTML = `
      <span>Add New Product</span>
      <button onclick="window.TaraAdmin.clearUnfinishedDraft()" class="ml-3 text-[10px] bg-red-100 text-red-700 px-2 py-0.5 rounded border border-red-300 font-bold uppercase hover:bg-red-200 cursor-pointer" title="Wipe draft text and start clean">🗑️ Clear Draft</button>
    `;
    
    const savedDraftStr = localStorage.getItem(ADMIN_DRAFT_KEY);
    if (savedDraftStr) {
      try {
        const d = JSON.parse(savedDraftStr);
        document.getElementById("form-prod-name").value = d.name || "";
        document.getElementById("form-prod-price").value = d.price || "";
        if (document.getElementById("form-prod-sale-pct")) document.getElementById("form-prod-sale-pct").value = d.salePct || "";
        if (document.getElementById("form-prod-sale-until")) document.getElementById("form-prod-sale-until").value = d.saleUntil || "";
        document.getElementById("form-prod-cat").value = d.cat || "bracelets-featured";
        document.getElementById("form-prod-status").value = d.status || "Available";
        document.getElementById("form-prod-badge").value = d.badge || "NEW";
        if (document.getElementById("form-prod-qty")) document.getElementById("form-prod-qty").value = d.qty || "";
        if (document.getElementById("form-prod-sold")) document.getElementById("form-prod-sold").value = d.sold || "";
        document.getElementById("form-prod-img-url").value = d.url || "";
        document.getElementById("form-prod-desc").value = d.desc || "";
        if (d.images && Array.isArray(d.images)) {
          this.uploadedImages = d.images;
        } else if (d.imgBase64) {
          this.uploadedImages = [d.imgBase64];
        }
        document.getElementById("form-prod-rings").value = d.ringSizes || "";
        document.getElementById("form-prod-necklaces").value = d.necklaceLengths || "";
        if (d.sizes && Array.isArray(d.sizes)) {
          this.selectedWristSizes = d.sizes;
        }
        if (d.stoneSizes && Array.isArray(d.stoneSizes)) {
          this.selectedStoneSizes = d.stoneSizes;
        }
        window.TaraApp?.showToast("✨ Restored your unfinished draft!", "info");
      } catch (err) {
        localStorage.removeItem(ADMIN_DRAFT_KEY);
      }
    } else {
      document.getElementById("form-prod-name").value = "";
      document.getElementById("form-prod-price").value = "";
      if (document.getElementById("form-prod-sale-pct")) document.getElementById("form-prod-sale-pct").value = "";
      if (document.getElementById("form-prod-sale-until")) document.getElementById("form-prod-sale-until").value = "";
      document.getElementById("form-prod-cat").value = "bracelets-featured";
      document.getElementById("form-prod-status").value = "Available";
      document.getElementById("form-prod-badge").value = "NEW";
      if (document.getElementById("form-prod-qty")) document.getElementById("form-prod-qty").value = "";
      if (document.getElementById("form-prod-sold")) document.getElementById("form-prod-sold").value = "";
      document.getElementById("form-prod-img-url").value = "";
      document.getElementById("form-prod-desc").value = "";
    }

    this.updateSalePricePreview();
    this.renderMultiImagePreview();
    this.renderWristSizeSelector();
    this.renderStoneSizeSelector();
    this.updateSizeSectionVisibility();

    const modal = document.getElementById("admin-edit-modal");
    if (modal) {
      modal.style.removeProperty("display");
      modal.classList.remove("hidden");
      modal.classList.add("flex");
      document.body.style.overflow = "hidden";
    }
  }

  openEditModal(productId) {
    const p = window.TaraStore.getProductById(productId);
    if (!p) return;

    this.editingProductId = p.id;
    this.uploadedImages = [...(p.images || [])];
    const jewelrySizes = ["rings", "necklaces"].includes(p.category);
    for (const category of ["rings", "necklaces"]) {
      document.getElementById(`form-prod-${category}`).value = p.category === category && Array.isArray(p.sizes) ? p.sizes.join(", ") : "";
    }
    this.selectedWristSizes = [...((!jewelrySizes && p.sizes) || ["14cm", "15cm", "16cm", "17cm", "18cm", "19cm", "20cm"])];
    this.selectedStoneSizes = [...(p.stoneSizes || [])];
    
    document.getElementById("admin-modal-title").textContent = `Edit: ${p.name}`;
    document.getElementById("form-prod-name").value = p.name;
    document.getElementById("form-prod-price").value = p.price;
    if (document.getElementById("form-prod-sale-pct")) document.getElementById("form-prod-sale-pct").value = p.salePercentage || "";
    if (document.getElementById("form-prod-sale-until")) document.getElementById("form-prod-sale-until").value = p.saleUntil || "";
    
    let catVal = p.category;
    if (p.featured === true) catVal += "-featured";
    const catSelect = document.getElementById("form-prod-cat");
    if (catSelect) catSelect.value = catVal;

    document.getElementById("form-prod-status").value = p.status;
    document.getElementById("form-prod-badge").value = p.badge || (p.status === "Sold Out" ? "SOLD OUT" : "");
    if (document.getElementById("form-prod-qty")) document.getElementById("form-prod-qty").value = p.stockQty || "";
    if (document.getElementById("form-prod-sold")) document.getElementById("form-prod-sold").value = p.soldCount || "";
    document.getElementById("form-prod-img-url").value = "";
    document.getElementById("form-prod-desc").value = p.description || "";

    this.updateSalePricePreview();
    this.renderMultiImagePreview();
    this.renderWristSizeSelector();
    this.renderStoneSizeSelector();
    this.updateSizeSectionVisibility();

    this.originalProductFields = this.readProductForm();
    const modal = document.getElementById("admin-edit-modal");
    if (modal) {
      modal.style.removeProperty("display");
      modal.classList.remove("hidden");
      modal.classList.add("flex");
      document.body.style.overflow = "hidden";
    }
  }

  closeProductModal() {
    if (this.isSaving) return;
    const modal = document.getElementById("admin-edit-modal");
    if (modal) {
      modal.style.setProperty("display", "none", "important");
      modal.classList.add("hidden");
      modal.classList.remove("flex");
      document.body.style.overflow = "";
    }
    this.isSaving = false;
    const saveBtn = document.getElementById("admin-save-product-btn");
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.innerText = "Save Product";
    }
  }

  readProductForm() {
    const field = id => document.getElementById(`form-prod-${id}`)?.value.trim() || "";
    const categoryOption = field("cat") || "bracelets-featured";
    const category = categoryOption.replace("-featured", "");
    const jewelrySizes = ["rings", "necklaces"].includes(category);
    const sizes = jewelrySizes
      ? [...new Set(field(category).split(",").map(value => value.trim()).filter(Boolean))]
      : [...(this.selectedWristSizes || ["14cm", "15cm", "16cm", "17cm", "18cm", "19cm", "20cm"])];
    const status = field("status") || "Available";
    return {
      name: field("name"),
      price: Number.parseFloat(field("price")),
      salePercentage: Number.parseFloat(field("sale-pct")) || 0,
      saleUntil: field("sale-until"),
      category,
      featured: categoryOption.endsWith("-featured"),
      isCustomBase: category === "personalized",
      status,
      badge: status === "Sold Out" ? "SOLD OUT" : field("badge"),
      stockQty: Number.parseInt(field("qty"), 10) || 0,
      soldCount: Number.parseInt(field("sold"), 10) || 0,
      description: field("desc"),
      images: this.uploadedImages?.length ? [...this.uploadedImages] : ["assets/brand/logo.jpg"],
      sizes,
      stoneSizes: jewelrySizes ? [] : [...(this.selectedStoneSizes || [])]
    };
  }

  async saveProductFromForm() {
    if (this.isSaving) return;
    const fields = this.readProductForm();
    const { name, price } = fields;
    if (!name || !Number.isFinite(price) || price < 0) {
      alert("Enter a product name and a valid price in pesos.");
      return;
    }

    let saved=false;
    this.isSaving = true;
    const saveBtn = document.getElementById("admin-save-product-btn");
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerText = "Saving...";
    }

    const store = window.TaraStore;

    try {
      if (this.editingProductId) {
        const existing = store.getProductById(this.editingProductId);
        if (!existing) throw new Error("The product was removed.");
        const changes = Object.fromEntries(Object.entries(fields).filter(([key, value]) =>
          JSON.stringify(value) !== JSON.stringify(this.originalProductFields?.[key])));
        if (!Object.keys(changes).length) {
          saved = true;
          return;
        }
        const confirmed = await store.changeProducts([existing.id], changes);
        if (!confirmed.has(existing.id)) throw new Error("The update could not be confirmed.");
      } else {
        const newProduct = {
          ...fields,
          id: store.generateCleanId(name),
          badge: fields.badge || "NEW",
          isNew: true,
          createdAt: Date.now()
        };
        const result = await store.saveProductToCloud(newProduct);
        if (!result?.ok) throw result?.error || new Error("Save failed.");
        store.data.products.unshift(newProduct);
        store.saveData();
      }
      saved=true;
      localStorage.removeItem(ADMIN_DRAFT_KEY);

      window.TaraApp?.showToast(`Saved “${name}” to your store.`, "success");
    } catch (err) {
      console.error("Error saving product:", err);
      alert("Not saved to the store. Your form is still open. Check your connection and sign-in, then try Save Product again.");
    } finally {
      this.isSaving = false;
      const saveBtn = document.getElementById("admin-save-product-btn");
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerText = "Save Product";
      }
      if(saved)this.closeProductModal();
      this.renderInventoryList();
    }
  }

  /* --- ZERO-CODE CUSTOMER PROOFS OF TRANSACTION MANAGEMENT --- */
  bindProofForm() {
    const proofFile = document.getElementById("proof-file-upload");
    if (proofFile) {
      proofFile.addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (!file) return;
        this.compressImage(file, (compressedDataUrl) => {
          this.uploadedProofBase64 = compressedDataUrl;
          window.TaraApp?.showToast("Photo ready! Enter link and caption below.", "info");
        });
      });
    }
  }

  toggleAddProofForm() {
    const form = document.getElementById("admin-add-proof-form");
    if (!form) return;
    form.classList.toggle("hidden");
    if (document.getElementById("proof-file-upload")) document.getElementById("proof-file-upload").value = "";
    if (document.getElementById("proof-img-url")) document.getElementById("proof-img-url").value = "";
    if (document.getElementById("proof-fb-url")) document.getElementById("proof-fb-url").value = "";
    if (document.getElementById("proof-caption-input")) document.getElementById("proof-caption-input").value = "";
    this.uploadedProofBase64 = null;
  }

  async saveNewProof() {
    let img = this.uploadedProofBase64 || document.getElementById("proof-img-url")?.value.trim();
    const fbUrl = document.getElementById("proof-fb-url")?.value.trim() || "";
    const cap = document.getElementById("proof-caption-input")?.value.trim() || "Verified Transaction";

    if (!img) {
      alert("⚠️ Please pick a photo from your phone or enter an image link!");
      return;
    }

    const newProof = {
      id: "proof-" + Date.now(),
      image: img,
      link: fbUrl,
      caption: cap
    };

    if (!window.TaraStore.data.customerProofs) {
      window.TaraStore.data.customerProofs = [];
    }

    window.TaraStore.data.customerProofs.unshift(newProof);
    window.TaraStore.saveData();
    if (window.TaraStore.saveProofToCloud) {
      const result=await window.TaraStore.saveProofToCloud(newProof);
      if(!result?.ok){window.TaraStore.data.customerProofs=window.TaraStore.data.customerProofs.filter(p=>p.id!==newProof.id);window.TaraStore.saveData();window.TaraApp?.showToast("Not published. Keep the form open and try again.","error");return;}
    }
    this.toggleAddProofForm();
    this.renderProofsList();
    window.TaraApp?.showToast("✅ New Proof of Transaction published to storefront!", "success");
  }

  async deleteProof(proofId) {
    if (!proofId || this.deletingProofs.has(proofId) || !confirm("Permanently delete this customer story?")) return;
    this.deletingProofs.add(proofId);
    this.renderProofsList();
    try {
      const removed = await window.TaraStore.deleteProofFromCloud(proofId);
      window.TaraApp?.showToast(
        removed ? "Customer story deleted." : "Deletion could not be confirmed. Refresh and review the story before trying again.",
        removed ? "success" : "error"
      );
    } finally {
      this.deletingProofs.delete(proofId);
      this.renderProofsList();
    }
  }

  renderProofsList() {
    const list = document.getElementById("admin-proofs-list");
    if (!list || !window.TaraStore || !window.TaraStore.data) return;
    const proofs = window.TaraStore.data.customerProofs || [];
    list.innerHTML = "";

    if (proofs.length === 0) {
      list.innerHTML = `<p class="col-span-3 text-stone text-xs italic">No customer proofs uploaded yet.</p>`;
      return;
    }

    proofs.forEach(proof => {
      const card = document.createElement("div");
      card.className = "flex items-center space-x-3 bg-sand/40 p-3 rounded-xl border border-stone/20 shadow-sm relative group";
      
      const link = adminMediaUrl(proof.link);
      const image = adminMediaUrl(proof.image, true) || "assets/brand/logo.jpg";
      const linkPreview = link ? `<a href="${adminText(link)}" target="_blank" rel="noopener" class="text-[10px] font-bold text-[#1877F2] hover:underline block truncate">View original post</a>` : '<span class="text-[10px] text-stone font-semibold">No original post linked</span>';
      
      card.innerHTML = `
        <img src="${adminText(image)}" alt="" loading="lazy" class="w-16 h-16 object-cover rounded-lg border border-stone/30 flex-shrink-0">
        <div class="flex-1 min-w-0">
          <h4 class="font-serif font-bold text-xs text-charcoal truncate">${adminText(proof.caption || 'Verified Transaction')}</h4>
          ${linkPreview}
        </div>
        <button type="button" class="p-2 text-red-500 hover:bg-red-100 rounded-lg cursor-pointer transition-colors" aria-label="Delete customer story">
          🗑️
        </button>
      `;
      const remove = card.querySelector("button");
      remove.disabled = !proof.id || this.deletingProofs.has(proof.id);
      remove.onclick = () => this.deleteProof(proof.id);
      list.appendChild(card);
    });
  }

  /* --- PHONE / LAPTOP DRAFT BACKUP EXPORTER & IMPORTER --- */
  exportDraftJsonFile() {
    const jsonString = JSON.stringify(window.TaraStore.data, null, 2);
    const blob = new Blob([jsonString], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `taras_collection_draft_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    window.TaraApp?.showToast("Downloaded backup draft file! You can transfer this to your laptop.", "success");
  }

  importDraftJsonFile(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const importedData = JSON.parse(e.target.result);
        if (importedData && Array.isArray(importedData.products)) {
          window.TaraApp?.showToast(`⚡ Importing & syncing ${importedData.products.length} items to Supabase Cloud...`, "info");
          
          // Sanitize out bloated Base64 photo strings to prevent 7MB memory crash quotas
          for (const prod of importedData.products) {
            if (Array.isArray(prod.images)) {
              prod.images = prod.images.filter(url => typeof url === "string" && !url.startsWith("data:image/"));
              if (prod.images.length === 0) {
                prod.images = ["assets/brand/logo.jpg"]; // Clean lightweight placeholder until re-uploaded via HD cloud
              }
            } else {
              prod.images = ["assets/brand/logo.jpg"];
            }
            if (window.TaraStore && typeof window.TaraStore.saveProductToCloud === "function") {
              await window.TaraStore.saveProductToCloud(prod);
            }
          }

          if (window.TaraStore) {
            window.TaraStore.data = importedData;
            if (typeof window.TaraStore.sanitizeAndHealProductIds === "function") {
              window.TaraStore.sanitizeAndHealProductIds();
            }
            window.TaraStore.saveData();
          }

          this.renderInventoryList();
          this.renderProofsList();
          window.TaraApp?.showToast(`✅ Successfully synced all ${importedData.products.length} items to Supabase Cloud!`, "success");
        } else {
          alert("Invalid catalog JSON file. Missing products list.");
        }
      } catch (err) {
        console.error("Import error:", err);
        alert("Error parsing JSON file. Please ensure it is a valid file.");
      }
    };
    reader.readAsText(file);
  }

  openExportModal() {
    const modal = document.getElementById("export-modal");
    const textarea = document.getElementById("github-export-textarea");
    if (modal && textarea) {
      const formattedJson = JSON.stringify(window.TaraStore.data, null, 2);
      textarea.value = formattedJson;
      modal.classList.remove("hidden");
      modal.classList.add("flex");
    }
  }

  copyGithubJson() {
    const textarea = document.getElementById("github-export-textarea");
    if (textarea) {
      navigator.clipboard.writeText(textarea.value).then(() => {
        window.TaraApp?.showToast("All product updates copied to your clipboard! 📋", "success");
      }).catch(() => {
        textarea.select();
        document.execCommand("copy");
      });
    }
  }

  updateSalePricePreview() {
    const price = parseFloat(document.getElementById("form-prod-price")?.value) || 0;
    const salePct = parseFloat(document.getElementById("form-prod-sale-pct")?.value) || 0;
    const previewBox = document.getElementById("sale-price-preview");
    const previewVal = document.getElementById("preview-discount-val");
    if (!previewBox || !previewVal) return;
    if (price > 0 && salePct > 0 && salePct < 100) {
      const discounted = Number((price * (1 - salePct / 100)).toFixed(2));
      previewVal.textContent = discounted.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2});
      previewBox.classList.remove("hidden");
    } else {
      previewBox.classList.add("hidden");
    }
  }

  openGrossSalesModal() {
    const modal = document.getElementById("gross-sales-modal");
    const summaryList = document.getElementById("gross-sales-items");
    const totalHeader = document.getElementById("gross-sales-total");
    if (!modal || !summaryList || !totalHeader) return;

    const products = window.TaraStore?.getProducts({}) || [];
    let grossTotal = 0;
    let itemsHTML = "";

    products.forEach(p => {
      const { quantity, price, value } = listedSales(p);
      if (quantity > 0) {
        grossTotal += value;

        itemsHTML += `
          <div class="flex justify-between items-center py-3 border-b border-stone/20 text-xs sm:text-sm">
            <div class="pr-2">
              <p class="font-serif font-bold text-charcoal">${quantity} × ${adminText(p.name || 'Custom Bracelet')}</p>
              <p class="text-[11px] text-stone font-medium mt-0.5">Current list price ₱${price.toLocaleString("en-PH")}</p>
            </div>
            <span class="font-extrabold text-rust ml-2 whitespace-nowrap">₱ ${value.toLocaleString("en-PH", {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
          </div>
        `;
      }
    });

    if (!itemsHTML) {
      itemsHTML = `<p class="text-center text-stone text-xs italic py-8">No sold items recorded yet!</p>`;
    }

    totalHeader.textContent = `₱ ${grossTotal.toLocaleString("en-PH", {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
    summaryList.innerHTML = itemsHTML;

    modal.classList.remove("hidden");
    modal.classList.add("flex");
    document.body.style.overflow = "hidden";
  }

  closeGrossSalesModal() {
    const modal = document.getElementById("gross-sales-modal");
    if (modal) {
      modal.classList.add("hidden");
      modal.classList.remove("flex");
    }
    document.body.style.overflow = "";
  }
}

window.TaraAdmin = new AdminDashboard();
window.addEventListener("DOMContentLoaded", () => {
  window.TaraAdmin.init();
});
