/* ============================================================================
   OLCHA — o'z analitikamiz. Google Analytics'siz ishlaydi.
   ----------------------------------------------------------------------------
   Nima o'lchaydi (avtomatik, hech narsa yozmasdan):
     page_view          — sahifa ochildi
     scroll_25/50/75/100— skroll chuqurligi (har biri bir marta)
     hold_15/30/60/120  — sahifada faol turgan soniyalar (hold rate)
     bosildi            — HAR BIR tugma/havola bosilishi (nomi bilan)
     chiqdi             — sahifadan ketdi (umumiy vaqt + maks skroll)
   Qo'lda chaqiriladigan:
     olcha("kapcha_ochildi"), olcha("lid", {tel:"..."}) va h.k.

   Ulash — sahifaning </body> dan oldin:
     <script>window.OLCHA = { url:"...exec", sayt:"darslik", kalit:"..." };</script>
     <script src="olcha.js" defer></script>

   Yuborish: hodisalar to'planadi va HAR 5 SONIYADA bitta so'rovda ketadi.
   Sababi: Apps Script kunlik 90 daqiqa ijro limitiga ega — har hodisani alohida
   yuborsak limit tugaydi. Batching so'rovlar sonini ~6 barobar kamaytiradi.
   ============================================================================ */
(function (win, doc) {
  "use strict";

  var C = win.OLCHA || {};
  if (!C.url) {
    // Manzil berilmasa sayt buzilmasin — faqat konsolga yozamiz.
    win.olcha = function (e, p) { try { console.info("[OLCHA]", e, p || {}); } catch (x) {} };
    return;
  }

  /* --------------------------------------------------------------- sozlash -- */
  var FLUSH_MS      = 5000;   // har necha ms da yuborish
  var FLUSH_SONI    = 15;     // navbatda shuncha hodisa to'plansa — darhol yuborish
  var NAVBAT_MAX    = 60;     // localStorage'dagi navbat chegarasi (offline uchun)
  var LS_NAVBAT     = "olcha_navbat";
  var LS_VID        = "olcha_vid";
  var SS_SID        = "olcha_sid";
  var LS_UTM        = "olcha_utm";

  /* ------------------------------------------------------- kichik yordamchi -- */
  function oq(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
  function yoz(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function id() {
    return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
  }

  /* ---------------------------------------------------- kim va qaysi sessiya -- */
  // vid — qurilma (1 yil qoladi, localStorage). sid — bitta tashrif (tab yopilsa tugaydi).
  var vid, sid;
  try {
    vid = localStorage.getItem(LS_VID);
    if (!vid) { vid = id(); localStorage.setItem(LS_VID, vid); }
  } catch (e) { vid = id(); }
  try {
    sid = sessionStorage.getItem(SS_SID);
    if (!sid) { sid = id(); sessionStorage.setItem(SS_SID, sid); }
  } catch (e) { sid = id(); }

  /* ------------------------------------------------------------------- UTM -- */
  // Birinchi tashrifda saqlanadi va rahmat sahifasigacha yetib boradi.
  function utmOl() {
    var q, saqlangan = oq(LS_UTM, null), topildi = {}, bor = false;
    try { q = new URLSearchParams(location.search); } catch (e) { return saqlangan || {}; }
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term",
     "fbclid", "gclid", "ttclid"].forEach(function (k) {
      var v = q.get(k);
      if (v) { topildi[k] = String(v).slice(0, 120); bor = true; }
    });
    if (bor) { yoz(LS_UTM, topildi); return topildi; }
    return saqlangan || {};
  }
  var UTM = utmOl();

  /* -------------------------------------------------------------- qurilma -- */
  function qurilma() {
    var w = win.innerWidth || 0;
    return w < 600 ? "mobil" : w < 1024 ? "planshet" : "desktop";
  }

  /* --------------------------------------------------------- sayt nomi va A/B */
  function saytNomi() {
    if (C.sayt) return C.sayt;
    var h = location.hostname;
    if (h.indexOf("tg-darslik") !== -1) return "darslik";
    if (h.indexOf("tg-zoom") !== -1) return "zoom";
    if (h.indexOf("tg-secrets-landing") !== -1) return "secrets-a";
    if (h.indexOf("tg-secrets-b") !== -1) return "secrets-b";
    if (h.indexOf("tg-secrets-short-video") !== -1) return "short-video";
    return h || "test";
  }
  var SAYT = saytNomi();

  // A/B variantlar index.html dagi inline skript qo'yadi. Bo'lmasa — bo'sh.
  function variant(nom, ss) {
    try {
      if (win[nom]) { sessionStorage.setItem(ss, win[nom]); return win[nom]; }
      return sessionStorage.getItem(ss) || "";
    } catch (e) { return win[nom] || ""; }
  }

  /* ============================== NAVBAT VA YUBORISH ======================== */
  var navbat = [];
  var taymer = null;
  var boshlandi = Date.now();

  function paket(hodisalar) {
    return {
      v: 1,
      kalit: C.kalit || "",
      sid: sid,
      vid: vid,
      sayt: SAYT,
      host: location.hostname,
      qurilma: qurilma(),
      ekran: (win.screen && win.screen.width ? win.screen.width : 0) + "x" +
             (win.screen && win.screen.height ? win.screen.height : 0),
      til: navigator.language || "",
      ref: doc.referrer || "",
      rasm: variant("HERO_RASM", "olcha_rasm"),
      sarlavha: variant("SARLAVHA_VARIANT", "olcha_sarlavha"),
      utm: UTM,
      ua: String(navigator.userAgent || "").slice(0, 200),
      hodisalar: hodisalar
    };
  }

  // Oddiy yuborish. text/plain — preflight (OPTIONS) bo'lmaydi, Apps Script tushunadi.
  function jonatish(paketObj, beacon) {
    var matn = JSON.stringify(paketObj);
    if (beacon) {
      try {
        var blob = new Blob([matn], { type: "text/plain;charset=utf-8" });
        if (navigator.sendBeacon && navigator.sendBeacon(C.url, blob)) return true;
      } catch (e) { /* pastga tushamiz */ }
    }
    try {
      return fetch(C.url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: matn,
        keepalive: true,
        redirect: "follow"
      }).then(function () { return true; })
        .catch(function () {
          saqlab_qoy(paketObj.hodisalar);   // internet uzildi — yo'qotmaymiz
          return false;
        });
    } catch (e) {
      saqlab_qoy(paketObj.hodisalar);
      return false;
    }
  }

  // Internet uzilganda hodisalarni localStorage'ga qo'yamiz, keyingi ochilishda ketadi.
  function saqlab_qoy(hodisalar) {
    var q = oq(LS_NAVBAT, []);
    yoz(LS_NAVBAT, q.concat(hodisalar).slice(-NAVBAT_MAX));
  }
  function saqlanganni_yubor() {
    var q = oq(LS_NAVBAT, []);
    if (!q.length) return;
    yoz(LS_NAVBAT, []);
    q.forEach(function (h) { h.qayta = 1; });
    jonatish(paket(q), false);
  }

  function yubor(beacon) {
    if (taymer) { clearTimeout(taymer); taymer = null; }
    if (!navbat.length) return;
    var h = navbat;
    navbat = [];
    jonatish(paket(h), !!beacon);
  }

  function rejalashtir() {
    if (taymer) return;
    taymer = setTimeout(function () { taymer = null; yubor(false); }, FLUSH_MS);
  }

  /* ============================== ASOSIY API =============================== */
  var yuborilgan = {};   // bir marta yuboriladigan hodisalar uchun

  function olcha(hodisa, qoshimcha, bir_marta) {
    if (!hodisa) return;
    if (bir_marta) {
      if (yuborilgan[hodisa]) return;
      yuborilgan[hodisa] = 1;
    }
    var h = { e: String(hodisa).slice(0, 60), t: Date.now() - boshlandi, p: location.pathname };
    if (qoshimcha) {
      for (var k in qoshimcha) {
        if (Object.prototype.hasOwnProperty.call(qoshimcha, k)) {
          var v = qoshimcha[k];
          h[k] = (v === null || v === undefined) ? "" : String(v).slice(0, 200);
        }
      }
    }
    navbat.push(h);
    if (navbat.length >= FLUSH_SONI) yubor(false); else rejalashtir();
    return h;
  }
  win.olcha = olcha;
  win.olchaYubor = function () { yubor(true); };   // qo'lda majburiy yuborish

  /* ============================ AVTOMATIK O'LCHOVLAR ======================= */

  /* 1. Sahifa ochildi ------------------------------------------------------- */
  olcha("page_view", {
    sarlavha_matn: (doc.title || "").slice(0, 90),
    kenglik: win.innerWidth || 0
  });
  saqlanganni_yubor();

  /* 2. Skroll chuqurligi — 25 / 50 / 75 / 100 ------------------------------- */
  var maksSkroll = 0;
  var bosqichlar = [25, 50, 75, 100];
  var skrollTaymer = null;

  function skrollHisobla() {
    var doc_h = Math.max(
      doc.body ? doc.body.scrollHeight : 0,
      doc.documentElement ? doc.documentElement.scrollHeight : 0
    );
    var kor = win.innerHeight || 0;
    var yuqori = win.pageYOffset || (doc.documentElement ? doc.documentElement.scrollTop : 0) || 0;
    // Sahifa ekrandan kichik bo'lsa — to'liq ko'rilgan hisoblanadi.
    if (doc_h <= kor) return 100;
    var foiz = Math.round(((yuqori + kor) / doc_h) * 100);
    return Math.max(0, Math.min(100, foiz));
  }

  function skrollTekshir() {
    var f = skrollHisobla();
    if (f > maksSkroll) maksSkroll = f;
    for (var i = 0; i < bosqichlar.length; i++) {
      var b = bosqichlar[i];
      if (maksSkroll >= b) olcha("scroll_" + b, { chuqurlik: b }, true);
    }
  }

  win.addEventListener("scroll", function () {
    if (skrollTaymer) return;
    skrollTaymer = setTimeout(function () { skrollTaymer = null; skrollTekshir(); }, 250);
  }, { passive: true });
  win.addEventListener("resize", function () {
    if (skrollTaymer) return;
    skrollTaymer = setTimeout(function () { skrollTaymer = null; skrollTekshir(); }, 400);
  }, { passive: true });
  setTimeout(skrollTekshir, 900);   // rasm yuklangach balandlik o'zgaradi

  /* 3. Hold rate — sahifada FAOL turgan soniyalar --------------------------- */
  // Tab fonda bo'lsa sanamaydi. Bu "hold rate" ning to'g'ri o'lchovi.
  var faolSoniya = 0;
  var oxirgiBelgi = Date.now();
  var korinadi = doc.visibilityState !== "hidden";
  var holdBosqich = [15, 30, 60, 120, 300];

  setInterval(function () {
    var hozir = Date.now();
    if (korinadi) faolSoniya += (hozir - oxirgiBelgi) / 1000;
    oxirgiBelgi = hozir;
    for (var i = 0; i < holdBosqich.length; i++) {
      if (faolSoniya >= holdBosqich[i]) {
        olcha("hold_" + holdBosqich[i], { soniya: holdBosqich[i] }, true);
      }
    }
  }, 1000);

  doc.addEventListener("visibilitychange", function () {
    var hozir = Date.now();
    if (korinadi) faolSoniya += (hozir - oxirgiBelgi) / 1000;
    oxirgiBelgi = hozir;
    korinadi = doc.visibilityState !== "hidden";
    if (!korinadi) yubor(true);   // fonda qolsa — hozir yuboramiz, keyin kech bo'ladi
  });

  /* 4. HAR BIR tugma va havola bosilishi ------------------------------------ */
  // Nom tanlash tartibi: data-olcha  ->  id  ->  matn (40 belgi).
  function nomOl(el) {
    var n = el.getAttribute("data-olcha");
    if (n) return n.slice(0, 60);
    if (el.id) return el.id.slice(0, 60);
    var m = (el.textContent || "").replace(/\s+/g, " ").trim();
    if (m) return m.slice(0, 40);
    var a = el.getAttribute("aria-label");
    if (a) return a.slice(0, 40);
    return el.tagName.toLowerCase();
  }

  doc.addEventListener("click", function (ev) {
    var el = ev.target;
    // Eng yaqin bosiladigan elementni topamiz (svg ichiga bosilsa ham ishlaydi).
    while (el && el !== doc.body) {
      var teg = el.tagName ? el.tagName.toLowerCase() : "";
      if (teg === "button" || teg === "a" ||
          el.getAttribute && (el.getAttribute("role") === "button" || el.hasAttribute("data-olcha"))) {
        var qosh = {
          tugma: nomOl(el),
          teg: teg,
          sinf: (el.className && typeof el.className === "string" ? el.className : "").slice(0, 60)
        };
        if (teg === "a") qosh.manzil = (el.getAttribute("href") || "").slice(0, 160);
        olcha("bosildi", qosh);
        return;
      }
      el = el.parentNode;
    }
  }, true);

  /* 5. Sahifadan chiqish ---------------------------------------------------- */
  var chiqdi = false;
  function chiqish() {
    if (chiqdi) return;
    chiqdi = true;
    var hozir = Date.now();
    if (korinadi) faolSoniya += (hozir - oxirgiBelgi) / 1000;
    skrollTekshir();
    olcha("chiqdi", {
      soniya: Math.round(faolSoniya),
      maks_skroll: maksSkroll,
      umumiy_soniya: Math.round((hozir - boshlandi) / 1000)
    });
    yubor(true);
  }
  win.addEventListener("pagehide", chiqish);
  win.addEventListener("beforeunload", chiqish);

  /* 6. JavaScript xatolari — sayt buzilsa bilib turamiz ---------------------- */
  win.addEventListener("error", function (ev) {
    olcha("js_xato", {
      xabar: String(ev.message || "").slice(0, 120),
      fayl: String(ev.filename || "").split("/").pop().slice(0, 60),
      qator: ev.lineno || 0
    }, true);
  });

})(window, document);
