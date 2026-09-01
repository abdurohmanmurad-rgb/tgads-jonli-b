/* ============================================================================
   Telegram Secrets — landing mantiqi
   Ikkala sahifa (index.html va rahmat.html) shu bitta faylni ishlatadi.
   Tashqi kutubxona yoʻq.
   ============================================================================ */
(function () {
  "use strict";

  var CFG = window.CFG || {};
  var LS_UTM = "tgs_utm";
  var LS_LEAD = "tgs_lead";
  var LS_QUEUE = "tgs_queue";

  /* ------------------------------------------------------------- yordamchi -- */
  function $(id) { return document.getElementById(id); }

  function readJSON(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
  }
  function writeJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* private mode */ }
  }

  /* ------------------------------------------- UTM va reklama parametrlari -- */
  // Facebook/Telegram Ads atributsiyasi uchun. Birinchi tashrifda saqlanadi,
  // thank you page'gacha yetib boradi.
  function captureUtm() {
    var q = new URLSearchParams(location.search);
    var keys = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid", "ttclid"];
    var found = {}, has = false;
    keys.forEach(function (k) {
      var v = q.get(k);
      if (v) { found[k] = v; has = true; }
    });
    var saved = readJSON(LS_UTM, null);
    if (has) {
      found.landing_referrer = document.referrer || "";
      writeJSON(LS_UTM, found);
      return found;
    }
    return saved || { landing_referrer: document.referrer || "" };
  }
  var UTM = captureUtm();

  /* ------------------------------------------------------------- tracking -- */
  // Google Apps Script'ga yuborish. Content-Type text/plain — preflight boʻlmaydi.
  function send(payload) {
    if (!CFG.SHEETS_URL) {
      console.info("[TRACK]", payload);
      return Promise.resolve(true);
    }
    var body = JSON.stringify(payload);
    return fetch(CFG.SHEETS_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: body,
      redirect: "follow",
    })
      .then(function () { return true; })
      .catch(function () {
        // CORS yoki tarmoq muammosi — maʼlumot yoʻqolmasligi uchun no-cors bilan qayta
        return fetch(CFG.SHEETS_URL, { method: "POST", mode: "no-cors", body: body })
          .then(function () { return true; })
          .catch(function () { return false; });
      });
  }

  // Navigatsiya paytida ham yetib boradigan variant
  function sendBeacon(payload) {
    if (!CFG.SHEETS_URL) { console.info("[TRACK]", payload); return true; }
    try {
      var blob = new Blob([JSON.stringify(payload)], { type: "text/plain;charset=utf-8" });
      if (navigator.sendBeacon && navigator.sendBeacon(CFG.SHEETS_URL, blob)) return true;
    } catch (e) { /* pastdagi fallback */ }
    send(payload);
    return false;
  }

  /* ---------------------------------------------------------- A/B SAYT -- */
  // Bitta app.js ikkala saytda ham ishlaydi va oʻzini oʻzi tanib oladi.
  // Shu sababli fayllar bir-biridan farq qilmaydi — kelajakda yangilash oson.
  var SAYT = location.hostname.indexOf("tg-secrets-landing") !== -1 ? "a"
           : location.hostname.indexOf("tg-secrets-b") !== -1 ? "b"
           : location.hostname.indexOf("tg-darslik") !== -1 ? "d"
           : "test";

  /* -------------------------------------------------- Google Analytics 4 -- */
  // track() dan oʻtgan HAR BIR hodisa GA4 ga ham boradi — bitta joyda ulangani
  // uchun dubl boʻlishi mumkin emas. Nomlar GA4 tavsiyasiga moslashtirilgan.
  var GA_NOM = {
    lead:           "generate_lead",   // <- shu Key event (konversiya) boʻladi
    cta_click:      "cta_click",       // source: cta_button | play_button
    modal_closed:   "form_abandon",    // forma ochildi, lekin toʻldirilmadi
    thankyou_view:  "thankyou_view",
    video_click:    "video_click",     // Telegramga oʻtdi = voronka oxiri
    test_otdi:      "kapcha_otdi",     // kapchaga toʻgʻri javob berdi
    test_yiqildi:   "kapcha_xato",     // xato javob berdi (bloklanmaydi)
    test_davom:     "kapcha_davom"     // xato javobdan keyin baribir davom etdi
  };
  // gtag('config') sahifa ochilishida page_view ni OʻZI yuboradi.
  // Agar biz ham yuborsak — har bir sessiya 2 marta sanaladi. Shuning uchun skip.
  var GA_SKIP = { page_view: 1 };
  function gaSend(event, payload) {
    if (typeof gtag !== "function") return;
    if (GA_SKIP[event]) return;
    try {
      // Parametr nomlari GA4 dagi mavjud custom dimension'larga mos:
      // cta_location, page_variant (mentorship sahifalari ham shularni ishlatadi)
      var sahifa = String(payload.page || "");
      var p = { page_variant: (sahifa.indexOf("rahmat") !== -1 ? "rahmat" : "kok") + "-" + SAYT };
      if (payload.source) p.cta_location = payload.source;
      if (payload.rasm) p.rasm_variant = payload.rasm;          // hero A/B
      if (payload.sarlavha) p.sarlavha_variant = payload.sarlavha;  // sarlavha A/B
      gtag("event", GA_NOM[event] || event, p);
    } catch (e) { }
  }

  /* ------------------------------------------- Meta Pixel — custom eventlar -- */
  /* Ads Manager -> Customize Columns da ustun boʻlib chiqishi uchun.            */
  /* Har biri keyin Events Manager -> Custom Conversions da qoidaga bogʻlanadi.  */
  /* eventID: CAPI qoʻshilganda server ham SHU ID ni yuboradi -> dubl boʻlmaydi. */
  /* Lead hodisasi rahmat.html ichida alohida turadi (telefon boʻyicha dedup).   */
  var FB_NOM = {
    cta_click:     "CTAClick",       // formani ochdi
    modal_closed:  "FormAbandon",    // ochdi, lekin toʻldirmadi
    thankyou_view: "ThankYouView",   // rahmat sahifasiga yetdi
    video_click:   "TelegramClick",  // Telegram botga oʻtdi = voronka oxiri
    test_otdi:     "KapchaOtdi",     // kapchadan oʻtdi
    test_yiqildi:  "KapchaXato",     // xato javob (bloklanmaydi)
    test_davom:    "KapchaDavom"     // xatoga qaramay davom etdi
  };
  // Bitta sessiyada bitta hodisa bir marta sanalsin: eventID sessiyaga bogʻlanadi.
  function fbSid() {
    var s = "";
    try {
      s = sessionStorage.getItem("tgs_sid");
      if (!s) {
        s = new Date().getTime().toString(36) + Math.random().toString(36).slice(2, 8);
        sessionStorage.setItem("tgs_sid", s);
      }
    } catch (e) { s = new Date().getTime().toString(36); }
    return s;
  }
  function fbSend(event, payload) {
    if (typeof fbq !== "function") return;
    var nom = FB_NOM[event];
    if (!nom) return;
    try {
      var sahifa = String((payload && payload.page) || "");
      var p = { page_variant: (sahifa.indexOf("rahmat") !== -1 ? "rahmat" : "kok") + "-" + SAYT };
      if (payload && payload.source) p.cta_location = payload.source;
      if (payload && payload.rasm) p.rasm_variant = payload.rasm;
      if (payload && payload.sarlavha) p.sarlavha_variant = payload.sarlavha;
      fbq("trackCustom", nom, p, { eventID: nom + "_" + fbSid() });
    } catch (e) { }
  }

  /* ------------------------------------------------ OLCHA — o'z analitikamiz */
  /* olcha.js sahifada yuklangan bo'lsa, track() dan o'tgan HAR BIR hodisa
     o'z bazamizga ham boradi. Google Analytics'ga bog'liq bo'lmaymiz.
     page_view bu yerda o'tkazib yuboriladi — olcha.js uni o'zi yuboradi,
     aks holda har sessiya 2 marta sanaladi.                                   */
  var OLCHA_SKIP = { page_view: 1 };
  function olchaSend(event, payload) {
    if (typeof window.olcha !== "function") return;
    if (OLCHA_SKIP[event]) return;
    try {
      window.olcha(event, {
        tugma:  (payload && payload.source) || "",
        kapcha: (payload && payload.kapcha) || "",
        soha:   (payload && payload.soha) || "",
        tel:    (payload && payload.phone) || "",
        javob:  (payload && payload.javob) || ""
      });
    } catch (e) { }
  }

  // Hero rasm varianti: index.html dagi inline skript qoʻyadi ("a" | "b").
  // Rahmat sahifasida window'da boʻlmaydi — localStorage'dan tiklanadi.
  function heroRasm() {
    try {
      if (window.HERO_RASM) {
        sessionStorage.setItem("tgs_rasm", window.HERO_RASM);
        return window.HERO_RASM;
      }
      return sessionStorage.getItem("tgs_rasm") || "";
    } catch (e) { return window.HERO_RASM || ""; }
  }

  // Sarlavha varianti ("a" | "b") — index.html dagi inline skript qoʻyadi.
  function sarlavhaVariant() {
    try {
      if (window.SARLAVHA_VARIANT) {
        sessionStorage.setItem("tgs_sarlavha", window.SARLAVHA_VARIANT);
        return window.SARLAVHA_VARIANT;
      }
      return sessionStorage.getItem("tgs_sarlavha") || "";
    } catch (e) { return window.SARLAVHA_VARIANT || ""; }
  }

  function track(event, extra) {
    var payload = Object.assign(
      {
        event: event,
        ts: new Date().toISOString(),
        page: location.pathname,
        sayt: SAYT,                        // A/B: qaysi saytdan kelgani
        rasm: heroRasm(),                  // hero rasm varianti: a | b
        sarlavha: sarlavhaVariant(),       // sarlavha varianti: a | b
        host: location.hostname,
        ua: navigator.userAgent.slice(0, 180),
      },
      UTM,
      extra || {}
    );
    gaSend(event, payload);
    fbSend(event, payload);
    olchaSend(event, payload);
    return payload;
  }

  /* ---------------------------------------- yuborilmagan lidlar navbatchi -- */
  // Mobil internet uzilsa lid yoʻqolmasin: localStorage'ga qoʻyiladi va
  // keyingi sahifa ochilishida qayta yuboriladi.
  function enqueue(payload) {
    var q = readJSON(LS_QUEUE, []);
    q.push(payload);
    writeJSON(LS_QUEUE, q.slice(-20));
  }
  function flushQueue() {
    var q = readJSON(LS_QUEUE, []);
    if (!q.length) return;
    writeJSON(LS_QUEUE, []);
    q.forEach(function (p) {
      p.retry = true;
      send(p).catch(function () { enqueue(p); });
    });
  }
  flushQueue();

  /* ======================================================================== */
  /*  1-SAHIFA — index.html                                                   */
  /* ======================================================================== */
  var cta = $("cta");
  if (cta) {
    var form = $("form"), timerRow = $("timerRow"), clock = $("clock");
    var timerText = $("timerText"), expired = $("expired"), hint = $("hint");
    var live = $("live"), play = $("play");
    var modal = $("modal"), modalClose = $("modalClose");
    var canModal = !!(modal && typeof modal.showModal === "function");
    var nameEl = $("name"), phoneEl = $("phone"), phoneWrap = $("phoneWrap");
    // Ism maydoni ixtiyoriy: koʻk sahifada olib tashlangan, kod baribir ishlaydi.
    var firstEl = nameEl || phoneEl;
    var nameErr = $("nameErr"), phoneErr = $("phoneErr"), formErr = $("formErr");
    var kasbWrap = $("kasbWrap"), sohaErr = $("sohaErr");

    /* Tanlangan kasb. Maydon boʻlmasa boʻsh qaytadi — eski sahifalar buzilmaydi. */
    function sohaVal() {
      if (!kasbWrap) return "";
      var c = kasbWrap.querySelector('input[name="soha"]:checked');
      return c ? c.value : "";
    }
    if (kasbWrap) {
      kasbWrap.addEventListener("change", function () {
        sohaErr.textContent = "";
        kasbWrap.setAttribute("data-invalid", "false");
      });
    }

    /* ------------------------------------------------ qadamli test (kapcha) --
       YUMSHOQ VARIANT: xato javob odamni BLOKLAMAYDI.
       Uning oʻrniga «bu darslik soha egalari uchun» deb ogohlantiradi va
       tanlov beradi. Sifat signali yoʻqolmaydi — lid `kapcha` maydoni bilan
       CRM ga «togri» yoki «xato» boʻlib tushadi.                              */
    var qadam1 = $("qadam1"), qadam2 = $("qadam2"), qadam3 = $("qadam3");
    var kasbNext = $("kasbNext"), progress = $("progress");
    var tosiq = $("tosiq"), tosiqHa = $("tosiqHa"), tosiqYoq = $("tosiqYoq");
    var qadamFoot = $("qadamFoot"), javoblarEl = $("javoblar");
    var kapchaNatija = "";     // "togri" | "xato" | ""  -> lid bilan birga ketadi

    var qadamKorildi = {};
    function qadamKorsat(n) {
      [qadam1, qadam2, qadam3].forEach(function (el, i) {
        if (el) el.hidden = (i !== n - 1);
      });
      if (progress) {
        [].slice.call(progress.children).forEach(function (el, i) {
          el.className = (i < n) ? "on" : "";
        });
      }
      // Voronkaning ichki bosqichlari — har biri sessiyada bir marta.
      if (n > 1 && !qadamKorildi[n]) {
        qadamKorildi[n] = 1;
        track("forma_qadam" + n, {});
      }
    }

    if (qadam2 && !qadam1) qadamKorsat(2);

    if (qadam1) {
      [].slice.call(qadam1.querySelectorAll(".javob")).forEach(function (tugma) {
        tugma.addEventListener("click", function () {
          if (kapchaNatija) return;                 // bir marta javob beriladi

          if (tugma.getAttribute("data-togri") === "1") {
            kapchaNatija = "togri";
            tugma.classList.add("togri");
            track("test_otdi", {});
            setTimeout(function () { qadamKorsat(2); }, 260);
            return;
          }

          /* --- xato javob: bloklamaymiz, yumshoq toʻsiq koʻrsatamiz --- */
          kapchaNatija = "xato";
          tugma.classList.add("xato");
          track("test_yiqildi", { javob: (tugma.textContent || "").trim().slice(0, 40) });
          [].slice.call(qadam1.querySelectorAll(".javob")).forEach(function (x) {
            x.disabled = true; x.setAttribute("aria-disabled", "true");
          });
          if (javoblarEl) javoblarEl.style.opacity = ".55";
          if (qadamFoot) qadamFoot.hidden = true;
          if (tosiq) {
            tosiq.hidden = false;
            tosiq.scrollIntoView({ block: "nearest", behavior: "smooth" });
          }
        });
      });
    }

    // «Ha, baribir koʻraman» — davom etadi, lekin CRM da «xato» deb belgilanadi
    if (tosiqHa) {
      tosiqHa.addEventListener("click", function () {
        track("test_davom", {});
        if (tosiq) tosiq.hidden = true;
        qadamKorsat(2);
      });
    }

    // «Yoʻq, menga mos emas» — modalni yopadi
    if (tosiqYoq) {
      tosiqYoq.addEventListener("click", function () { closeForm(false); });
    }

    if (kasbNext) {
      kasbNext.addEventListener("click", function () {
        if (!sohaVal()) {
          sohaErr.textContent = "Kasbingizni tanlang";
          kasbWrap.setAttribute("data-invalid", "true");
          return;
        }
        qadamKorsat(3);
      });
    }
    var submit = $("submit"), submitText = $("submitText");

    send(track("page_view"));

    /* -------- VARIANT KOʻRSATILDI -----------------------------------------
       page_view GA4'ga yuborilmaydi (gtag oʻzi yuboradi), shuning uchun
       variantlar necha marta koʻrsatilganini alohida hodisa bilan sanaymiz.
       GA4: Events -> variant_korindi -> sarlavha_variant / rasm_variant.   */
    if (sarlavhaVariant() || heroRasm()) {
      try {
        if (typeof gtag === "function") {
          gtag("event", "variant_korindi", {
            sarlavha_variant: sarlavhaVariant() || "yoq",
            rasm_variant: heroRasm() || "yoq",
            juftlik: (sarlavhaVariant() || "-") + "/" + (heroRasm() || "-")
          });
        }
      } catch (e) { }
      try {
        if (typeof fbq === "function") {
          fbq("trackCustom", "VariantKorindi", {
            sarlavha_variant: sarlavhaVariant() || "yoq",
            rasm_variant: heroRasm() || "yoq"
          }, { eventID: "vk_" + fbSid() });
        }
      } catch (e) { }
    }

    /* ------------------------------------------------------------ taymer -- */
    // tg-darslik sahifasida taymer YOʻQ (soxta tanqislik olib tashlandi).
    // Elementlar boʻlmasa butun blok oʻtkazib yuboriladi.
    var taymerBor = !!(timerRow && clock && timerText && expired && hint);
    var left = Number(CFG.TIMER_SECONDS) > 0 ? Number(CFG.TIMER_SECONDS) : 60;
    var frozen = false;   // forma ochilgach taymer toʻxtaydi
    var tick = null;

    function paint() {
      var m = Math.floor(left / 60), s = left % 60;
      clock.textContent = (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
    }

    function expire() {
      clearInterval(tick);
      timerRow.hidden = true;
      hint.hidden = true;
      if (CFG.HIDE_CTA_ON_EXPIRE !== false) {
        cta.hidden = true;
        closeForm(true);
        expired.hidden = false;
        live.textContent = "Vaqt tugadi.";
        send(track("timer_expired"));
      } else {
        timerRow.hidden = false;
        clock.hidden = true;
        timerText.textContent = "Oxirgi imkoniyat — hozir bosing";
      }
    }

    if (taymerBor) {
    paint();
    tick = setInterval(function () {
      if (frozen) return;
      left--;
      if (left <= 0) { left = 0; paint(); expire(); return; }
      paint();
      if (left === 10) timerText.textContent = "10 soniya qoldi!";
    }, 1000);
    }
    var retryEl = $("retry");
    if (retryEl) retryEl.addEventListener("click", function () { location.reload(); });

    /* --------------------------------------- formani ochish (pop-up modal) -- */
    // Yangi brauzerlarda <dialog>.showModal() ishlatiladi: fon qoraytiriladi,
    // fokus ichida qamaladi, Escape yopadi. Eski brauzerda oddiy koʻrinish.
    var isOpen = false;
    var submitted = false;

    function lockScroll(on) {
      document.documentElement.style.overflow = on ? "hidden" : "";
    }

    function openForm(source) {
      if (isOpen) { if (firstEl) firstEl.focus(); return; }
      isOpen = true;
      frozen = true;                       // yozayotgan odamni yoʻqotmaymiz
      if (taymerBor) { timerText.textContent = "Maʼlumotlaringizni toʻldiring"; clock.hidden = true; }
      send(track("cta_click", { source: source }));

      if (canModal) {
        form.hidden = false;
        modal.showModal();
        lockScroll(true);
      } else {
        modal.setAttribute("open", "");
        form.hidden = false;
        form.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }

    function closeForm(silent) {
      if (!isOpen) return;
      isOpen = false;
      lockScroll(false);
      if (canModal && modal.open) modal.close();
      else modal.removeAttribute("open");
      form.hidden = true;
      if (submitted) return;
      // taymer davom etadi, matn tiklanadi
      frozen = false;
      if (taymerBor) {
        clock.hidden = false;
        timerText.textContent = left <= 10 ? "10 soniya qoldi!" : "1 daqiqadan soʻng video oʻchadi";
      }
      if (!silent) {
        send(track("modal_closed"));
        cta.focus({ preventScroll: true });
      }
    }

    cta.addEventListener("click", function () { openForm("cta_button"); });
    if (play) play.addEventListener("click", function () { openForm("play_button"); });
    var kartaEl = $("karta");
    if (kartaEl) kartaEl.addEventListener("click", function () { openForm("video_karta"); });
    if (modalClose) modalClose.addEventListener("click", function () { closeForm(false); });
    var yopiqClose = $("yopiqClose");
    if (yopiqClose) yopiqClose.addEventListener("click", function () { closeForm(false); });

    // Escape tugmasi <dialog>ni oʻzi yopadi — holatni sinxron ushlaymiz
    modal.addEventListener("cancel", function (e) {
      e.preventDefault();
      closeForm(false);
    });
    // fon (backdrop) bosilsa yopiladi: bosish <dialog> elementining oʻzida boʻladi
    modal.addEventListener("click", function (e) {
      if (e.target === modal) closeForm(false);
    });

    /* ------------------------------------------------- telefon maskasi -- */
    function fmt(d) {
      d = d.replace(/\D/g, "").slice(0, 9);
      return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(" ");
    }
    phoneEl.addEventListener("input", function () {
      var caretDigits = phoneEl.value.slice(0, phoneEl.selectionStart).replace(/\D/g, "").length;
      phoneEl.value = fmt(phoneEl.value);
      var pos = 0, seen = 0;
      while (pos < phoneEl.value.length && seen < caretDigits) {
        if (/\d/.test(phoneEl.value[pos])) seen++;
        pos++;
      }
      phoneEl.setSelectionRange(pos, pos);
    });
    phoneEl.addEventListener("paste", function (e) {
      e.preventDefault();
      var t = (e.clipboardData || window.clipboardData).getData("text").replace(/\D/g, "");
      if (t.indexOf("998") === 0 && t.length > 9) t = t.slice(3);
      phoneEl.value = fmt(t);
    });

    /* --------------------------------------------------------- validatsiya -- */
    function setErr(el, box, msg, wrap) {
      box.textContent = msg || "";
      el.setAttribute("aria-invalid", msg ? "true" : "false");
      if (wrap) wrap.setAttribute("data-invalid", msg ? "true" : "false");
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = nameEl ? nameEl.value.trim() : "";
      var digits = phoneEl.value.replace(/\D/g, "");
      var soha = sohaVal();
      var okName = !nameEl || name.length >= 2;
      var okSoha = !kasbWrap || !!soha;
      var okPhone = digits.length === 9;

      if (nameEl) setErr(nameEl, nameErr, okName ? "" : "Ismingizni kiriting (kamida 2 harf)");
      setErr(phoneEl, phoneErr, okPhone ? "" : "Raqamni toʻliq kiriting: 90 123 45 67", phoneWrap);
      if (kasbWrap) {
        sohaErr.textContent = okSoha ? "" : "Kasbingizni tanlang";
        kasbWrap.setAttribute("data-invalid", okSoha ? "false" : "true");
      }
      formErr.textContent = "";
      if (!okName || !okSoha || !okPhone) {
        if (!okName && nameEl) { nameEl.focus(); }
        else if (!okSoha && kasbWrap) { kasbWrap.scrollIntoView({ block: "nearest" }); }
        else { phoneEl.focus(); }
        return;
      }

      submitted = true;   // yopilganda taymer qayta ishga tushmasin
      var payload = track("lead", {
        name: name, phone: "+998" + digits, soha: soha,
        kapcha: kapchaNatija || "yoq"     // togri | xato | yoq  -> CRM sifat signali
      });
      writeJSON(LS_LEAD, { name: name, phone: "+998" + digits, soha: soha,
                           kapcha: kapchaNatija || "yoq", at: payload.ts });

      submit.disabled = true;
      submitText.textContent = "Yuborilmoqda";
      var sp = document.createElement("span");
      sp.className = "spin";
      submit.appendChild(sp);

      var done = false;
      function go() {
        if (done) return;
        done = true;
        // Vercel'da cleanUrls yoqilgan: "/rahmat" to'g'ridan-to'g'ri ochiladi va
        // 308 redirect bo'lmaydi. Lokal fayl sifatida ochilganda .html kerak.
        location.href = location.protocol === "file:" ? "rahmat.html" : "rahmat";
      }
      // sendBeacon navigatsiyadan omon qoladi — kutish ham, navbat ham kerak emas.
      // Ilgari 2.5 s taymer bor edi: sekin tarmoqda u ishga tushib lidni navbatga
      // qoʻyardi, keyin /rahmat da flushQueue uni QAYTA yuborardi -> ikkita qator.
      // Isbot: takroriy yozuvlar orasidagi farq doim 0-4 soniya edi.
      sendBeacon(payload);
      setTimeout(go, 300);
    });
  }

  /* ======================================================================== */
  /*  2-SAHIFA — rahmat.html                                                  */
  /* ======================================================================== */
  var watch = $("watch");
  if (watch) {
    var lead = readJSON(LS_LEAD, {});
    var who = $("who");
    if (who && lead.name) {
      // textContent bilan quramiz — innerHTML ishlatilsa ism orqali XSS bo'lardi
      who.textContent = "";
      who.appendChild(document.createTextNode(lead.name + ", oxirgi qadam "));
      var u = document.createElement("span");
      u.className = "u";
      var hl = document.createElement("span");
      hl.className = "hl";
      hl.textContent = "qoldi!";
      u.appendChild(hl);
      who.appendChild(u);
    }

    watch.href = CFG.TELEGRAM_URL || "#";
    send(track("thankyou_view", { name: lead.name || "", phone: lead.phone || "" }));

    watch.addEventListener("click", function () {
      // sendBeacon — havolaga oʻtish paytida ham yetib boradi
      sendBeacon(track("video_click", { name: lead.name || "", phone: lead.phone || "" }));
    });
  }

  /* ====================================================================== */
  /*  SCROLL CHUQURLIGI — 25/50/75/90 %                                     */
  /*  GA4 ning oʻz "scroll" hodisasi FAQAT 90 % da bir marta ishlaydi.      */
  /*  Landing uchun bu kam: odam qayerda toʻxtaganini bilib boʻlmaydi.      */
  /*  Nom va parametr mentorship sahifalaridagi GTM bilan bir xil:          */
  /*  scroll_depth + percent  (GA4 dagi "scroll_percent" oʻlchami shuni     */
  /*  oʻqiydi — yangi custom dimension yaratish shart emas).                */
  /* ====================================================================== */
  /*  Meta tomonida faqat 75 % yuboriladi (Scroll75) — Ads Manager ustuni      */
  /*  boʻlishi uchun shuncha yetarli, ortiqchasi pixel hajmini shishiradi.     */
  (function () {
    if (typeof gtag !== "function" && typeof fbq !== "function") return;
    var BOSQICH = [25, 50, 75, 90];
    var yuborilgan = {};
    var band = false;

    function variant() {
      return (location.pathname.indexOf("rahmat") !== -1 ? "rahmat" : "kok") + "-" + SAYT;
    }

    function tekshir() {
      band = false;
      var h = document.documentElement;
      var jami = h.scrollHeight - h.clientHeight;
      if (jami <= 0) return;                       // sahifa ekrandan qisqa
      var top = h.scrollTop || document.body.scrollTop || 0;
      var foiz = top / jami * 100;
      for (var i = 0; i < BOSQICH.length; i++) {
        var b = BOSQICH[i];
        if (foiz >= b && !yuborilgan[b]) {
          yuborilgan[b] = 1;
          try {
            if (typeof gtag === "function") {
              gtag("event", "scroll_depth", { percent: b, page_variant: variant() });
            }
          } catch (e) { }
          try {
            if (b === 75 && typeof fbq === "function") {
              fbq("trackCustom", "Scroll75", { page_variant: variant() },
                  { eventID: "Scroll75_" + fbSid() });
            }
          } catch (e) { }
        }
      }
    }

    window.addEventListener("scroll", function () {
      if (band) return;
      band = true;
      setTimeout(tekshir, 250);                    // throttle — asosiy oqimni band qilmaydi
    }, { passive: true });
  })();
})();
