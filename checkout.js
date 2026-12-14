/* Khaaas Chocolates checkout: the bag, the UPI QR, and the bill PDF sent on WhatsApp */
(function () {
  "use strict";
  var K = window.KHAAAS;
  var z = window.zocri;
  var $ = function (id) { return document.getElementById(id); };
  var items = []; // { table, qty, row }
  var placing = false;
  var lastTotal = null;
  var current = null; // the placed order shown on the payment stage

  var yearEl = $("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  function show(id, on) { var el = $(id); if (el) el.hidden = !on; }
  function setMsg(text, isErr) {
    var el = $("checkout-msg");
    if (!el) return;
    el.textContent = text || "";
    el.classList.toggle("is-error", !!isErr);
  }
  function setBillMsg(text, isErr) {
    var el = $("bill-msg");
    if (!el) return;
    el.textContent = text || "";
    el.classList.toggle("is-error", !!isErr);
  }
  function setBillHint(text, isErr) {
    var el = $("bill-hint");
    if (!el) return;
    el.textContent = text || "";
    el.classList.toggle("is-error", !!isErr);
  }
  function setErr(col, text) {
    var el = document.querySelector('#checkout-form [data-err="' + col + '"]');
    if (el) { el.textContent = text || ""; el.hidden = !text; }
    var input = document.querySelector('#checkout-form [name="' + col + '"]');
    if (input) {
      if (text) input.setAttribute("aria-invalid", "true"); else input.removeAttribute("aria-invalid");
    }
  }
  function clearErrors() {
    ["name", "phone", "address", "city", "pincode", "note"].forEach(function (c) { setErr(c, ""); });
  }

  function showEmpty(text) {
    show("checkout-loading", false);
    show("bag-stage", false);
    show("paid-stage", false);
    show("checkout-empty", true);
    if (text) $("checkout-empty-text").textContent = text;
  }

  function totalOf() {
    return items.reduce(function (sum, it) { return sum + K.priceOf(it.row) * it.qty; }, 0);
  }
  function countOf() {
    return items.reduce(function (sum, it) { return sum + it.qty; }, 0);
  }

  function syncUrl() {
    try {
      var q = K.cartToQuery(items);
      var next = "checkout.html" + (q ? "?cart=" + encodeURIComponent(q) : "");
      window.history.replaceState(null, "", next);
    } catch (e) { /* the bag still works without rewriting the address */ }
  }

  function renderBill() {
    var list = $("bill-lines");
    var total = totalOf();
    var count = countOf();
    if (list) {
      list.innerHTML = items.map(function (it) {
        var t = K.type(it.table);
        var title = K.productTitle(t.key, it.row.name);
        var line = K.priceOf(it.row) * it.qty;
        return "<li><span class=\"bill-name\">" + K.esc(title) + " × " + it.qty + "</span><span class=\"bill-amt\">" + K.esc(K.money(line)) + "</span></li>";
      }).join("");
    }
    var qtyEl = $("bill-qty");
    if (qtyEl) qtyEl.textContent = count + (count === 1 ? " item" : " items");
    var totalEl = $("sum-total");
    if (totalEl) {
      if (lastTotal !== null && lastTotal !== total && K.countTo) K.countTo(totalEl, lastTotal, total, { duration: 400 });
      else totalEl.textContent = K.money(total);
    }
    lastTotal = total;
    var btn = $("checkout-submit");
    if (btn && !placing) btn.textContent = "Pay " + K.money(total);
  }

  function renderBag() {
    var list = $("bag-items");
    if (!list) return;
    list.innerHTML = "";
    if (!items.length) {
      syncUrl();
      showEmpty("Your bag is empty. Add a few favourites from the shop and come back to checkout.");
      return;
    }
    items.forEach(function (it, i) {
      var t = K.type(it.table);
      var title = K.productTitle(t.key, it.row.name);
      var price = K.priceOf(it.row);
      var line = price * it.qty;
      var li = document.createElement("li");
      li.className = "bag-item";
      li.style.setProperty("--i", String(i));
      li.innerHTML =
        '<img src="' + K.esc(K.photoFor(it.row, it.table)) + '" width="72" height="72" alt="" loading="lazy">' +
        '<div class="bag-item-info">' +
          '<span class="bag-item-name">' + K.esc(title) + "</span>" +
          '<span class="bag-item-sub">' + K.esc(t.label) + " · " + K.esc(K.money(price)) + " each</span>" +
          '<div class="qty bag-qty">' +
            '<button type="button" data-minus aria-label="One less ' + K.esc(title) + '"' + (it.qty <= 1 ? " disabled" : "") + ">−</button>" +
            '<span aria-live="polite">' + it.qty + "</span>" +
            '<button type="button" data-plus aria-label="One more ' + K.esc(title) + '"' + (it.qty >= 99 ? " disabled" : "") + ">+</button>" +
          "</div>" +
        "</div>" +
        '<div class="bag-item-side">' +
          '<span class="sum-price">' + K.esc(K.money(line)) + "</span>" +
          '<button type="button" class="cart-remove">Remove</button>' +
        "</div>";
      li.querySelector("[data-minus]").addEventListener("click", function () { changeQty(i, it.qty - 1); });
      li.querySelector("[data-plus]").addEventListener("click", function () { changeQty(i, it.qty + 1); });
      li.querySelector(".cart-remove").addEventListener("click", function () { changeQty(i, 0); });
      list.appendChild(li);
    });
    var countEl = $("bag-count");
    if (countEl) {
      var n = countOf();
      countEl.textContent = n + (n === 1 ? " item" : " items");
    }
    syncUrl();
    renderBill();
  }

  function changeQty(index, qty) {
    if (placing || !items[index]) return;
    if (qty <= 0) items.splice(index, 1);
    else items[index].qty = Math.max(1, Math.min(99, qty));
    setMsg("");
    renderBag();
  }

  function loadCartFromQuery() {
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
        showEmpty("Some chocolates in your bag are not available right now. Please pick them again from the shop.");
        return;
      }
      show("checkout-loading", false);
      show("checkout-empty", false);
      show("paid-stage", false);
      show("bag-stage", true);
      renderBag();
    });
  }

  function loadCart() {
    var params = new URLSearchParams(window.location.search);
    var orderId = params.get("order") || "";
    if (!orderId) { loadCartFromQuery(); return; }
    if (!z) {
      $("checkout-loading").innerHTML = '<p class="loading-line">Checkout could not be reached. Check your connection and reload the page.</p>';
      return;
    }
    z.table("orders").get(orderId).then(function (row) {
      if (!row) return false;
      var lines = K.orderLines(row);
      var total = K.orderTotal(row);
      if (!lines.length || !total) return false;
      items = lines.map(function (l) {
        return { table: l.type.table, qty: l.qty, row: { name: l.name, price: l.unit } };
      });
      var ref = K.orderRef(row);
      var created = row.createdAt ? new Date(row.createdAt).getTime() : Date.now();
      if (isNaN(created)) created = Date.now();
      show("checkout-loading", false);
      show("checkout-empty", false);
      show("bag-stage", false);
      showPaidStage(row, ref, created, upiUri(total, ref), total);
      return true;
    }).catch(function () { return false; }).then(function (ok) {
      if (!ok) loadCartFromQuery();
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

  function phoneText(phone) {
    var d = String(phone || "").replace(/\D/g, "");
    if (d.length === 12 && d.indexOf("91") === 0) return "+91 " + d.slice(2, 7) + " " + d.slice(7);
    return String(phone || "");
  }

  function refCode(ref) {
    return String(ref || "").replace(/^#/, "");
  }

  function buildReceiptText(order, ref, dateMs, total, mode, fileName, attached) {
    var lines = [];
    var paid = mode === "upi";
    lines.push("Khaaas Chocolates: Order Bill");
    lines.push("Order " + ref);
    lines.push(K.formatDateTime(dateMs));
    lines.push("Payment: " + (paid ? "PAID by UPI (" + K.shop.upiId + ")" : "Pay on delivery"));
    lines.push("");
    order.items.forEach(function (it) {
      var t = K.type(it.table);
      var title = K.productTitle(t.key, it.row.name);
      var price = K.priceOf(it.row);
      lines.push(it.qty + " x " + title + ": " + K.money(price * it.qty));
    });
    lines.push("");
    lines.push((paid ? "Total paid: " : "Total to pay: ") + K.money(total));
    lines.push("");
    lines.push("Name: " + (order.row.name || ""));
    lines.push("Phone: " + phoneText(order.row.phone));
    lines.push("Address: " + [order.row.address, order.row.city, order.row.pincode].filter(Boolean).join(", "));
    if (order.row.note) lines.push("Note: " + order.row.note);
    lines.push("");
    lines.push("Bill PDF: " + fileName + (attached ? " (attached with this message)" : " (downloaded, attaching it here)"));
    return lines.join("\n");
  }

  function fallbackWaLink(text) {
    return "https://wa.me/" + String(K.shop.whatsapp).replace(/\D/g, "") + "?text=" + encodeURIComponent(text);
  }

  function waLinkFor(text) {
    var fallback = fallbackWaLink(text);
    try {
      if (z && z.whatsapp && typeof z.whatsapp.link === "function") {
        var out = z.whatsapp.link(K.shop.whatsapp, text);
        if (typeof out === "string" && out) return Promise.resolve(out);
        if (out && typeof out.then === "function") {
          return out.then(function (url) { return url || fallback; }).catch(function () { return fallback; });
        }
      }
    } catch (e) { /* use the plain chat link below */ }
    return Promise.resolve(fallback);
  }

  function upiUri(amountMinor, ref) {
    var amt = (amountMinor / 100).toFixed(2);
    var note = "Khaaas Order " + refCode(ref);
    return "upi://pay?pa=" + encodeURIComponent(K.shop.upiId) +
      "&pn=" + encodeURIComponent(K.shop.name) +
      "&am=" + encodeURIComponent(amt) +
      "&cu=INR&tn=" + encodeURIComponent(note);
  }

  function qrUnavailable() {
    var img = $("pay-qr");
    if (img) img.hidden = true;
    var frame = img && img.parentElement;
    if (frame) frame.hidden = true;
    var fb = $("qr-fallback");
    if (fb) {
      var idEl = $("qr-fallback-upi");
      if (idEl) idEl.textContent = K.shop.upiId;
      fb.hidden = false;
    }
  }

  function renderQr(upi) {
    var img = $("pay-qr");
    if (!img) return;
    function done(url) {
      if (typeof url === "string" && url) {
        img.hidden = false;
        img.onerror = qrUnavailable;
        img.src = url;
      } else {
        qrUnavailable();
      }
    }
    try {
      if (z && z.qr && typeof z.qr.url === "function") {
        var out = z.qr.url(upi);
        if (out && typeof out.then === "function") out.then(done).catch(qrUnavailable);
        else done(out);
        return;
      }
    } catch (e) { /* show the UPI ID instead */ }
    qrUnavailable();
  }

  /* ---------- The bill PDF ---------- */

  function billData(order, mode) {
    return {
      shop: K.shop,
      ref: order.ref,
      dateMs: order.dateMs,
      payment: mode,
      total: order.total,
      customer: {
        name: order.row.name || "",
        phone: phoneText(order.row.phone),
        address: order.row.address || "",
        city: order.row.city || "",
        pincode: order.row.pincode || "",
        note: order.row.note || ""
      },
      items: order.items.map(function (it) {
        var t = K.type(it.table);
        var unit = K.priceOf(it.row);
        return { title: K.productTitle(t.key, it.row.name), qty: it.qty, unit: unit, line: unit * it.qty };
      })
    };
  }

  function preparePdf(order, mode) {
    if (order.pdfByMode[mode]) return Promise.resolve(order.pdfByMode[mode]);
    if (order.pdfPendingByMode[mode]) return order.pdfPendingByMode[mode];
    if (!window.KHAAAS_BILL) return Promise.reject(new Error("The bill maker did not load."));
    var p = window.KHAAAS_BILL.build(billData(order, mode)).then(function (blob) {
      var fileName = "Khaaas-Bill-" + refCode(order.ref) + ".pdf";
      var file = null;
      try { file = new File([blob], fileName, { type: "application/pdf" }); } catch (e) { file = null; }
      var out = { blob: blob, file: file, url: URL.createObjectURL(blob), fileName: fileName };
      order.pdfPendingByMode[mode] = null;
      order.pdfByMode[mode] = out;
      return out;
    }, function (err) {
      order.pdfPendingByMode[mode] = null;
      throw err;
    });
    order.pdfPendingByMode[mode] = p;
    return p;
  }

  function supportsFileShare() {
    try {
      if (!navigator.share || !navigator.canShare || !window.File) return false;
      var probe = new File(["%PDF-1.4"], "bill.pdf", { type: "application/pdf" });
      return !!navigator.canShare({ files: [probe] });
    } catch (e) { return false; }
  }

  function sharePdf(pdf, text, title) {
    if (!pdf || !pdf.file || !navigator.share) return Promise.resolve("failed");
    try {
      return navigator.share({ files: [pdf.file], title: title, text: text }).then(function () {
        return "shared";
      }).catch(function (err) {
        if (err && err.name === "AbortError") return "cancelled";
        return "failed";
      });
    } catch (e) { return Promise.resolve("failed"); }
  }

  function downloadFile(url, fileName) {
    try {
      var a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.rel = "noopener";
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { try { document.body.removeChild(a); } catch (e) { /* nothing to remove */ } }, 1500);
    } catch (e) { /* the Download button stays on screen */ }
  }

  function setSendLabel(text, disabled) {
    var btn = $("bill-send");
    if (!btn) return;
    btn.textContent = text;
    btn.disabled = !!disabled;
  }

  function showBillStep(order, mode) {
    var paid = mode === "upi";
    show("pay-step", false);
    show("bill-step", true);
    var titleEl = $("bill-step-title");
    if (titleEl) titleEl.textContent = paid ? "Payment done" : "Pay on delivery";
    var textEl = $("bill-step-text");
    if (textEl) {
      textEl.textContent = paid
        ? "Thank you. Your bill PDF is being made and will open on WhatsApp."
        : "Your bill PDF is being made for your pay-on-delivery order and will open on WhatsApp.";
    }
    var totalEl = $("bill-step-total");
    if (totalEl) totalEl.textContent = K.money(order.total);
    var modeEl = $("bill-step-mode");
    if (modeEl) modeEl.textContent = paid ? "Paid by UPI" : "Pay on delivery";
    var dl = $("bill-download");
    if (dl) dl.hidden = true;
    setBillMsg("");
    setBillHint("");
    setSendLabel("Preparing your bill PDF…", true);
    /* Bring the bill card back into view on phones, where the page may be scrolled to the Pay button */
    try {
      var card = document.querySelector(".qr-card") || $("bill-step");
      if (card && card.getBoundingClientRect) {
        var reduce = K.prefersReducedMotion && K.prefersReducedMotion();
        var top = Math.max(0, window.pageYOffset + card.getBoundingClientRect().top - 88);
        window.scrollTo({ top: top, behavior: reduce ? "auto" : "smooth" });
      }
    } catch (e) { /* the bill card is still on screen */ }
  }

  function desktopSend(order, pdf, waWin) {
    downloadFile(pdf.url, pdf.fileName);
    var linkPromise = order.waLink
      ? Promise.resolve(order.waLink)
      : waLinkFor(buildReceiptText(order, order.ref, order.dateMs, order.total, order.payment, pdf.fileName, false));
    return linkPromise.then(function (link) {
      order.waLink = link;
      var opened = false;
      if (waWin && !waWin.closed) {
        try {
          waWin.opener = null;
          waWin.location.href = link;
          opened = true;
        } catch (e) { opened = false; }
      }
      if (current !== order) return;
      if (opened) {
        setBillHint("Your bill PDF has been downloaded and WhatsApp opened with your bill receipt. Attach the downloaded PDF in the chat and press send.", false);
      } else {
        setBillHint("Your bill PDF has been downloaded. Tap the button below to open WhatsApp, then attach the downloaded PDF in the chat and press send.", false);
      }
    }).catch(function () {
      if (current !== order) return;
      setBillHint("Your bill PDF has been downloaded. Tap the button below to open WhatsApp, then attach the downloaded PDF in the chat and press send.", false);
    });
  }

  function openWaChat(order) {
    function go(link) {
      order.waLink = link;
      var w = null;
      try { w = window.open(link, "_blank"); } catch (e) { w = null; }
      if (!w) window.location.href = link;
      var file = order.pdf ? order.pdf.fileName : "bill PDF";
      setBillHint("WhatsApp opened with your bill receipt. Attach the downloaded PDF (" + file + ") in the chat and press send.", false);
    }
    if (order.waLink) { go(order.waLink); return; }
    var text = buildReceiptText(order, order.ref, order.dateMs, order.total, order.payment, order.pdf ? order.pdf.fileName : "", false);
    waLinkFor(text).then(go).catch(function () {
      setBillMsg("WhatsApp could not be opened. Call the shop on " + K.shop.phoneText + ".", true);
    });
  }

  function confirmPayment(mode) {
    var order = current;
    if (!order || order.busy) return;
    order.busy = true;
    order.payment = mode;

    var canShareNow = supportsFileShare();
    var waWin = null;
    if (!canShareNow) {
      /* Open the WhatsApp tab now, inside the tap, so the browser does not block it later */
      try { waWin = window.open("", "_blank"); } catch (e) { waWin = null; }
    }

    var cached = order.pdfByMode[mode];
    var sharePromise = null;
    if (canShareNow && cached && cached.file) {
      /* The PDF was made while the customer was paying, so share right inside the tap */
      var earlyText = buildReceiptText(order, order.ref, order.dateMs, order.total, mode, cached.fileName, true);
      sharePromise = sharePdf(cached, earlyText, "Khaaas Chocolates bill " + order.ref);
    }

    showBillStep(order, mode);

    var fileName = "Khaaas-Bill-" + refCode(order.ref) + ".pdf";
    var chatText = buildReceiptText(order, order.ref, order.dateMs, order.total, mode, fileName, false);
    var linkPromise = waLinkFor(chatText).catch(function () { return fallbackWaLink(chatText); });

    preparePdf(order, mode).then(function (pdf) {
      if (current !== order) return;
      var dl = $("bill-download");
      if (dl) { dl.href = pdf.url; dl.download = pdf.fileName; dl.hidden = false; }
      setSendLabel(canShareNow ? "Send bill PDF on WhatsApp" : "Open WhatsApp with my bill PDF", false);
      return linkPromise.then(function (link) {
        if (current !== order) return;
        order.waLink = link;
        var attempt = sharePromise;
        if (!attempt && canShareNow && pdf.file) {
          var shareText = buildReceiptText(order, order.ref, order.dateMs, order.total, mode, pdf.fileName, true);
          attempt = sharePdf(pdf, shareText, "Khaaas Chocolates bill " + order.ref);
        }
        if (!attempt) return desktopSend(order, pdf, waWin);
        return attempt.then(function (res) {
          if (current !== order) return;
          if (res === "shared") {
            setBillHint("Your bill PDF is opening on WhatsApp. Press send in the chat so the shop gets your bill.", false);
          } else if (res === "cancelled") {
            setBillHint("Sharing was cancelled. Tap the button below to send your bill PDF on WhatsApp again.", false);
          } else {
            return desktopSend(order, pdf, waWin);
          }
        });
      });
    }).catch(function (err) {
      if (waWin && !waWin.closed) { try { waWin.close(); } catch (e) { /* nothing to close */ } }
      if (current !== order) return;
      setSendLabel("Try again", false);
      setBillMsg("We could not make your bill PDF just now. " + K.errText(err), true);
    }).then(function () {
      if (current === order) order.busy = false;
    });
  }

  function sendAgain() {
    var order = current;
    if (!order || order.busy) return;
    if (!order.pdf) { confirmPayment(order.payment || "upi"); return; }
    if (supportsFileShare() && order.pdf.file) {
      var shareText = buildReceiptText(order, order.ref, order.dateMs, order.total, order.payment, order.pdf.fileName, true);
      order.busy = true;
      sharePdf(order.pdf, shareText, "Khaaas Chocolates bill " + order.ref).then(function (res) {
        if (current !== order) return;
        if (res === "shared") {
          setBillHint("Your bill PDF is opening on WhatsApp. Press send in the chat so the shop gets your bill.", false);
        } else if (res === "cancelled") {
          setBillHint("Sharing was cancelled. Tap the button below to send your bill PDF on WhatsApp again.", false);
        } else {
          openWaChat(order);
        }
      }).then(function () {
        if (current === order) order.busy = false;
      });
      return;
    }
    openWaChat(order);
  }

  function showPaidStage(row, ref, dateMs, upi, total) {
    show("bag-stage", false);
    show("paid-stage", true);
    show("pay-step", true);
    show("bill-step", false);

    current = {
      row: row,
      items: items.slice(),
      ref: ref,
      dateMs: dateMs,
      total: total,
      upi: upi,
      payment: null,
      busy: false,
      waLink: null,
      pdf: null,
      pdfByMode: {},
      pdfPendingByMode: {}
    };

    try {
      window.history.replaceState(null, "", "checkout.html?order=" + encodeURIComponent(row.id || ""));
    } catch (e) { /* the page still works without rewriting the address */ }

    var kicker = $("paid-kicker");
    if (kicker) kicker.textContent = "Order " + ref + " placed";
    var amountEl = $("qr-amount");
    if (amountEl) amountEl.textContent = K.money(total);
    var upiEl = $("qr-upi");
    if (upiEl) upiEl.textContent = K.shop.upiId;
    var fallbackUpi = $("qr-fallback-upi");
    if (fallbackUpi) fallbackUpi.textContent = K.shop.upiId;

    var refEl = $("receipt-ref");
    if (refEl) refEl.textContent = ref;
    var dateEl = $("receipt-date");
    if (dateEl) dateEl.textContent = "Placed " + K.formatDateTime(dateMs);

    var list = $("receipt-items");
    if (list) {
      list.innerHTML = "";
      items.forEach(function (it, i) {
        var t = K.type(it.table);
        var title = K.productTitle(t.key, it.row.name);
        var price = K.priceOf(it.row);
        var li = document.createElement("li");
        li.className = "sum-item";
        li.style.setProperty("--i", String(i));
        li.innerHTML =
          '<img src="' + K.esc(K.photoFor(it.row, it.table)) + '" width="56" height="56" alt="" loading="lazy">' +
          "<div>" +
            '<span class="sum-name">' + K.esc(title) + "</span>" +
            '<span class="sum-sub">' + K.esc(t.label) + " · " + it.qty + " × " + K.esc(K.money(price)) + "</span>" +
          "</div>" +
          '<span class="sum-price">' + K.esc(K.money(price * it.qty)) + "</span>";
        list.appendChild(li);
      });
    }
    var totalEl = $("receipt-total");
    if (totalEl) {
      if (K.countTo) K.countTo(totalEl, 0, total, { duration: 650 });
      else totalEl.textContent = K.money(total);
    }

    var details = $("receipt-details");
    if (details) {
      details.innerHTML = "";
      function addDetail(label, valueHTML) {
        var d = document.createElement("div");
        d.innerHTML = '<span class="od-label">' + K.esc(label) + "</span>" + valueHTML;
        details.appendChild(d);
      }
      addDetail("Deliver to", '<span class="od-strong">' + K.esc(row.name || "") + "</span>");
      addDetail("Address", '<span class="od-strong">' + K.esc(row.address || "") + "<br>" + K.esc(row.city || "") + " " + K.esc(row.pincode || "") + "</span>");
      addDetail("Phone", '<a href="tel:' + K.esc(row.phone || "") + '">' + K.esc(phoneText(row.phone)) + "</a>");
      if (row.note) addDetail("Note for the shop", '<span class="od-strong">' + K.esc(row.note) + "</span>");
    }

    var track = $("track-order");
    if (track) track.href = "order.html?order=" + encodeURIComponent(row.id || "");

    renderQr(upi);

    /* Make the UPI bill PDF quietly in the background so it is ready the moment payment is confirmed */
    preparePdf(current, "upi").catch(function () { /* made again when the customer taps I have paid */ });

    var reduce = K.prefersReducedMotion && K.prefersReducedMotion();
    try { window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); } catch (e) { window.scrollTo(0, 0); }
  }

  var paidConfirm = $("paid-confirm");
  if (paidConfirm) paidConfirm.addEventListener("click", function () { confirmPayment("upi"); });
  var paidCod = $("paid-cod");
  if (paidCod) paidCod.addEventListener("click", function () { confirmPayment("cod"); });
  var billSend = $("bill-send");
  if (billSend) billSend.addEventListener("click", sendAgain);

  var form = $("checkout-form");
  if (form) form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (placing) return;
    setMsg("");
    var data = validate();
    if (!data) return;
    if (!z) { setMsg("Checkout could not be reached. Check your connection and try again.", true); return; }
    if (!items.length) { setMsg("Your bag is empty. Go back to the shop and add a few chocolates.", true); return; }

    var total = totalOf();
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
      var ref = K.orderRef(row);
      var created = row && row.createdAt ? new Date(row.createdAt).getTime() : Date.now();
      var dateMs = isNaN(created) ? Date.now() : created;
      var upi = upiUri(total, ref);
      showPaidStage(row, ref, dateMs, upi, total);
    }).catch(function (err) {
      placing = false;
      if (btn) { btn.disabled = false; btn.textContent = "Pay " + K.money(total); btn.classList.remove("is-loading"); }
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
