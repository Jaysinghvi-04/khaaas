/* Khaaas Chocolates home page: shop, cart, product dialog and reviews */
(function () {
  "use strict";
  var K = window.KHAAAS;
  var z = window.zocri;
  var $ = function (id) { return document.getElementById(id); };

  var state = {
    type: "bars",
    products: { bars: [], bites: [], capsules: [] },
    loaded: false,
    cart: [],
    lastSubtotal: null,
    removing: false,
    qtyBump: false,
    dialogRow: null,
    dialogQty: 1,
    lastFocus: null
  };

  /* ---------------- Header, menu, year ---------------- */

  var header = $("site-header");
  function onScrollHeader() {
    if (!header) return;
    header.classList.toggle("is-scrolled", (window.pageYOffset || 0) > 24);
  }
  window.addEventListener("scroll", onScrollHeader, { passive: true });
  onScrollHeader();

  var menuToggle = $("menu-toggle");
  var siteNav = $("site-nav");
  function closeMenu() {
    if (!siteNav || !menuToggle) return;
    siteNav.classList.remove("is-open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open menu");
  }
  if (menuToggle && siteNav) {
    menuToggle.addEventListener("click", function () {
      var open = !siteNav.classList.contains("is-open");
      siteNav.classList.toggle("is-open", open);
      menuToggle.setAttribute("aria-expanded", open ? "true" : "false");
      menuToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });
    Array.prototype.forEach.call(siteNav.querySelectorAll("a"), function (a) {
      a.addEventListener("click", closeMenu);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeMenu();
    });
  }

  /* Liquid caramel pill behind the current or hovered link, following the scroll */
  var navLinks = siteNav ? Array.prototype.slice.call(siteNav.querySelectorAll("a")) : [];
  var navPill = siteNav ? siteNav.querySelector(".nav-pill") : null;
  var navSections = navLinks.map(function (a) {
    var href = a.getAttribute("href") || "";
    return href.charAt(0) === "#" && href.length > 1 ? document.querySelector(href) : null;
  });
  var navHover = null;
  var navActive = null;

  function isCompactNav() {
    return window.matchMedia("(max-width: 920px)").matches;
  }
  function lightNavLink(link) {
    navLinks.forEach(function (a) { a.classList.toggle("is-lit", a === link); });
  }
  function placeNavPill() {
    if (!navPill || !siteNav) return;
    if (isCompactNav()) {
      navPill.style.opacity = "0";
      lightNavLink(null);
      return;
    }
    var target = navHover || navActive;
    if (!target) {
      navPill.style.opacity = "0";
      lightNavLink(null);
      return;
    }
    var lr = target.getBoundingClientRect();
    var nr = siteNav.getBoundingClientRect();
    navPill.style.width = lr.width + "px";
    navPill.style.transform = "translateX(" + (lr.left - nr.left - siteNav.clientLeft) + "px)";
    navPill.style.opacity = "1";
    lightNavLink(target);
  }
  function setActiveSection() {
    var probe = (window.pageYOffset || 0) + window.innerHeight * 0.42;
    var currentIndex = -1;
    navSections.forEach(function (sec, i) {
      if (sec && sec.getBoundingClientRect().top + (window.pageYOffset || 0) <= probe) currentIndex = i;
    });
    var activeLink = currentIndex >= 0 ? navLinks[currentIndex] : null;
    navLinks.forEach(function (a, i) { a.classList.toggle("is-active", i === currentIndex); });
    if (activeLink !== navActive) {
      navActive = activeLink;
      placeNavPill();
    }
  }
  if (siteNav && navLinks.length) {
    navLinks.forEach(function (a) {
      a.addEventListener("mouseenter", function () { navHover = a; placeNavPill(); });
      a.addEventListener("focus", function () { navHover = a; placeNavPill(); });
      a.addEventListener("blur", function () { if (navHover === a) { navHover = null; placeNavPill(); } });
    });
    siteNav.addEventListener("mouseleave", function () {
      if (isCompactNav()) return;
      navHover = null;
      placeNavPill();
    });
    var navTick = false;
    window.addEventListener("scroll", function () {
      if (navTick) return;
      navTick = true;
      window.requestAnimationFrame(function () { navTick = false; setActiveSection(); placeNavPill(); });
    }, { passive: true });
    window.addEventListener("resize", function () { setActiveSection(); placeNavPill(); });
    setActiveSection();
    placeNavPill();
  }

  var yearEl = $("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---------------- Products ---------------- */

  function sortRows(rows) {
    return rows.slice().sort(function (a, b) {
      var d = K.flavourIndex(a.name) - K.flavourIndex(b.name);
      if (d !== 0) return d;
      return String(a.name || "").localeCompare(String(b.name || ""));
    });
  }

  function loadAllProducts() {
    if (!z) {
      var grid = $("product-grid");
      if (grid) grid.innerHTML = '<p class="loading-line">The shop could not be reached. Check your connection and reload the page.</p>';
      return;
    }
    Promise.all(K.types.map(function (t) {
      return z.table(t.table).list({ limit: 50 }).then(function (rows) {
        var list = sortRows(rows);
        list.forEach(function (r) { r.__table = t.table; r.__type = t.key; });
        state.products[t.key] = list;
      });
    })).then(function () {
      state.loaded = true;
      updateShopNote();
      renderGrid();
      renderCart();
    }).catch(function (err) {
      state.loaded = true;
      var grid = $("product-grid");
      if (grid) grid.innerHTML = '<p class="loading-line">' + K.esc(K.errText(err)) + "</p>";
    });
  }

  function allProducts() {
    return state.products.bars.concat(state.products.bites, state.products.capsules);
  }

  function updateShopNote() {
    var note = $("shop-note");
    if (!note) return;
    var all = allProducts();
    var anySample = all.some(function (r) { return r.sample; });
    var anyUnpriced = all.some(function (r) { return K.priceOf(r) === 0; });
    if (anySample) {
      note.hidden = false;
      note.innerHTML = "Preview: sample listings are shown. Set your real prices and photos in the <a href=\"admin.html\">Owner desk</a>, and they appear here straight away." +
        (anyUnpriced ? " Until a chocolate has a price it shows Call to order." : "");
    } else {
      note.hidden = true;
      note.textContent = "";
    }
  }

  function renderGrid() {
    var grid = $("product-grid");
    var empty = $("shop-empty");
    if (!grid) return;
    if (!state.loaded) return;
    var rows = state.products[state.type] || [];
    var type = K.type(state.type);
    grid.innerHTML = "";
    if (!rows.length) {
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;
    rows.forEach(function (row, i) {
      grid.appendChild(buildCard(row, type, i));
    });
  }

  function buildCard(row, type, i) {
    var f = K.flavour(row.name);
    var title = K.productTitle(type.key, row.name);
    var price = K.priceOf(row);
    var desc = row.description || (f ? f.desc : "");
    var card = document.createElement("article");
    card.className = "product-card";
    card.style.setProperty("--i", String(i));
    card.innerHTML =
      '<button type="button" class="product-media" data-media aria-label="View details for ' + K.esc(title) + '">' +
        K.pictureHTML(row, "(max-width: 620px) 92vw, (max-width: 1200px) 44vw, 360px", title + " chocolate poster", false) +
      "</button>" +
      '<div class="product-body">' +
        '<div class="product-top"><h3>' + K.esc(title) + '</h3><span class="product-type">' + K.esc(type.noun) + "</span></div>" +
        '<p class="product-desc">' + K.esc(desc) + "</p>" +
        '<div class="product-foot">' +
          (price ? '<span class="price">' + K.esc(K.money(price)) + "</span>" : '<span class="price-tbd">Price coming soon</span>') +
          '<div class="product-actions">' +
            (price
              ? '<button type="button" class="btn btn-sm btn-caramel" data-add>Add to cart</button>'
              : '<a class="btn btn-sm btn-caramel" href="tel:' + K.shop.phone + '">Call to order</a>') +
            '<button type="button" class="btn btn-sm btn-ghost" data-detail>Details</button>' +
          "</div>" +
        "</div>" +
      "</div>";
    card.querySelector("[data-media]").addEventListener("click", function () { openDialog(row); });
    card.querySelector("[data-detail]").addEventListener("click", function () { openDialog(row); });
    var addBtn = card.querySelector("[data-add]");
    if (addBtn) addBtn.addEventListener("click", function () { addToCart(row, 1, addBtn); });
    return card;
  }

  /* ---------------- Type tabs ---------------- */

  var typeTabs = document.querySelector(".type-tabs");
  var typePill = typeTabs ? typeTabs.querySelector(".type-pill") : null;
  var shopSection = $("shop");
  function placeTypePill() {
    if (!typeTabs || !typePill) return;
    var active = typeTabs.querySelector(".type-tab.is-active");
    if (!active) return;
    var tr = typeTabs.getBoundingClientRect();
    var ar = active.getBoundingClientRect();
    if (!ar.width) return;
    typePill.style.width = ar.width + "px";
    typePill.style.transform = "translateX(" + (ar.left - tr.left - typeTabs.clientLeft) + "px)";
    typePill.style.opacity = "1";
  }
  if (typeTabs && typePill) {
    typeTabs.classList.add("has-pill");
    placeTypePill();
    window.addEventListener("resize", placeTypePill);
    window.addEventListener("load", placeTypePill);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeTypePill).catch(function () {});
  }
  Array.prototype.forEach.call(document.querySelectorAll(".type-tab"), function (tab) {
    tab.addEventListener("click", function () {
      var key = tab.getAttribute("data-type");
      var type = K.type(key);
      if (!type) return;
      state.type = key;
      Array.prototype.forEach.call(document.querySelectorAll(".type-tab"), function (t) {
        var on = t === tab;
        t.classList.toggle("is-active", on);
        t.setAttribute("aria-pressed", on ? "true" : "false");
      });
      placeTypePill();
      if (shopSection) shopSection.setAttribute("data-format", key);
      var blurb = $("type-blurb");
      if (blurb) {
        blurb.textContent = type.blurb;
        blurb.classList.remove("is-swap");
        void blurb.offsetWidth;
        blurb.classList.add("is-swap");
      }
      renderGrid();
    });
  });

  /* ---------------- Product dialog ---------------- */

  var dialog = $("product-dialog");
  function openDialog(row) {
    if (!dialog) return;
    state.dialogRow = row;
    state.dialogQty = 1;
    var type = K.type(row.__type || row.__table);
    var f = K.flavour(row.name);
    var title = K.productTitle(type.key, row.name);
    var desc = row.description || (f ? f.desc : "");
    $("pd-media").innerHTML = K.pictureHTML(row, "(max-width: 900px) 92vw, 440px", title + " chocolate poster", true);
    $("pd-type").textContent = type.label + " · Handmade in Udaipur";
    $("pd-title").textContent = title;
    $("pd-desc").textContent = desc;
    $("pd-msg").textContent = "";
    var price = K.priceOf(row);
    $("pd-price").innerHTML = price
      ? K.esc(K.money(price))
      : '<span class="price-tbd">Price coming soon</span>';
    renderDialogActions();
    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
  }
  function closeDialog() {
    if (!dialog) return;
    if (typeof dialog.close === "function") dialog.close(); else dialog.removeAttribute("open");
  }
  function renderDialogActions() {
    var row = state.dialogRow;
    var box = $("pd-actions");
    if (!row || !box) return;
    var price = K.priceOf(row);
    box.innerHTML = "";
    if (price) {
      var qty = document.createElement("div");
      qty.className = "qty";
      qty.innerHTML = '<button type="button" data-minus aria-label="Decrease quantity">−</button><span class="' + (state.qtyBump ? "is-bump" : "") + '" aria-live="polite">' + state.dialogQty + '</span><button type="button" data-plus aria-label="Increase quantity">+</button>';
      state.qtyBump = false;
      box.appendChild(qty);
      var add = document.createElement("button");
      add.type = "button";
      add.className = "btn btn-caramel";
      add.textContent = "Add to cart";
      add.addEventListener("click", function () {
        addToCart(row, state.dialogQty, add);
        closeDialog();
      });
      box.appendChild(add);
      qty.querySelector("[data-minus]").addEventListener("click", function () {
        state.dialogQty = Math.max(1, state.dialogQty - 1);
        state.qtyBump = true;
        renderDialogActions();
      });
      qty.querySelector("[data-plus]").addEventListener("click", function () {
        state.dialogQty = Math.min(20, state.dialogQty + 1);
        state.qtyBump = true;
        renderDialogActions();
      });
    } else {
      var call = document.createElement("a");
      call.className = "btn btn-caramel";
      call.href = "tel:" + K.shop.phone;
      call.textContent = "Call to order";
      box.appendChild(call);
      var hint = document.createElement("p");
      hint.className = "pd-note";
      hint.textContent = "Price coming soon. Call the shop and we will help you order this one.";
      box.appendChild(hint);
    }
  }
  if (dialog) {
    $("pd-close").addEventListener("click", closeDialog);
    dialog.addEventListener("click", function (e) {
      if (e.target === dialog) closeDialog();
    });
  }

  /* ---------------- Cart ---------------- */

  function findProduct(table, id) {
    var list = state.products[table] || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function cartCount() {
    return state.cart.reduce(function (n, c) { return n + c.qty; }, 0);
  }
  function cartSubtotal() {
    return state.cart.reduce(function (sum, c) {
      var row = findProduct(c.table, c.id);
      return sum + (row ? K.priceOf(row) * c.qty : 0);
    }, 0);
  }
  function addToCart(row, qty, sourceEl) {
    var table = row.__table;
    var add = Math.max(1, Math.min(20, Number(qty) || 1));
    var line = null;
    for (var i = 0; i < state.cart.length; i++) {
      if (state.cart[i].table === table && state.cart[i].id === row.id) { line = state.cart[i]; break; }
    }
    var wasEmpty = state.cart.length === 0;
    if (line) line.qty = Math.min(99, line.qty + add);
    else state.cart.push({ table: table, id: row.id, qty: add });
    if (K.flyToCart) K.flyToCart(K.photoFor(row, table), sourceEl || null);
    if (sourceEl) {
      sourceEl.classList.remove("is-added");
      void sourceEl.offsetWidth;
      sourceEl.classList.add("is-added");
      setTimeout(function () { sourceEl.classList.remove("is-added"); }, 560);
    }
    renderCart(true, { animateAll: wasEmpty, enterKey: table + ":" + row.id });
    K.showToast(K.productTitle(row.__type, row.name) + (add > 1 ? " × " + add : "") + " added to your box.");
  }
  function setQty(index, qty) {
    if (state.removing || !state.cart[index]) return;
    if (qty <= 0) {
      var body = $("cart-items");
      var rowEl = body ? body.querySelector('.cart-item[data-index="' + index + '"]') : null;
      var reduce = K.prefersReducedMotion && K.prefersReducedMotion();
      var finish = function () {
        state.removing = false;
        state.cart.splice(index, 1);
        renderCart(false, { emptyReveal: state.cart.length === 0 });
      };
      if (rowEl && !reduce) {
        state.removing = true;
        rowEl.classList.add("is-leaving");
        setTimeout(finish, 270);
      } else {
        finish();
      }
      return;
    }
    state.cart[index].qty = Math.min(99, qty);
    renderCart(false, { bumpIndex: index });
  }
  function renderCart(pop, opts) {
    opts = opts || {};
    var count = cartCount();
    var countEl = $("cart-count");
    var openBtn = $("cart-open");
    if (countEl) {
      countEl.textContent = String(count);
      if (pop) {
        countEl.classList.remove("is-pop");
        void countEl.offsetWidth;
        countEl.classList.add("is-pop");
      }
    }
    if (openBtn) openBtn.setAttribute("aria-label", "Open your box, " + count + (count === 1 ? " item" : " items"));
    var body = $("cart-items");
    var emptyNote = $("cart-empty");
    var foot = $("cart-foot");
    if (!body) return;
    body.innerHTML = "";
    var total = cartSubtotal();
    if (!state.cart.length) {
      if (emptyNote) {
        emptyNote.hidden = false;
        if (opts.animateAll || opts.emptyReveal) {
          emptyNote.classList.remove("is-in");
          void emptyNote.offsetWidth;
          emptyNote.classList.add("is-in");
        }
      }
      if (foot) foot.hidden = true;
      state.lastSubtotal = 0;
      return;
    }
    if (emptyNote) emptyNote.hidden = true;
    if (foot) foot.hidden = false;
    state.cart.forEach(function (c, index) {
      var row = findProduct(c.table, c.id);
      if (!row) return;
      var t = K.type(c.table);
      var title = K.productTitle(t.key, row.name);
      var price = K.priceOf(row);
      var enter = opts.animateAll || (opts.enterKey && opts.enterKey === c.table + ":" + c.id);
      var item = document.createElement("div");
      item.className = "cart-item" + (enter ? " is-enter" : "");
      item.setAttribute("data-index", String(index));
      if (enter) item.style.setProperty("--i", String(index));
      item.innerHTML =
        '<img src="' + K.esc(K.photoFor(row)) + '" width="64" height="64" alt="" loading="lazy">' +
        '<div class="cart-item-info">' +
          '<span class="cart-item-name">' + K.esc(title) + "</span>" +
          '<span class="cart-item-sub">' + K.esc(t.label) + " · " + K.esc(K.money(price)) + " each</span>" +
          '<span class="cart-item-price">' + K.esc(K.money(price * c.qty)) + "</span>" +
        "</div>" +
        '<div class="cart-item-side">' +
          '<div class="qty">' +
            '<button type="button" data-minus aria-label="One less ' + K.esc(title) + '"' + (c.qty <= 1 ? " disabled" : "") + ">−</button>" +
            '<span class="' + (opts.bumpIndex === index ? "is-bump" : "") + '" aria-live="polite">' + c.qty + "</span>" +
            '<button type="button" data-plus aria-label="One more ' + K.esc(title) + '"' + (c.qty >= 20 ? " disabled" : "") + ">+</button>" +
          "</div>" +
          '<button type="button" class="cart-remove">Remove</button>' +
        "</div>";
      item.querySelector("[data-minus]").addEventListener("click", function () { setQty(index, c.qty - 1); });
      item.querySelector("[data-plus]").addEventListener("click", function () { setQty(index, c.qty + 1); });
      item.querySelector(".cart-remove").addEventListener("click", function () { setQty(index, 0); });
      body.appendChild(item);
    });
    var totalEl = $("cart-total");
    if (totalEl) {
      var previous = state.lastSubtotal;
      if (previous !== null && previous !== total && K.countTo) K.countTo(totalEl, previous, total, { duration: 480 });
      else totalEl.textContent = K.money(total);
    }
    state.lastSubtotal = total;
    var checkout = $("cart-checkout");
    if (checkout) checkout.href = K.cartLink(state.cart);
  }

  var cartLayer = $("cart-layer");
  var cartOpenBtn = $("cart-open");
  function openCart() {
    if (!cartLayer) return;
    state.lastFocus = document.activeElement;
    cartLayer.classList.add("is-open");
    cartLayer.setAttribute("aria-hidden", "false");
    document.documentElement.style.overflow = "hidden";
    window.requestAnimationFrame(function () { renderCart(false, { animateAll: true }); });
    var panel = $("cart-panel");
    if (panel) panel.focus();
  }
  function closeCart() {
    if (!cartLayer || !cartLayer.classList.contains("is-open")) return;
    cartLayer.classList.remove("is-open");
    cartLayer.setAttribute("aria-hidden", "true");
    document.documentElement.style.overflow = "";
    if (state.lastFocus && state.lastFocus.focus) state.lastFocus.focus();
  }
  if (cartOpenBtn) cartOpenBtn.addEventListener("click", openCart);
  if ($("cart-close")) $("cart-close").addEventListener("click", closeCart);
  if ($("cart-backdrop")) $("cart-backdrop").addEventListener("click", closeCart);
  if ($("cart-continue")) $("cart-continue").addEventListener("click", function () {
    closeCart();
    var shop = $("shop");
    if (shop) shop.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  });
  if ($("cart-checkout")) $("cart-checkout").addEventListener("click", function () { document.documentElement.style.overflow = ""; });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && cartLayer && cartLayer.classList.contains("is-open")) closeCart();
  });

  /* ---------------- Reviews ---------------- */

  function loadReviews() {
    var grid = $("reviews-grid");
    var empty = $("reviews-empty");
    var sampleNote = $("reviews-sample-note");
    if (!grid) return;
    if (!z) {
      grid.innerHTML = '<p class="loading-line loading-dark">Reviews could not be loaded. Check your connection and reload the page.</p>';
      return;
    }
    z.table("reviews").list({ sort: "-createdAt", limit: 30 }).then(function (rows) {
      grid.innerHTML = "";
      if (!rows.length) {
        if (empty) empty.hidden = false;
        if (sampleNote) sampleNote.hidden = true;
        return;
      }
      if (empty) empty.hidden = true;
      var anySample = rows.some(function (r) { return r.sample; });
      if (sampleNote) sampleNote.hidden = !anySample;
      rows.forEach(function (row, i) {
        var card = document.createElement("article");
        card.className = "review-card";
        card.style.setProperty("--i", String(Math.min(i, 8)));
        card.innerHTML =
          K.starsHTML(row.stars) +
          '<p class="review-words">' + K.esc(row.words) + "</p>" +
          '<div class="review-meta">' +
            (row.name ? '<span class="review-name">' + K.esc(row.name) + "</span>" : "") +
            (row.flavour ? '<span class="review-flavour">' + K.esc(row.flavour) + "</span>" : "") +
            (row.sample ? '<span class="review-flavour">Sample</span>' : "") +
            '<span class="review-date">' + K.esc(K.formatDate(row.createdAt)) + "</span>" +
          "</div>";
        grid.appendChild(card);
      });
    }).catch(function (err) {
      grid.innerHTML = '<p class="loading-line loading-dark">' + K.esc(K.errText(err)) + "</p>";
    });
  }

  /* ---------------- Start ---------------- */

  renderCart();
  K.repairPreviewBarPrices().then(loadAllProducts);
  loadReviews();
  K.mountReview(document.querySelector("[data-review-root]"), {
    onPosted: loadReviews,
    shopHref: "#shop"
  });
})();
