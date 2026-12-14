/* Khaaas Chocolates checkout: reads the box from the address bar and places a pay-on-delivery order */
(function () {
  "use strict";
  var K = window.KHAAAS;
  var z = window.zocri;
  var $ = function (id) { return document.getElementById(id); };
  var items = []; // { table, qty, row }
  var placing = false;

  var yearEl = $("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  function show(id, on) { var el = $(id); if (el) el.hidden = !on; }
  function setMsg(text, isErr) {
    var el = $("checkout-msg");
    if (!el) return;
    el.textContent = text || "";
    el.classList.toggle("is-error", !!isErr);
  }
  function setErr(col, text) {
    var el = document.querySelector('#checkout-form [data-err="' + col + '"]');
    if (el) { el.textContent = text || ""; el.hidden = !text; }
    var input = document.querySelector("#checkout-form [name=\"" + col + "\"]");
    if (input) {
      if (text) input.setAttribute("aria-invalid", "true"); else input.removeAttribute("aria-invalid");
    }
  }
  function clearErrors() {
    ["name", "phone", "address", "city", "pincode", "note"].forEach(function (c) { setErr(c, ""); });
  }

  function showEmpty(text) {
    show("checkout-loading", false);
    show("checkout-grid", false);
    show("checkout-empty", true);
    if (text) $("checkout-empty-text").textContent = text;
  }

  function renderSummary() {
    var list = $("sum-items");
    list.innerHTML = "";
    var total = 0;
    items.forEach(function (it, i) {
      var t = K.type(it.table);
      var title = K.productTitle(t.key, it.row.name);
      var price = K.priceOf(it.row);
      var line = price * it.qty;
      total += line;
      var li = document.createElement("li");
      li.className = "sum-item";
      li.style.setProperty("--i", String(i));
      li.innerHTML =
        '<img src="' + K.esc(K.photoFor(it.row, it.table)) + '" width="56" height="56" alt="" loading="lazy">' +
        "<div>" +
          '<span class="sum-name">' + K.esc(title) + "</span>" +
          '<span class="sum-sub">' + K.esc(t.label) + " · " + it.qty + " × " + K.esc(K.money(price)) + "</span>" +
        "</div>" +
        '<span class="sum-price">' + K.esc(K.money(line)) + "</span>";
      list.appendChild(li);
    });
    var totalEl = $("sum-total");
    if (totalEl) {
      if (K.countTo) K.countTo(totalEl, 0, total, { duration: 700 });
      else totalEl.textContent = K.money(total);
    }
  }

  function loadCart() {
    var params = new URLSearchParams(window.location.search);
    var cart = K.queryToCart(params.get("cart") || "");
    if (!cart.length) { showEmpty(); return; }
    if (!z) {
      $("checkout-loading").innerHTML = '<p class="loading-line">Checkout could not be reached. Check your connection and reload the page.</p>';
      return;
    }
    Promise.all(cart.map(function (c) {
      return z.table(c.table).get(c.id).then(function (row) {
        return row && K.priceOf(row) > 0 ? { table: c.table, qty: c.qty, row: row } : null;
      }).catch(function () { return null; });
    })).then(function (found) {
      items = found.filter(Boolean);
      if (!items.length) {
        showEmpty("Some chocolates in your box are not available right now. Please pick them again from the shop.");
        return;
      }
      show("checkout-loading", false);
      show("checkout-empty", false);
      show("checkout-grid", true);
      renderSummary();
    });
  }

  function validate() {
    clearErrors();
    var first = null;
    function fail(col, text, el) {
      setErr(col, text);
      if (!first) first = el;
    }
    var nameEl = $("co-name"), phoneEl = $("co-phone"), addrEl = $("co-address"), cityEl = $("co-city"), pinEl = $("co-pincode"), noteEl = $("co-note");
    var name = nameEl.value.trim();
    var phoneRaw = phoneEl.value.replace(/\D/g, "");
    if (phoneRaw.length === 12 && phoneRaw.indexOf("91") === 0) phoneRaw = phoneRaw.slice(2);
    if (phoneRaw.length === 11 && phoneRaw.charAt(0) === "0") phoneRaw = phoneRaw.slice(1);
    var address = addrEl.value.trim();
    var city = cityEl.value.trim();
    var pincode = pinEl.value.replace(/\D/g, "");
    var note = noteEl.value.trim();

    if (name.length < 2) fail("name", "Enter your full name.", nameEl);
    if (!/^[6-9]\d{9}$/.test(phoneRaw)) fail("phone", "Enter a 10 digit mobile number.", phoneEl);
    if (address.length < 8) fail("address", "Enter your full delivery address, including house and area.", addrEl);
    if (city.length < 2) fail("city", "Enter your city.", cityEl);
    if (!/^\d{6}$/.test(pincode)) fail("pincode", "Enter a 6 digit pincode.", pinEl);

    if (first) {
      first.focus();
      setMsg("Please check the highlighted details.", true);
      return null;
    }
    return { name: name, phone: "+91" + phoneRaw, address: address, city: city, pincode: pincode, note: note };
  }

  var form = $("checkout-form");
  if (form) form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (placing) return;
    setMsg("");
    var data = validate();
    if (!data) return;
    if (!z) { setMsg("Checkout could not be reached. Check your connection and try again.", true); return; }
    if (!items.length) { setMsg("Your box is empty. Go back to the shop and add a few chocolates.", true); return; }

    var values = {
      name: data.name,
      phone: data.phone,
      address: data.address,
      city: data.city,
      pincode: data.pincode,
      status: "new"
    };
    if (data.note) values.note = data.note;
    K.types.forEach(function (t) {
      var lines = items.filter(function (it) { return it.table === t.table; }).map(function (it) {
        return { id: it.row.id, quantity: it.qty };
      });
      if (lines.length) values[t.items] = lines;
    });

    placing = true;
    var btn = $("checkout-submit");
    if (btn) { btn.disabled = true; btn.textContent = "Placing your order…"; btn.classList.add("is-loading"); }
    z.table("orders").add(values).then(function (row) {
      window.location.href = "order.html?order=" + encodeURIComponent(row.id);
    }).catch(function (err) {
      placing = false;
      if (btn) { btn.disabled = false; btn.textContent = "Place order · Pay on delivery"; btn.classList.remove("is-loading"); }
      if (err && err.fields) {
        err.fields.forEach(function (f) {
          if (f.column === "name" || f.column === "phone" || f.column === "address" || f.column === "city" || f.column === "pincode" || f.column === "note") {
            setErr(f.column, f.message);
          }
        });
      }
      setMsg(K.errText(err), true);
    });
  });

  K.repairPreviewBarPrices().then(loadCart);
})();
