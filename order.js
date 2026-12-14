/* Khaaas Chocolates: order status and the review offered after ordering */
(function () {
  "use strict";
  var K = window.KHAAAS;
  var z = window.zocri;
  var $ = function (id) { return document.getElementById(id); };
  var STEPS = [
    { key: "new", label: "Order placed" },
    { key: "confirmed", label: "Confirmed" },
    { key: "out_for_delivery", label: "Out for delivery" },
    { key: "delivered", label: "Delivered" }
  ];

  var yearEl = $("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  function show(id, on) { var el = $(id); if (el) el.hidden = !on; }
  function esc(s) { return K.esc(s); }

  function showMissing(text) {
    show("order-loading", false);
    show("order-view", false);
    show("order-missing", true);
    if (text) $("order-missing-text").textContent = text;
  }

  function renderTracker(status) {
    var box = $("order-tracker");
    if (!box) return;
    if (status === "cancelled") { box.hidden = true; return; }
    box.hidden = false;
    var current = 0;
    for (var i = 0; i < STEPS.length; i++) if (STEPS[i].key === status) current = i;
    box.innerHTML = STEPS.map(function (s, i) {
      var cls = "tracker-step" + (i <= current ? " is-done" : "") + (i === current ? " is-current" : "");
      return '<div class="' + cls + '"' + (i === current ? ' aria-current="step"' : "") + '><span class="tracker-dot" aria-hidden="true"></span><span class="tracker-label">' + esc(s.label) + "</span></div>";
    }).join("");
  }

  function renderOrder(row) {
    var status = row.status || "new";
    var words = K.statusWords[status] || "Order placed";
    var firstName = String(row.name || "").trim().split(/\s+/)[0] || "friend";

    show("order-loading", false);
    show("order-missing", false);
    show("order-view", true);

    $("order-title").textContent = status === "cancelled" ? "This order was cancelled." : "Thank you, " + firstName + ".";
    $("order-lead").textContent = status === "cancelled"
      ? "Call the shop on +91 94689 25294 if you have any questions or would like to order again."
      : status === "delivered"
        ? "We hope every bite was memorable. You can leave a review on this page."
        : "Your chocolates are being prepared by hand. Pay on delivery when your order arrives.";
    show("order-sample", !!row.sample);

    $("order-ref").textContent = "Order " + K.orderRef(row);
    $("order-date").textContent = "Placed " + K.formatDateTime(row.createdAt);
    var pill = $("order-status");
    pill.textContent = words;
    pill.className = "status-pill status-" + status;

    renderTracker(status);
    show("order-cancelled", status === "cancelled");

    var list = $("order-items");
    list.innerHTML = "";
    K.orderLines(row).forEach(function (line, i) {
      var title = K.productTitle(line.type.key, line.name);
      var li = document.createElement("li");
      li.className = "sum-item";
      li.style.setProperty("--i", String(i));
      li.innerHTML =
        '<img src="' + esc(K.photoFor({ name: line.name }, line.type.key)) + '" width="56" height="56" alt="" loading="lazy">' +
        "<div>" +
          '<span class="sum-name">' + line.qty + " × " + esc(title) + "</span>" +
          '<span class="sum-sub">' + esc(line.type.label) + (line.unit ? " · " + esc(K.money(line.unit)) + " each" : "") + "</span>" +
        "</div>" +
        '<span class="sum-price">' + esc(line.unit ? K.money(line.unit * line.qty) : "Price not set") + "</span>";
      list.appendChild(li);
    });
    var total = K.orderTotal(row);
    var totalEl = $("order-total");
    if (total > 0) {
      if (K.countTo) K.countTo(totalEl, 0, total, { duration: 850 });
      else totalEl.textContent = K.money(total);
    } else {
      totalEl.textContent = "To be confirmed";
    }

    var details = $("order-details");
    details.innerHTML = "";
    function addDetail(label, valueHTML) {
      var d = document.createElement("div");
      d.innerHTML = '<span class="od-label">' + esc(label) + "</span>" + valueHTML;
      details.appendChild(d);
    }
    addDetail("Deliver to", '<span class="od-strong">' + esc(row.name || "") + "</span>");
    addDetail("Address", '<span class="od-strong">' + esc(row.address || "") + "<br>" + esc(row.city || "") + " " + esc(row.pincode || "") + "</span>");
    addDetail("Phone", '<a href="tel:' + esc(row.phone || "") + '">' + esc(row.phone || "") + "</a>");
    if (row.note) addDetail("Note for the shop", '<span class="od-strong">' + esc(row.note) + "</span>");
  }

  function start() {
    var params = new URLSearchParams(window.location.search);
    var id = params.get("order") || "";
    var reviewRoot = document.querySelector("[data-review-root]");
    if (reviewRoot) reviewRoot.setAttribute("data-return-to", window.location.pathname + window.location.search);
    K.mountReview(reviewRoot, { shopHref: "index.html#shop" });

    if (!id) { showMissing(); return; }
    if (!z) {
      $("order-loading").innerHTML = '<p class="loading-line">Your order could not be loaded. Check your connection and reload the page.</p>';
      return;
    }
    z.table("orders").get(id).then(function (row) {
      if (!row) { showMissing(); return; }
      renderOrder(row);
    }).catch(function (err) {
      showMissing("We could not load this order just now. " + K.errText(err));
    });
  }

  start();
})();
