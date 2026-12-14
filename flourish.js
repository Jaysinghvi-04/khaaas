/* Khaaas Chocolates: flourish layer
   Motion shared by every page: hero tilt, cursor aura, magnetic and liquid
   buttons, click ripples, the product flying into the box, counting totals,
   the flavour strip spotlight and the oversized footer type.
   All decorative motion is skipped under prefers-reduced-motion. */
(function () {
  "use strict";
  var K = window.KHAAAS || (window.KHAAAS = {});
  var doc = document;
  var reduceMq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var reduce = !!(reduceMq && reduceMq.matches);
  var fine = !!(window.matchMedia && window.matchMedia("(pointer: fine)").matches);
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  K.prefersReducedMotion = function () { return reduce; };

  /* ---------------- Opening curtain: hand the logo over to the dock ---------------- */

  var curtain = doc.querySelector("[data-curtain]");
  if (curtain && curtain.style.display !== "none" && !reduce) {
    doc.body.classList.add("curtain-live");
    var dockSeal = doc.querySelector(".site-header .brand-seal");
    setTimeout(function () { if (dockSeal) dockSeal.classList.add("is-landed"); }, 820);
    setTimeout(function () {
      doc.body.classList.remove("curtain-live");
      if (dockSeal) dockSeal.classList.remove("is-landed");
    }, 2300);
  }

  /* ---------------- Hero: pointer tilt and touch drag ---------------- */

  var heroArt = doc.querySelector(".hero-art");
  if (heroArt && !reduce) {
    var tilt = { cx: 0, cy: 0, raf: null, touchId: null };
    heroArt.style.transition = "transform .3s cubic-bezier(.22,1,.36,1)";
    var tiltApply = function () {
      tilt.raf = null;
      heroArt.style.transform = "perspective(1100px) rotateX(" + tilt.cx.toFixed(2) + "deg) rotateY(" + tilt.cy.toFixed(2) + "deg)";
    };
    var tiltSchedule = function () {
      if (!tilt.raf) tilt.raf = requestAnimationFrame(tiltApply);
    };
    var tiltFromPoint = function (x, y) {
      var r = heroArt.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var dx = clamp((x - r.left) / r.width - 0.5, -0.5, 0.5);
      var dy = clamp((y - r.top) / r.height - 0.5, -0.5, 0.5);
      tilt.cx = -dy * 10;
      tilt.cy = dx * 12;
      tiltSchedule();
    };
    var tiltReset = function () {
      tilt.touchId = null;
      tilt.cx = 0;
      tilt.cy = 0;
      tiltSchedule();
    };
    heroArt.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "touch") tilt.touchId = e.pointerId;
    });
    heroArt.addEventListener("pointermove", function (e) {
      if (e.pointerType === "mouse") tiltFromPoint(e.clientX, e.clientY);
      else if (e.pointerType === "touch" && e.pointerId === tilt.touchId) tiltFromPoint(e.clientX, e.clientY);
    });
    heroArt.addEventListener("pointerleave", function (e) {
      if (e.pointerType === "mouse") tiltReset();
    });
    heroArt.addEventListener("pointerup", function (e) {
      if (e.pointerType === "touch" && e.pointerId === tilt.touchId) tiltReset();
    });
    heroArt.addEventListener("pointercancel", tiltReset);
  }

  /* ---------------- Cursor aura with a soft liquid trail ---------------- */

  if (fine && !reduce) {
    var aura = doc.createElement("div");
    aura.className = "cursor-aura";
    aura.setAttribute("aria-hidden", "true");
    doc.body.appendChild(aura);
    var ax = -100, ay = -100, atx = -100, aty = -100, auraRaf = null;
    var auraTick = function () {
      ax += (atx - ax) * 0.18;
      ay += (aty - ay) * 0.18;
      aura.style.transform = "translate3d(" + ax.toFixed(1) + "px," + ay.toFixed(1) + "px,0)";
      if (Math.abs(atx - ax) > 0.2 || Math.abs(aty - ay) > 0.2) auraRaf = requestAnimationFrame(auraTick);
      else auraRaf = null;
    };
    doc.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") return;
      atx = e.clientX;
      aty = e.clientY;
      if (!aura.classList.contains("is-on")) {
        ax = atx; ay = aty;
        aura.classList.add("is-on");
      }
      var hot = e.target && e.target.closest ? e.target.closest("a, button, [data-tilt], input, select, textarea, label") : null;
      aura.classList.toggle("is-hot", !!hot);
      if (!auraRaf) auraRaf = requestAnimationFrame(auraTick);
    }, { passive: true });
    doc.documentElement.addEventListener("pointerleave", function () { aura.classList.remove("is-on"); });
    window.addEventListener("blur", function () { aura.classList.remove("is-on"); });
  }

  /* ---------------- Buttons: magnetic pull, liquid fill, click ripple ---------------- */

  function initMagnetic(el) {
    el.classList.add("is-magnetic");
    el.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") return;
      var r = el.getBoundingClientRect();
      var dx = e.clientX - (r.left + r.width / 2);
      var dy = e.clientY - (r.top + r.height / 2);
      el.style.transform = "translate(" + clamp(dx * 0.16, -5, 5).toFixed(1) + "px," + clamp(dy * 0.3, -4, 4).toFixed(1) + "px)";
    });
    el.addEventListener("pointerleave", function () { el.style.transform = ""; });
    el.addEventListener("pointercancel", function () { el.style.transform = ""; });
  }
  function trackLiquid(el) {
    el.addEventListener("pointermove", function (e) {
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      el.style.setProperty("--mx", (((e.clientX - r.left) / r.width) * 100).toFixed(1) + "%");
      el.style.setProperty("--my", (((e.clientY - r.top) / r.height) * 100).toFixed(1) + "%");
    });
  }
  if (fine && !reduce) {
    doc.addEventListener("pointerover", function (e) {
      var t = e.target && e.target.closest ? e.target.closest(".btn, .type-tab, .filter-chip, .admin-tab") : null;
      if (!t || t._khFx) return;
      t._khFx = true;
      if (t.matches(".btn-caramel, .btn-outline")) initMagnetic(t);
      if (t.matches(".btn-outline, .btn-ghost, .btn-ghost-dark, .btn-dark")) trackLiquid(t);
    });
  }
  if (!reduce) {
    doc.addEventListener("pointerdown", function (e) {
      var t = e.target && e.target.closest ? e.target.closest(".btn, .type-tab, .filter-chip, .admin-tab, .icon-btn, .cart-btn, .menu-btn") : null;
      if (!t || t.disabled) return;
      t.classList.add("has-ripple");
      var r = t.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var size = Math.max(r.width, r.height) * 2.2;
      var x = (e.clientX || r.left + r.width / 2) - r.left;
      var y = (e.clientY || r.top + r.height / 2) - r.top;
      var sp = doc.createElement("span");
      sp.className = "ripple";
      sp.setAttribute("aria-hidden", "true");
      sp.style.width = size + "px";
      sp.style.height = size + "px";
      sp.style.left = (x - size / 2) + "px";
      sp.style.top = (y - size / 2) + "px";
      t.appendChild(sp);
      setTimeout(function () { if (sp.parentNode) sp.parentNode.removeChild(sp); }, 680);
    }, { passive: true });
  }

  /* ---------------- Product flies into the box ---------------- */

  K.flyToCart = function (imgSrc, originEl) {
    if (reduce || !imgSrc) return;
    var target = doc.getElementById("cart-open");
    if (!target) return;
    var sourceImg = null;
    if (originEl && originEl.closest) {
      var scope = originEl.closest(".product-card, .product-dialog, dialog");
      if (scope) sourceImg = scope.querySelector("img");
    }
    var from = sourceImg ? sourceImg.getBoundingClientRect() : (originEl ? originEl.getBoundingClientRect() : null);
    if (!from || !from.width || !from.height) return;
    var to = target.getBoundingClientRect();
    if (!to.width) return;
    var size = Math.min(from.width, from.height, 150);
    var startX = from.left + from.width / 2 - size / 2;
    var startY = from.top + from.height / 2 - size / 2;
    var dx = (to.left + to.width / 2 - 12) - startX;
    var dy = (to.top + to.height / 2 - 12) - startY;
    var midX = dx * 0.55;
    var midY = dy * 0.55 - Math.max(70, Math.abs(dx) * 0.22);
    var img = doc.createElement("img");
    img.src = imgSrc;
    img.alt = "";
    img.setAttribute("aria-hidden", "true");
    img.className = "fly-thumb";
    img.style.left = startX + "px";
    img.style.top = startY + "px";
    img.style.width = size + "px";
    img.style.height = size + "px";
    doc.body.appendChild(img);
    var finish = function () {
      if (img.parentNode) img.parentNode.removeChild(img);
      target.classList.remove("is-received");
      void target.offsetWidth;
      target.classList.add("is-received");
      setTimeout(function () { target.classList.remove("is-received"); }, 620);
    };
    if (img.animate) {
      var anim = img.animate([
        { transform: "translate(0px, 0px) scale(1) rotate(0deg)", opacity: 1, offset: 0 },
        { transform: "translate(" + midX.toFixed(1) + "px," + midY.toFixed(1) + "px) scale(.62) rotate(-8deg)", opacity: 0.95, offset: 0.55 },
        { transform: "translate(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px) scale(.16) rotate(6deg)", opacity: 0.55, offset: 1 }
      ], { duration: 680, easing: "cubic-bezier(.3,.7,.3,1)", fill: "forwards" });
      anim.onfinish = finish;
      anim.oncancel = finish;
      setTimeout(function () { if (img.parentNode) finish(); }, 1100);
    } else {
      setTimeout(finish, 40);
    }
  };

  /* ---------------- Counting totals ---------------- */

  K.countTo = function (el, fromMinor, toMinor, opts) {
    if (!el) return;
    opts = opts || {};
    var fmt = opts.format || K.money || function (v) { return String(v); };
    var dur = opts.duration || 500;
    if (el._countRaf) { cancelAnimationFrame(el._countRaf); el._countRaf = null; }
    if (reduce || fromMinor === toMinor || typeof requestAnimationFrame !== "function") {
      el.textContent = fmt(toMinor);
      return;
    }
    var t0 = null;
    var step = function (now) {
      if (t0 === null) t0 = now;
      var p = clamp((now - t0) / dur, 0, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(Math.round(fromMinor + (toMinor - fromMinor) * eased));
      if (p < 1) el._countRaf = requestAnimationFrame(step);
      else {
        el._countRaf = null;
        el.textContent = fmt(toMinor);
      }
    };
    el._countRaf = requestAnimationFrame(step);
  };

  /* ---------------- Footer: oversized type drifts with the scroll ---------------- */

  var giant = doc.querySelector(".footer-giant-track");
  if (giant && giant.parentNode && !reduce) {
    var giantTick = false;
    var giantFrame = function () {
      giantTick = false;
      var r = giant.parentNode.getBoundingClientRect();
      var vh = window.innerHeight || 1;
      if (r.bottom < -80 || r.top > vh + 80) return;
      var p = clamp((vh - r.top) / (vh + r.height), 0, 1);
      giant.style.transform = "translate3d(" + (-p * 26).toFixed(2) + "%,0,0)";
    };
    window.addEventListener("scroll", function () {
      if (!giantTick) { giantTick = true; requestAnimationFrame(giantFrame); }
    }, { passive: true });
    window.addEventListener("resize", giantFrame);
    giantFrame();
  }

  /* ---------------- Flavour strip: spotlight follows the centre card ---------------- */

  var strip = doc.querySelector(".scene.strip");
  if (strip && !reduce) {
    var row = strip.querySelector(".strip-row");
    var cards = row ? Array.prototype.slice.call(row.querySelectorAll(".flavour-card")) : [];
    var tally = strip.querySelector(".strip-tally");
    if (row && cards.length) {
      row.classList.add("is-ready");
      var activeCard = null;
      var stripTick = false;
      var stripFrame = function () {
        stripTick = false;
        var sr = strip.getBoundingClientRect();
        var vh = window.innerHeight || 1;
        if (sr.bottom < -80 || sr.top > vh + 80) return;
        var vw = window.innerWidth || 1;
        var best = null, bestD = Infinity;
        for (var i = 0; i < cards.length; i++) {
          var c = cards[i];
          if (!c.hasAttribute("data-accent")) continue;
          var r = c.getBoundingClientRect();
          if (r.right < -40 || r.left > vw + 40) continue;
          var d = Math.abs(r.left + r.width / 2 - vw / 2);
          if (d < bestD) { bestD = d; best = c; }
        }
        if (best === activeCard) return;
        activeCard = best;
        cards.forEach(function (c) { c.classList.toggle("is-active", c === best); });
        if (best) {
          strip.style.setProperty("--flavour-tint", best.getAttribute("data-accent") || "#E6A57E");
          if (tally) {
            var numEl = best.querySelector(".flavour-num");
            var nameEl = best.querySelector("h3");
            tally.textContent = (numEl ? numEl.textContent.trim() : "") + " · " + (nameEl ? nameEl.textContent.trim() : "");
          }
        } else {
          strip.style.setProperty("--flavour-tint", "#E6A57E");
          if (tally) tally.textContent = "01 to 09";
        }
      };
      window.addEventListener("scroll", function () {
        if (!stripTick) { stripTick = true; requestAnimationFrame(stripFrame); }
      }, { passive: true });
      window.addEventListener("resize", stripFrame);
      stripFrame();
    }
  }
})();
