/* Khaaas Chocolates owner desk: prices, orders and reviews (owner only) */
(function () {
  "use strict";
  var K = window.KHAAAS;
  var z = window.zocri;
  var $ = function (id) { return document.getElementById(id); };
  var esc = K.esc;

  var state = {
    info: null,
    wasOwner: false,
    orders: [],
    orderFilter: "all",
    products: { bars: [], bites: [], capsules: [] },
    reviews: [],
    stopWatch: null,
    samples: { products: false, orders: false, reviews: false }
  };

  function setMsg(id, text, isErr) {
    var el = $(id);
    if (!el) return;
    el.textContent = text || "";
    el.classList.toggle("is-error", !!isErr);
  }
  function updateSampleNote() {
    var note = $("admin-sample-note");
    if (!note) return;
    note.hidden = !(state.samples.products || state.samples.orders || state.samples.reviews);
  }

  /* ---------------- Gate: owner sign in ---------------- */

  function signOutBtn(cls) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = cls;
    b.textContent = "Sign out";
    b.addEventListener("click", function () {
      z.auth.signOut().then(function () { setMsg("admin-gate-msg", ""); }).catch(function (err) { setMsg("admin-gate-msg", K.errText(err), true); });
    });
    return b;
  }

  function onAuth(user, note) {
    if (note && note.message) setMsg("admin-gate-msg", note.message, true);
    var owner = !!(user && user.owner);
    $("admin-gate").hidden = owner;
    $("admin-app").hidden = !owner;
    $("admin-signout").hidden = !user;
    var who = $("admin-who");
    if (who) {
      who.hidden = !owner;
      if (owner) who.textContent = "Signed in as " + (user.name || user.email || "owner");
    }
    if (owner) {
      setMsg("admin-gate-msg", "");
      if (state.wasOwner) refreshAll();
      else { state.wasOwner = true; boot(); }
      return;
    }
    state.wasOwner = false;
    var gate = $("admin-signin");
    var lead = $("admin-gate-lead");
    gate.innerHTML = "";
    if (user) {
      lead.textContent = "You are signed in as " + (user.email || user.name || "a customer") + ". This desk is only for the shop owner. Sign out and sign in with the owner's account.";
      gate.appendChild(signOutBtn("btn btn-ghost"));
    } else {
      lead.textContent = "Sign in with the shop owner's account to see orders, set prices and manage reviews.";
      gate.appendChild(K.signInButtons(state.info, {
        returnTo: "/admin.html",
        googleLabel: "Sign in with Google",
        emailLabel: "Email me a sign-in code",
        onError: function (err) { setMsg("admin-gate-msg", K.errText(err), true); }
      }));
      var ways = (state.info && state.info.signIn) || {};
      if (!ways.google && !ways.email && !ways.text) {
        var p = document.createElement("p");
        p.className = "review-panel-note";
        p.textContent = "Signing in is not available right now.";
        gate.appendChild(p);
      }
    }
  }

  var headerSignOut = $("admin-signout");
  if (headerSignOut) headerSignOut.addEventListener("click", function () {
    z.auth.signOut().catch(function (err) { setMsg("admin-gate-msg", K.errText(err), true); });
  });

  /* ---------------- Tabs ---------------- */

  function showPanel(name) {
    Array.prototype.forEach.call(document.querySelectorAll(".admin-tab"), function (tab) {
      var on = tab.getAttribute("data-panel") === name;
      tab.classList.toggle("is-active", on);
      tab.setAttribute("aria-pressed", on ? "true" : "false");
    });
    Array.prototype.forEach.call(document.querySelectorAll(".admin-panel"), function (p) {
      p.hidden = p.id !== "panel-" + name;
    });
  }
  Array.prototype.forEach.call(document.querySelectorAll(".admin-tab"), function (tab) {
    tab.addEventListener("click", function () {
      showPanel(tab.getAttribute("data-panel"));
      setMsg("prices-msg", ""); setMsg("orders-msg", ""); setMsg("admin-reviews-msg", "");
    });
  });

  /* ---------------- Prices and details ---------------- */

  function sortRows(rows) {
    return rows.slice().sort(function (a, b) {
      var d = K.flavourIndex(a.name) - K.flavourIndex(b.name);
      return d !== 0 ? d : String(a.name || "").localeCompare(String(b.name || ""));
    });
  }

  function loadProducts() {
    var wrap = $("price-groups");
    Promise.all(K.types.map(function (t) {
      return z.table(t.table).list({ limit: 50 }).then(function (rows) {
        state.products[t.key] = sortRows(rows);
      });
    })).then(function () {
      state.samples.products = K.types.some(function (t) {
        return state.products[t.key].some(function (r) { return r.sample; });
      });
      updateSampleNote();
      renderPriceGroups();
    }).catch(function (err) {
      wrap.innerHTML = '<p class="empty-note">' + esc(K.errText(err)) + "</p>";
    });
  }

  function renderPriceGroups() {
    var wrap = $("price-groups");
    wrap.innerHTML = "";
    K.types.forEach(function (t) {
      var rows = state.products[t.key] || [];
      var group = document.createElement("section");
      group.className = "price-group";
      group.setAttribute("aria-label", t.label);
      var h = document.createElement("h3");
      h.textContent = t.label;
      group.appendChild(h);
      var list = document.createElement("div");
      list.className = "price-rows";
      rows.forEach(function (row) {
        list.appendChild(buildPriceRow(t, row));
      });
      group.appendChild(list);
      wrap.appendChild(group);
    });
  }

  function buildPriceRow(t, row) {
    var idBase = t.table + "-" + row.id;
    var title = K.productTitle(t.key, row.name);
    var priced = K.priceOf(row) > 0;
    var el = document.createElement("div");
    el.className = "price-row";
    el.innerHTML =
      '<img class="price-thumb" src="' + esc(K.photoFor(row, t.key)) + '" width="68" height="68" alt="" loading="lazy">' +
      '<div class="price-main">' +
        '<div class="price-title"><h4>' + esc(title) + '</h4><span class="row-state' + (priced ? " is-live" : "") + '">' + (priced ? "In the shop at " + esc(K.money(row.price)) : "Not on sale yet") + "</span></div>" +
        '<div class="price-fields">' +
          '<div class="field"><label for="price-' + esc(idBase) + '">Price (₹)</label><input id="price-' + esc(idBase) + '" type="number" inputmode="decimal" min="0" step="1" placeholder="0" value="' + (priced ? esc(String(row.price / 100)) : "") + '"></div>' +
          '<div class="field desc-field"><label for="desc-' + esc(idBase) + '">Description</label><input id="desc-' + esc(idBase) + '" type="text" maxlength="400" value="' + esc(row.description || "") + '"></div>' +
          '<div class="field photo-field"><label for="photo-' + esc(idBase) + '">Photo</label><input id="photo-' + esc(idBase) + '" type="file" accept="image/*"></div>' +
        "</div>" +
        '<div class="price-actions">' +
          '<button type="button" class="btn btn-sm btn-caramel">Save changes</button>' +
          '<span class="row-msg" role="status"></span>' +
          '<span class="field-err" hidden></span>' +
        "</div>" +
      "</div>";
    var saveBtn = el.querySelector("button");
    saveBtn.addEventListener("click", function () { saveProduct(t, row, el, saveBtn); });
    return el;
  }

  function saveProduct(t, row, el, btn) {
    var title = K.productTitle(t.key, row.name);
    var priceInput = el.querySelector('input[type="number"]');
    var descInput = el.querySelector('input[type="text"]');
    var fileInput = el.querySelector('input[type="file"]');
    var msgEl = el.querySelector(".row-msg");
    var errEl = el.querySelector(".field-err");
    function rowMsg(text, isErr) {
      msgEl.textContent = text || "";
      msgEl.classList.toggle("is-error", !!isErr);
      errEl.textContent = "";
      errEl.hidden = true;
    }
    function rowErr(text, input) {
      msgEl.textContent = "";
      errEl.textContent = text;
      errEl.hidden = false;
      if (input) input.focus();
    }
    rowMsg("");
    var priceText = priceInput.value.trim();
    var desc = descInput.value.trim();
    var file = fileInput.files && fileInput.files[0];
    var values = { description: desc };

    if (priceText !== "") {
      var num = Number(priceText);
      if (!isFinite(num) || num <= 0) { rowErr("Enter a price in rupees greater than 0.", priceInput); return; }
      if (num > 1000000) { rowErr("That price looks too high. Check the amount in rupees.", priceInput); return; }
      values.price = Math.round(num * 100);
    }
    if (!values.price && !file && desc === (row.description || "")) {
      rowErr("Type a price in rupees to save.", priceInput);
      return;
    }

    btn.disabled = true;
    btn.textContent = "Saving…";
    rowMsg("Saving…");
    var chain = Promise.resolve();
    if (file) {
      chain = z.files.upload(file, {
        onProgress: function (f) { rowMsg("Uploading photo… " + Math.round(f * 100) + "%"); }
      }).then(function (uploaded) { values.photo = uploaded.id; });
    }
    chain.then(function () {
      return z.table(t.table).change(row.id, values, { version: row.version });
    }).then(function (updated) {
      Object.keys(updated).forEach(function (k) { if (k !== "id" && k !== "createdAt" && k !== "updatedAt") row[k] = updated[k]; });
      row.version = updated.version;
      var priced = K.priceOf(row) > 0;
      var stateEl = el.querySelector(".row-state");
      stateEl.textContent = priced ? "In the shop at " + K.money(row.price) : "Not on sale yet";
      stateEl.classList.toggle("is-live", priced);
      el.querySelector(".price-thumb").src = K.photoFor(row, t.key);
      priceInput.value = priced ? String(row.price / 100) : "";
      descInput.value = row.description || "";
      fileInput.value = "";
      rowMsg(priced ? "Saved. " + title + " is in the shop at " + K.money(row.price) + "." : "Saved.");
      K.showToast(title + " saved.");
    }).catch(function (err) {
      if (err && err.code === "conflict") rowErr("Someone changed this a moment ago. Reloading the latest details.");
      else rowErr(K.errText(err));
      if (err && err.code === "conflict") loadProducts();
    }).then(function () {
      btn.disabled = false;
      btn.textContent = "Save changes";
    });
  }

  /* ---------------- Orders ---------------- */

  var FILTER_EMPTY = {
    all: "No orders here yet. When a customer places a pay-on-delivery order, it appears in this list.",
    new: "No new orders right now.",
    confirmed: "No confirmed orders waiting to be packed.",
    out_for_delivery: "No orders are out for delivery right now.",
    delivered: "No delivered orders yet.",
    cancelled: "No cancelled orders."
  };

  function loadOrders() {
    if (!state.stopWatch) {
      state.stopWatch = z.table("orders").watch({ sort: "-createdAt", limit: 100 }, function (rows) {
        state.orders = rows;
        renderOrders();
      });
    }
    z.table("orders").list({ sort: "-createdAt", limit: 100 }).then(function (rows) {
      state.orders = rows;
      renderOrders();
    }).catch(function (err) {
      var loading = $("orders-loading");
      if (loading) loading.hidden = true;
      setMsg("orders-msg", K.errText(err), true);
    });
  }

  function refreshAll() {
    K.repairPreviewBarPrices().then(loadProducts);
    loadOrders();
    loadReviews();
  }

  function renderOrders() {
    var list = $("orders-list");
    var empty = $("orders-empty");
    var countEl = $("orders-count");
    if (countEl) countEl.textContent = String(state.orders.length);
    state.samples.orders = state.orders.some(function (r) { return r.sample; });
    updateSampleNote();
    var rows = state.orders.filter(function (r) { return state.orderFilter === "all" || r.status === state.orderFilter; });
    list.innerHTML = "";
    if (!rows.length) {
      empty.textContent = FILTER_EMPTY[state.orderFilter] || FILTER_EMPTY.all;
      empty.hidden = false;
      return;
    }
    empty.hidden = true;
    rows.forEach(function (row) { list.appendChild(buildOrderCard(row)); });
  }

  function buildOrderCard(row) {
    var status = row.status || "new";
    var ref = K.orderRef(row);
    var card = document.createElement("article");
    card.className = "admin-order";
    var lines = K.orderLines(row);
    var total = K.orderTotal(row);
    var phone = row.phone || "";
    var waHref = "";
    try {
      if (phone && z.whatsapp && typeof z.whatsapp.link === "function") {
        waHref = z.whatsapp.link(phone, "Hello " + (row.name || "") + ", this is Khaaas Chocolates about your order " + ref + ".");
      }
    } catch (e) { waHref = ""; }

    var itemsHTML = lines.length
      ? lines.map(function (line) {
          var title = K.productTitle(line.type.key, line.name);
          return "<li><span>" + line.qty + " × " + esc(title) + "</span><span>" + esc(line.unit ? K.money(line.unit * line.qty) : "Price not set") + "</span></li>";
        }).join("")
      : '<li><span>No items listed</span><span></span></li>';

    var selectId = "status-" + esc(row.id);
    var options = K.adminStatus.map(function (s) {
      return '<option value="' + s + '"' + (s === status ? " selected" : "") + ">" + esc(K.statusLabels[s]) + "</option>";
    }).join("");

    card.innerHTML =
      '<header class="ao-head">' +
        "<div><h3>Order " + esc(ref) + '</h3><p class="ao-date">' + esc(K.formatDateTime(row.createdAt)) + "</p></div>" +
        '<div class="ao-badges"><span class="status-pill status-' + esc(status) + '">' + esc(K.statusLabels[status] || "New") + "</span>" + (row.sample ? '<span class="sample-chip">Sample</span>' : "") + "</div>" +
      "</header>" +
      '<div class="ao-grid">' +
        '<div class="ao-block">' +
          "<h4>Customer</h4>" +
          '<p class="ao-name">' + esc(row.name || "") + "</p>" +
          '<p class="ao-links"><a href="tel:' + esc(phone) + '">Call ' + esc(phone) + "</a>" + (waHref ? '<a href="' + esc(waHref) + '" target="_blank" rel="noopener">WhatsApp</a>' : "") + "</p>" +
          '<p class="ao-addr">' + esc(row.address || "") + "<br>" + esc(row.city || "") + " " + esc(row.pincode || "") + "</p>" +
          (row.note ? '<p class="ao-note">Note: ' + esc(row.note) + "</p>" : "") +
        "</div>" +
        '<div class="ao-block">' +
          "<h4>Items</h4>" +
          '<ul class="ao-items">' + itemsHTML + "</ul>" +
          '<p class="ao-total"><span>To collect on delivery</span><strong>' + esc(total > 0 ? K.money(total) : "Price not set") + "</strong></p>" +
        "</div>" +
      "</div>" +
      '<footer class="ao-foot">' +
        '<div class="field"><label for="' + selectId + '">Status</label><select id="' + selectId + '">' + options + "</select></div>" +
        '<button type="button" class="btn btn-sm btn-caramel">Update status</button>' +
        '<span class="row-msg" role="status"></span>' +
      "</footer>";

    var select = card.querySelector("select");
    var btn = card.querySelector("button");
    var msgEl = card.querySelector(".row-msg");
    btn.addEventListener("click", function () {
      var next = select.value;
      var label = K.statusLabels[next] || next;
      btn.disabled = true;
      btn.textContent = "Updating…";
      msgEl.classList.remove("is-error");
      msgEl.textContent = "";
      z.table("orders").change(row.id, { status: next }, { version: row.version }).then(function (updated) {
        for (var i = 0; i < state.orders.length; i++) {
          if (state.orders[i].id === row.id) state.orders[i] = updated;
        }
        renderOrders();
        setMsg("orders-msg", "Order " + ref + " is now " + label + ".");
      }).catch(function (err) {
        btn.disabled = false;
        btn.textContent = "Update status";
        if (err && err.code === "conflict") {
          setMsg("orders-msg", "That order changed a moment ago. The latest details are shown now.", true);
          loadOrders();
        } else {
          msgEl.textContent = K.errText(err);
          msgEl.classList.add("is-error");
        }
      });
    });
    return card;
  }

  var refreshOrdersBtn = $("orders-refresh");
  if (refreshOrdersBtn) refreshOrdersBtn.addEventListener("click", function () {
    setMsg("orders-msg", "");
    loadOrders();
  });
  Array.prototype.forEach.call(document.querySelectorAll(".filter-chip"), function (chip) {
    chip.addEventListener("click", function () {
      state.orderFilter = chip.getAttribute("data-status") || "all";
      Array.prototype.forEach.call(document.querySelectorAll(".filter-chip"), function (c) {
        var on = c === chip;
        c.classList.toggle("is-active", on);
        c.setAttribute("aria-pressed", on ? "true" : "false");
      });
      renderOrders();
    });
  });

  /* ---------------- Reviews ---------------- */

  function loadReviews() {
    var wrap = $("admin-reviews");
    var empty = $("admin-reviews-empty");
    z.table("reviews").list({ sort: "-createdAt", limit: 100 }).then(function (rows) {
      state.reviews = rows;
      state.samples.reviews = rows.some(function (r) { return r.sample; });
      updateSampleNote();
      wrap.innerHTML = "";
      if (!rows.length) { empty.hidden = false; return; }
      empty.hidden = true;
      rows.forEach(function (row) {
        var card = document.createElement("article");
        card.className = "admin-review";
        card.innerHTML =
          '<div class="ar-head">' +
            K.starsHTML(row.stars) +
            '<span class="ar-meta">' + esc(row.name || "Customer") + (row.flavour ? " · " + esc(row.flavour) : "") + "</span>" +
            (row.sample ? '<span class="sample-chip">Sample</span>' : "") +
            '<span class="review-date">' + esc(K.formatDate(row.createdAt)) + "</span>" +
          "</div>" +
          '<p class="review-words">' + esc(row.words) + "</p>" +
          '<div class="ar-foot"><button type="button" class="btn btn-sm btn-ghost">Remove review</button><span class="row-msg" role="status"></span></div>';
        var btn = card.querySelector("button");
        btn.addEventListener("click", function () {
          if (btn.getAttribute("data-armed") !== "1") {
            btn.setAttribute("data-armed", "1");
            btn.textContent = "Tap again to remove";
            return;
          }
          btn.disabled = true;
          z.table("reviews").remove(row.id, { version: row.version }).then(function () {
            setMsg("admin-reviews-msg", "Review removed.");
            loadReviews();
          }).catch(function (err) {
            if (err && err.code === "conflict") {
              setMsg("admin-reviews-msg", "That review changed a moment ago. The latest list is shown now.", true);
              loadReviews();
            } else {
              btn.disabled = false;
              btn.textContent = "Remove review";
              btn.removeAttribute("data-armed");
              card.querySelector(".row-msg").textContent = K.errText(err);
              card.querySelector(".row-msg").classList.add("is-error");
            }
          });
        });
        wrap.appendChild(card);
      });
    }).catch(function (err) {
      wrap.innerHTML = "";
      setMsg("admin-reviews-msg", K.errText(err), true);
    });
  }
  var refreshReviewsBtn = $("reviews-refresh");
  if (refreshReviewsBtn) refreshReviewsBtn.addEventListener("click", function () {
    setMsg("admin-reviews-msg", "");
    loadReviews();
  });

  /* ---------------- Start ---------------- */

  function boot() {
    K.repairPreviewBarPrices().then(loadProducts);
    loadOrders();
    loadReviews();
  }

  if (!z) {
    var lead = $("admin-gate-lead");
    if (lead) lead.textContent = "The owner desk could not be reached. Check your connection and reload the page.";
    return;
  }
  z.ready().then(function (info) {
    state.info = info;
    z.auth.onChange(onAuth);
  }).catch(function (err) {
    var lead = $("admin-gate-lead");
    if (lead) lead.textContent = K.errText(err);
  });
})();
