/* Khaaas Chocolates: builds the order bill as a PDF on the device (no outside library) */
(function () {
  "use strict";

  var logoPromise = null;

  function loadLogo() {
    if (logoPromise) return logoPromise;
    logoPromise = fetch("assets/logo.jpeg").then(function (res) {
      if (!res.ok) throw new Error("logo missing");
      return res.arrayBuffer();
    }).then(function (buf) {
      var u8 = new Uint8Array(buf);
      var size = jpegSize(u8);
      return { bin: bytesToBin(u8), width: size.width, height: size.height, len: u8.length };
    }).catch(function () { return null; });
    return logoPromise;
  }

  function bytesToBin(u8) {
    var s = "", CH = 0x8000;
    for (var i = 0; i < u8.length; i += CH) {
      s += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
    }
    return s;
  }

  function jpegSize(u8) {
    if (u8.length < 4 || u8[0] !== 0xFF || u8[1] !== 0xD8) return { width: 1024, height: 1024 };
    var i = 2;
    while (i < u8.length - 9) {
      if (u8[i] !== 0xFF) { i++; continue; }
      var m = u8[i + 1];
      if (m === 0xFF) { i++; continue; }
      if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
        return { height: (u8[i + 5] << 8) | u8[i + 6], width: (u8[i + 7] << 8) | u8[i + 8] };
      }
      if (m === 0xD8 || m === 0x01 || (m >= 0xD0 && m <= 0xD9)) { i += 2; continue; }
      var len = (u8[i + 2] << 8) | u8[i + 3];
      if (len < 2) break;
      i += 2 + len;
    }
    return { width: 1024, height: 1024 };
  }

  /* The PDF uses the built-in Helvetica fonts, so keep every string plain ASCII */
  function ascii(s) {
    return String(s === null || s === undefined ? "" : s)
      .replace(/₹/g, "Rs ")
      .replace(/[×✕]/g, "x")
      .replace(/[—–]/g, "-")
      .replace(/[“”]/g, '"')
      .replace(/[‘’]/g, "'")
      .replace(/…/g, "...")
      .replace(/[^\x20-\x7E]/g, "?");
  }

  function rs(minor) {
    var v = (Number(minor) || 0) / 100;
    var whole = Math.floor(v + 1e-9);
    var paise = Math.round((v - whole) * 100);
    var s = String(whole);
    var last3 = s.slice(-3);
    var rest = s.slice(0, -3);
    if (rest) last3 = "," + last3;
    s = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + last3;
    return "Rs " + s + (paise ? "." + (paise < 10 ? "0" : "") + paise : "");
  }

  function charW(ch, bold) {
    if (ch === " ") return 0.278;
    var c = ch.charCodeAt(0);
    if (c >= 48 && c <= 57) return 0.556;
    if (ch === "." || ch === "," || ch === ":" || ch === ";" || ch === "'" || ch === "|") return 0.278;
    if (ch === "i" || ch === "l" || ch === "j" || ch === "I" || ch === "!" || ch === "(" || ch === ")" || ch === "-") return bold ? 0.333 : 0.278;
    if (ch === "m" || ch === "w" || ch === "M" || ch === "W") return 0.833;
    if (c >= 65 && c <= 90) return 0.70;
    if (c >= 97 && c <= 122) return bold ? 0.58 : 0.52;
    return 0.556;
  }

  function textW(str, bold, size) {
    var w = 0;
    for (var i = 0; i < str.length; i++) w += charW(str.charAt(i), bold);
    return w * size;
  }

  function fit(str, bold, size, maxW) {
    str = ascii(str);
    if (textW(str, bold, size) <= maxW) return str;
    while (str.length > 1 && textW(str + "...", bold, size) > maxW) str = str.slice(0, -1);
    return str + "...";
  }

  function wrap(str, bold, size, maxW) {
    var words = ascii(str).split(/\s+/).filter(Boolean);
    var lines = [], line = "";
    words.forEach(function (w) {
      var test = line ? line + " " + w : w;
      if (textW(test, bold, size) <= maxW) { line = test; return; }
      if (line) lines.push(line);
      while (textW(w, bold, size) > maxW && w.length > 1) {
        var cut = w.length - 1;
        while (cut > 1 && textW(w.slice(0, cut), bold, size) > maxW) cut--;
        lines.push(w.slice(0, cut));
        w = w.slice(cut);
      }
      line = w;
    });
    if (line) lines.push(line);
    return lines;
  }

  function pdfDate(ms) {
    try {
      return ascii(new Intl.DateTimeFormat("en-IN", {
        day: "numeric", month: "short", year: "numeric",
        hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata"
      }).format(new Date(ms)));
    } catch (e) {
      return ascii(new Date(ms).toDateString());
    }
  }

  function buildBytes(data, logo) {
    var W = 595.28, H = 841.89, M = 48, R = W - M;
    var ops = [];
    var cocoa = [0.165, 0.09, 0.067];
    var soft = [0.40, 0.32, 0.29];
    var caramel = [0.76, 0.46, 0.27];
    var cream = [0.985, 0.94, 0.91];
    var rule = [0.89, 0.82, 0.77];
    var green = [0.11, 0.48, 0.30];
    var shop = data.shop || {};
    var customer = data.customer || {};

    function num(n) { return (Math.round(n * 100) / 100).toString(); }
    function text(x, y, str, bold, size, rgb) {
      ops.push("BT /" + (bold ? "F2" : "F1") + " " + size + " Tf " + rgb.join(" ") + " rg " +
        num(x) + " " + num(y) + " Td (" + escPdf(str) + ") Tj ET");
    }
    function textRight(rightX, y, str, bold, size, rgb) {
      text(rightX - textW(str, bold, size), y, str, bold, size, rgb);
    }
    function textCenter(y, str, bold, size, rgb) {
      text((W - textW(str, bold, size)) / 2, y, str, bold, size, rgb);
    }
    function rect(x, y, w, h, rgb) {
      ops.push(rgb.join(" ") + " rg " + num(x) + " " + num(y) + " " + num(w) + " " + num(h) + " re f");
    }
    function line(x1, y1, x2, y2, rgb, lw) {
      ops.push(rgb.join(" ") + " RG " + lw + " w " + num(x1) + " " + num(y1) + " m " + num(x2) + " " + num(y2) + " l S");
    }

    /* Header: logo seal and brand on the left, bill reference on the right */
    var brandX = M;
    if (logo) {
      var box = 64;
      var scale = Math.min(box / logo.width, box / logo.height);
      var iw = logo.width * scale, ih = logo.height * scale;
      ops.push("q " + num(iw) + " 0 0 " + num(ih) + " " + num(M) + " " + num(738) + " cm /Im1 Do Q");
      brandX = M + box + 14;
    }
    text(brandX, 786, "Khaaas Chocolates", true, 23, cocoa);
    text(brandX, 769, ascii(shop.address || ""), false, 9.5, soft);
    text(brandX, 755, "Phone: " + ascii(shop.phoneText || "") + "  |  " + ascii(shop.email || ""), false, 9.5, soft);

    textRight(R, 786, "ORDER BILL", true, 15, cocoa);
    textRight(R, 769, ascii("Order " + (data.ref || "")), true, 10.5, cocoa);
    textRight(R, 755, pdfDate(data.dateMs), false, 9.5, soft);

    line(M, 726, R, 726, caramel, 1.2);

    /* Billed to */
    text(M, 704, "BILLED TO", true, 8, soft);
    var ly = 688;
    text(M, ly, fit(customer.name || "", true, 12, 260), true, 12, cocoa);
    ly -= 14;
    var colW = 270;
    wrap(customer.address || "", false, 9.5, colW).forEach(function (l) {
      text(M, ly, l, false, 9.5, cocoa);
      ly -= 12.5;
    });
    var cityLine = [customer.city, customer.pincode].filter(Boolean).join(" ");
    if (cityLine) { text(M, ly, fit(cityLine, false, 9.5, colW), false, 9.5, cocoa); ly -= 12.5; }
    if (customer.phone) { text(M, ly, fit("Phone: " + customer.phone, false, 9.5, colW), false, 9.5, soft); ly -= 12.5; }
    if (customer.note) {
      wrap("Note: " + customer.note, false, 9, colW).slice(0, 3).forEach(function (l) {
        text(M, ly, l, false, 9, soft);
        ly -= 11.5;
      });
    }

    /* Payment status */
    var paid = data.payment === "upi";
    textRight(R, 704, "PAYMENT", true, 8, soft);
    textRight(R, 688, paid ? "PAID BY UPI" : "PAY ON DELIVERY", true, 12, paid ? green : cocoa);
    textRight(R, 674, ascii(paid ? "UPI: " + (shop.upiId || "") : "Pay when your order arrives"), false, 9, soft);

    /* Items table */
    var tableTop = Math.min(ly, 672) - 22;
    var colQty = 392, colRate = 468, colAmt = R - 10;
    rect(M, tableTop - 8, R - M, 24, cream);
    text(M + 10, tableTop + 1, "ITEM", true, 8.5, cocoa);
    textRight(colQty, tableTop + 1, "QTY", true, 8.5, cocoa);
    textRight(colRate, tableTop + 1, "RATE", true, 8.5, cocoa);
    textRight(colAmt, tableTop + 1, "AMOUNT", true, 8.5, cocoa);

    var items = data.items || [];
    var rowH = items.length > 20 ? 16 : items.length > 14 ? 20 : 25;
    var size = rowH < 18 ? 9 : 10;
    var nameMax = colQty - 44 - (M + 10);
    var base = tableTop - 21;
    var ry = base;
    items.forEach(function (it) {
      text(M + 10, ry, fit(it.title, false, size, nameMax), false, size, cocoa);
      textRight(colQty, ry, String(it.qty), false, size, cocoa);
      textRight(colRate, ry, rs(it.unit), false, size, soft);
      textRight(colAmt, ry, rs(it.line), true, size, cocoa);
      line(M, ry - 7, R, ry - 7, rule, 0.5);
      ry -= rowH;
    });

    /* Total */
    line(330, ry - 3, R, ry - 3, caramel, 1);
    var totY = ry - 26;
    textRight(colRate, totY, paid ? "Total paid" : "Total to pay", true, 10.5, cocoa);
    textRight(colAmt, totY - 1, rs(data.total), true, 16, cocoa);
    if (paid) {
      textRight(colAmt, totY - 20, ascii("Paid by UPI to " + (shop.upiId || "")), false, 9, green);
    } else {
      textRight(colAmt, totY - 20, "To be paid on delivery", false, 9, soft);
    }

    /* Footer */
    line(M, 92, R, 92, rule, 0.8);
    textCenter(74, "Thank you for choosing Khaaas Chocolates. Made to be remembered.", true, 10, cocoa);
    textCenter(59, ascii((shop.address || "") + "  |  " + (shop.phoneText || "") + "  |  " + (shop.upiId || "")), false, 8.5, soft);
    textCenter(45, "This is a computer generated bill.", false, 8, soft);

    var content = ops.join("\n");
    var res = "/Resources << /Font << /F1 4 0 R /F2 5 0 R >>" + (logo ? " /XObject << /Im1 7 0 R >>" : "") + " >>";
    var objs = [];
    objs[1] = "<< /Type /Catalog /Pages 2 0 R >>";
    objs[2] = "<< /Type /Pages /Kids [3 0 R] /Count 1 >>";
    objs[3] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + num(W) + " " + num(H) + "] " + res + " /Contents 6 0 R >>";
    objs[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
    objs[5] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
    objs[6] = "<< /Length " + content.length + " >>\nstream\n" + content + "\nendstream";
    if (logo) {
      objs[7] = "<< /Type /XObject /Subtype /Image /Width " + logo.width + " /Height " + logo.height +
        " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + logo.len +
        " >>\nstream\n" + logo.bin + "\nendstream";
    }

    var out = "%PDF-1.4\n";
    var offsets = [0];
    for (var i = 1; i < objs.length; i++) {
      offsets[i] = out.length;
      out += i + " 0 obj\n" + objs[i] + "\nendobj\n";
    }
    var xref = out.length;
    out += "xref\n0 " + objs.length + "\n0000000000 65535 f \n";
    for (i = 1; i < objs.length; i++) {
      var off = String(offsets[i]);
      while (off.length < 10) off = "0" + off;
      out += off + " 00000 n \n";
    }
    out += "trailer\n<< /Size " + objs.length + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";

    var bytes = new Uint8Array(out.length);
    for (i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
    return bytes;
  }

  function escPdf(s) {
    return String(s).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  }

  function build(data) {
    return loadLogo().then(function (logo) {
      var bytes = buildBytes(data, logo);
      return new Blob([bytes], { type: "application/pdf" });
    });
  }

  window.KHAAAS_BILL = { build: build };
})();
