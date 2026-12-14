/* Khaaas Chocolates: shared flavour facts, helpers and the review form */
(function () {
  "use strict";
  var K = {};

  K.flavours = [
    { key: "almond", name: "Almond", desc: "Smooth milk chocolate with roasted almonds and a rich almond crunch." },
    { key: "nutty", name: "Nutty", desc: "Smooth milk chocolate with roasted almonds and cashews, a rich nutty crunch and kishmish." },
    { key: "kunafa", name: "Kunafa", desc: "Smooth milk chocolate with handmade pistachio paste, white chocolate and crunchy vermicelli." },
    { key: "caramel", name: "Caramel", desc: "Smooth milk chocolate with handmade caramel, fresh cream, salted butter and white chocolate." },
    { key: "oreo", name: "Oreo", desc: "Smooth milk chocolate with crunchy Oreo pieces and white chocolate, with no added sugars." },
    { key: "crackle", name: "Crackle", desc: "Smooth milk chocolate with a delightful crunch of rice balls, with no added sugars." },
    { key: "choco-biscuit", name: "Choco Biscuit", desc: "Smooth milk chocolate with a crunchy biscuit filling, with no added sugars." },
    { key: "candy-pop", name: "Candy Pop", desc: "Smooth milk chocolate with a playful crunch of colourful candies, with no added sugars." },
    { key: "tuti-fruiti", name: "Tuti Fruiti", desc: "Smooth milk chocolate with a delightful blend of tutti fruits and cherry." }
  ];

  K.types = [
    { key: "bars", table: "bars", label: "Bars", noun: "Bar", items: "bar_items", total: "bar_total", blurb: "The full flavour, slow-set into a classic bar." },
    { key: "bites", table: "bites", label: "Bites", noun: "Bites", items: "bite_items", total: "bite_total", blurb: "Small bites, big flavour, easy to share." },
    { key: "capsules", table: "capsules", label: "Capsules", noun: "Capsules", items: "capsule_items", total: "capsule_total", blurb: "A neat little capsule of your favourite flavour." }
  ];

  K.shop = {
    name: "Khaaas Chocolates",
    phone: "+919468925294",
    phoneText: "+91 94689 25294",
    whatsapp: "+919468925294",
    upiId: "9468925294@upi",
    email: "khaaaschocolates@gmail.com",
    address: "Shastri Circle, Udaipur, Rajasthan",
    mapUrl: "https://www.google.com/maps/search/?api=1&query=Shastri%20Circle%2C%20Udaipur%2C%20Rajasthan"
  };

  K.statusWords = {
    new: "Order placed",
    confirmed: "Confirmed",
    out_for_delivery: "Out for delivery",
    delivered: "Delivered",
    cancelled: "Cancelled"
  };
  K.adminStatus = ["new", "confirmed", "out_for_delivery", "delivered", "cancelled"];
  K.statusLabels = {
    new: "New",
    confirmed: "Confirmed",
    out_for_delivery: "Out for delivery",
    delivered: "Delivered",
    cancelled: "Cancelled"
  };

  K.flavourKey = function (name) {
    return String(name || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  };
  K.flavour = function (name) {
    var key = K.flavourKey(name);
    for (var i = 0; i < K.flavours.length; i++) if (K.flavours[i].key === key) return K.flavours[i];
    return null;
  };
  K.flavourIndex = function (name) {
    var key = K.flavourKey(name);
    for (var i = 0; i < K.flavours.length; i++) if (K.flavours[i].key === key) return i;
    return 99;
  };
  K.type = function (key) {
    for (var i = 0; i < K.types.length; i++) if (K.types[i].key === key || K.types[i].table === key) return K.types[i];
    return null;
  };
  K.productTitle = function (typeKey, flavourName) {
    var t = K.type(typeKey);
    return String(flavourName || "") + " " + (t ? t.noun : "");
  };
  K.priceOf = function (row) {
    var p = row && row.price;
    return typeof p === "number" && p > 0 ? p : 0;
  };

  /* Preview sample bars were added before prices were known. When the owner opens the
     Preview, fill those sample rows once with the bar prices in zocri.json samples. */
  K.previewBarPrices = {
    almond: 17900, nutty: 17900, kunafa: 19900, caramel: 18900, oreo: 18900,
    crackle: 16900, "choco-biscuit": 16900, "candy-pop": 17900, "tuti-fruiti": 16900
  };
  var previewRepairBusy = null;
  K.repairPreviewBarPrices = function () {
    if (previewRepairBusy) return previewRepairBusy;
    var z = window.zocri;
    if (!z) return Promise.resolve(0);
    previewRepairBusy = z.ready().then(function (info) {
      if (!info || info.space !== "preview") return 0;
      return z.auth.user().then(function (user) {
        if (!user || !user.owner) return 0;
        return z.table("bars").list({ limit: 50 }).then(function (rows) {
          var jobs = [];
          rows.forEach(function (row) {
            var price = K.previewBarPrices[K.flavourKey(row.name)];
            if (K.priceOf(row) > 0 || !price) return;
            jobs.push(z.table("bars").change(row.id, { price: price }, { version: row.version }).catch(function () { return null; }));
          });
          return Promise.all(jobs).then(function (done) {
            return done.filter(Boolean).length;
          });
        });
      });
    }).catch(function () { return 0; }).then(function (n) {
      previewRepairBusy = null;
      return n;
    });
    return previewRepairBusy;
  };
  K.esc = function (s) {
    return String(s === null || s === undefined ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  };
  K.errText = function (err) {
    if (err && err.code && err.message) return err.message;
    if (window.console) console.error(err);
    return "Something went wrong. Try again.";
  };
  K.money = function (minor) {
    try {
      return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2 }).format((Number(minor) || 0) / 100);
    } catch (e) {
      return "₹" + Math.round((Number(minor) || 0) / 100);
    }
  };
  K.formatDate = function (ms) {
    try {
      return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(ms));
    } catch (e) { return ""; }
  };
  K.formatDateTime = function (ms) {
    try {
      return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(ms));
    } catch (e) { return ""; }
  };
  K.starsHTML = function (n) {
    var count = Math.max(0, Math.min(5, Number(n) || 0));
    var out = '<span class="review-stars" role="img" aria-label="' + count + ' out of 5 stars">';
    for (var i = 1; i <= 5; i++) out += '<span class="' + (i <= count ? "on" : "off") + '" aria-hidden="true">' + (i <= count ? "★" : "☆") + "</span>";
    return out + "</span>";
  };

  /* Photos: owner-uploaded photo if present, otherwise the supplied poster for the flavour and type */
  K.assetKey = function (row, typeKey) {
    var key = K.flavourKey(row && row.name);
    var t = K.type(typeKey || (row && (row.__type || row.__table)) || "");
    return t && t.key === "bites" ? "bites-" + key : key;
  };
  K.photoFor = function (row, typeKey) {
    if (row && row.photo && window.zocri && window.zocri.files) {
      return /^https?:\/\//i.test(row.photo) ? row.photo : window.zocri.files.url(row.photo);
    }
    return "assets/img/" + K.assetKey(row, typeKey) + "-960.webp";
  };
  K.pictureHTML = function (row, sizes, alt, eager, isSample) {
    var fkey = K.flavourKey(row && row.name);
    var key = K.assetKey(row);
    var known = K.flavours.some(function (f) { return f.key === fkey; });
    var loading = eager ? ' loading="eager"' : ' loading="lazy"';
    if (!known || (row.photo && !isSample)) {
      return '<img src="' + K.esc(K.photoFor(row)) + '" width="1536" height="1024" alt="' + K.esc(alt) + '"' + loading + ' decoding="async">';
    }
    var widths = [640, 960, 1280, 1536];
    var webp = widths.map(function (w) { return "assets/img/" + key + "-" + w + ".webp " + w + "w"; }).join(", ");
    var avif = widths.map(function (w) { return "assets/img/" + key + "-" + w + ".avif " + w + "w"; }).join(", ");
    return '<picture><source type="image/avif" srcset="' + avif + '" sizes="' + K.esc(sizes) + '"><img src="assets/img/' + key + '-960.webp" srcset="' + webp + '" sizes="' + K.esc(sizes) + '" width="1536" height="1024" alt="' + K.esc(alt) + '"' + loading + ' decoding="async"></picture>';
  };

  /* Orders */
  K.linePrice = function (it) {
    if (!it) return 0;
    var p = it.price;
    if (p === null || p === undefined) p = it.unitMinor;
    if (p === null || p === undefined) p = it.priceMinor;
    return Number(p) || 0;
  };
  K.orderLines = function (row) {
    var lines = [];
    K.types.forEach(function (t) {
      var items = row && row[t.items];
      if (!Array.isArray(items)) return;
      items.forEach(function (it) {
        lines.push({ type: t, name: it.name || "Chocolate", qty: Number(it.quantity) || 1, unit: K.linePrice(it) });
      });
    });
    return lines;
  };
  K.orderTotal = function (row) {
    var sum = 0;
    K.types.forEach(function (t) {
      var v = row && row[t.total];
      if (typeof v === "number") sum += v;
    });
    if (sum > 0) return sum;
    return K.orderLines(row).reduce(function (acc, l) { return acc + l.unit * l.qty; }, 0);
  };
  K.orderRef = function (row) {
    return "#" + String(row && row.id || "").replace(/[^a-zA-Z0-9]/g, "").slice(-6).toUpperCase();
  };
  K.countOf = function (n, unit) {
    var u = String(unit || "").trim();
    if (!u || n === 1 || /\b(each|kg|g|ml|l|cm|m)$/i.test(u)) return n + " " + u;
    if (/\d/.test(u)) return n + " × " + u;
    if (/(s|x|z|ch|sh)$/i.test(u)) return n + " " + u + "es";
    if (/[^aeiou]y$/i.test(u)) return n + " " + u.slice(0, -1) + "ies";
    return n + " " + u + "s";
  };

  /* Cart in the address bar: bars:ROWID:2,bites:ROWID:1 */
  K.cartToQuery = function (cart) {
    return (cart || []).map(function (c) {
      var t = K.type(c.table);
      if (!t || !c.id) return null;
      var q = Math.max(1, Math.min(99, Math.round(Number(c.qty) || 1)));
      return t.table + ":" + encodeURIComponent(String(c.id)) + ":" + q;
    }).filter(Boolean).join(",");
  };
  K.queryToCart = function (text) {
    var out = [];
    String(text || "").split(",").forEach(function (part) {
      var bits = part.split(":");
      if (bits.length !== 3) return;
      var t = K.type(bits[0]);
      var id = decodeURIComponent(bits[1] || "");
      var q = Math.max(1, Math.min(99, parseInt(bits[2], 10) || 0));
      if (t && id && q > 0) out.push({ table: t.table, id: id, qty: q });
    });
    return out;
  };
  K.cartLink = function (cart) {
    return "checkout.html?cart=" + encodeURIComponent(K.cartToQuery(cart));
  };

  /* Toast */
  var toastTimer = null;
  K.showToast = function (text) {
    var el = document.getElementById("toast");
    if (!el) return;
    el.textContent = text;
    el.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("is-on"); }, 2800);
  };

  /* Sign-in buttons for the methods the app has switched on */
  K.signInButtons = function (info, opts) {
    opts = opts || {};
    var z = window.zocri;
    var ways = (info && info.signIn) || {};
    var frag = document.createDocumentFragment();
    function add(label, method, cls) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = cls;
      b.textContent = label;
      b.addEventListener("click", function () {
        z.auth.signIn({ with: method, returnTo: opts.returnTo || "/" }).catch(function (err) {
          if (err && err.code === "new-tab") return;
          if (opts.onError) opts.onError(err);
        });
      });
      frag.appendChild(b);
    }
    if (ways.google) add(opts.googleLabel || "Continue with Google", "google", opts.primaryClass || "btn btn-caramel");
    if (ways.email) add(opts.emailLabel || "Email me a sign-in code", "email", opts.secondaryClass || "btn btn-ghost");
    return frag;
  };

  /* Review panel: shown on the home page and on an order page */
  K.mountReview = function (root, opts) {
    if (!root) return;
    opts = opts || {};
    var z = window.zocri;
    var note = root.querySelector("[data-review-note]");
    var gate = root.querySelector("[data-review-gate]");
    var form = root.querySelector("[data-review-form]");
    var msg = root.querySelector("[data-review-msg]");
    var signout = root.querySelector("[data-review-signout]");
    var nameInput = form && form.querySelector('input[name="name"]');
    var wordsInput = form && form.querySelector('textarea[name="words"]');
    var flavourSelect = form && form.querySelector('select[name="flavour"]');
    var requireOrder = root.getAttribute("data-require-order") === "true";
    var returnTo = root.getAttribute("data-return-to") || "/#reviews";
    var shopHref = opts.shopHref || "index.html#shop";
    var app = null, user = null, busy = false;

    function setMsg(text, isErr) {
      if (!msg) return;
      msg.textContent = text || "";
      msg.classList.toggle("is-error", !!isErr);
    }
    function setErr(col, text) {
      var el = root.querySelector('[data-err="' + col + '"]');
      if (el) { el.textContent = text || ""; el.hidden = !text; }
    }
    function setSignedInText(who) {
      if (note) note.textContent = "Signed in as " + who + ". Thank you for ordering from Khaaas. Tell everyone how your chocolates were.";
    }
    function signOutButton(cls) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = cls;
      b.textContent = "Sign out";
      b.addEventListener("click", function () {
        z.auth.signOut().catch(function (err) { setMsg(K.errText(err), true); });
      });
      return b;
    }
    function renderGate(withShopLink) {
      if (!gate) return;
      gate.innerHTML = "";
      if (!app) return;
      var ways = app.signIn || {};
      gate.appendChild(K.signInButtons(app, {
        returnTo: returnTo,
        onError: function (err) { setMsg(K.errText(err), true); }
      }));
      if (withShopLink) {
        var a = document.createElement("a");
        a.className = "btn btn-ghost";
        a.href = shopHref;
        a.textContent = "Order chocolates";
        gate.appendChild(a);
      }
      if (user) gate.appendChild(signOutButton("btn btn-ghost"));
      if (!ways.google && !ways.email && !ways.text && !withShopLink) {
        var p = document.createElement("p");
        p.className = "review-panel-note";
        p.textContent = "Signing in is not available right now.";
        gate.appendChild(p);
      }
    }
    function showForm() {
      if (!form) return;
      if (gate) gate.innerHTML = "";
      form.hidden = false;
      setSignedInText(user.name || user.email || "your account");
      if (nameInput && !nameInput.value && user.name) nameInput.value = user.name;
      if (signout) signout.hidden = false;
    }
    function refresh() {
      if (!app) return;
      clearReviewErrors();
      if (!user) {
        if (form) form.hidden = true;
        if (note) note.textContent = "Reviews are open to customers who have ordered from Khaaas. Sign in to continue.";
        renderGate(false);
        return;
      }
      if (!requireOrder) { showForm(); return; }
      if (note) note.textContent = "Checking your orders…";
      if (gate) gate.innerHTML = "";
      if (form) form.hidden = true;
      z.table("orders").list({ limit: 100 }).then(function (rows) {
        if (!user || user !== z.auth.current) return;
        var ordered = rows.some(function (r) { return r.mine; });
        if (ordered) {
          showForm();
        } else {
          if (note) note.textContent = "Reviews are open to customers who have ordered from Khaaas. Place an order and come back to share how it was.";
          renderGate(true);
        }
      }).catch(function (err) {
        if (note) note.textContent = "We could not check your orders just now. Try again in a moment.";
        renderGate(true);
        setMsg(K.errText(err), true);
      });
    }
    function clearReviewErrors() {
      setErr("stars", "");
      setErr("words", "");
    }

    if (!z) {
      if (note) note.textContent = "Reviews are unavailable right now. Check your connection and reload the page.";
      return;
    }
    z.ready().then(function (info) {
      app = info;
      z.auth.onChange(function (u, noteObj) {
        if (noteObj && noteObj.message) setMsg(noteObj.message, true);
        user = u || null;
        if (form && !form.hidden) { /* keep form state */ }
        refresh();
      });
    }).catch(function (err) {
      if (note) note.textContent = K.errText(err);
    });

    if (signout) signout.addEventListener("click", function () {
      z.auth.signOut().catch(function (err) { setMsg(K.errText(err), true); });
    });

    if (form) form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (busy) return;
      setMsg("");
      clearReviewErrors();
      var picked = form.querySelector('input[type="radio"]:checked');
      var words = wordsInput ? wordsInput.value.trim() : "";
      var bad = false;
      if (!picked) { setErr("stars", "Pick a star rating first."); bad = true; }
      if (words.length < 3) { setErr("words", "Write a few words about your chocolates."); bad = true; }
      if (bad) {
        var first = root.querySelector(".field-err:not([hidden])");
        if (first && first.scrollIntoView) first.scrollIntoView({ block: "nearest" });
        return;
      }
      var values = {
        stars: Number(picked.value),
        words: words,
        name: (nameInput && nameInput.value.trim()) || (user && user.name) || "A Khaaas customer"
      };
      if (flavourSelect && flavourSelect.value) values.flavour = flavourSelect.value;
      busy = true;
      var btn = form.querySelector('button[type="submit"]');
      if (btn) btn.disabled = true;
      z.table("reviews").add(values).then(function () {
        form.reset();
        clearReviewErrors();
        if (nameInput && user && user.name) nameInput.value = user.name;
        setMsg("Thank you. Your review is posted.");
        if (typeof opts.onPosted === "function") opts.onPosted();
      }).catch(function (err) {
        if (err && err.fields) err.fields.forEach(function (f) {
          if (f.column === "words" || f.column === "stars" || f.column === "flavour" || f.column === "name") setErr(f.column, f.message);
        });
        setMsg(K.errText(err), true);
      }).then(function () {
        busy = false;
        if (btn) btn.disabled = false;
      });
    });
  };

  window.KHAAAS = K;
})();
