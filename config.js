/* ============================================================================
   SOZLAMALAR — deploy qilishdan oldin faqat shu faylni tahrirlaysiz.
   Boshqa hech qayerda havola yoki matn hardcode qilinmagan.
   ============================================================================ */

window.CFG = {
  /* Thank you page'dagi "BEPUL VIDEONI KOʻRISH" tugmasi qayerga olib boradi.
     Hozir — YouTube'dagi bepul dars. Boshqa videoga almashtirmoqchi boʻlsangiz,
     faqat shu qatordagi havolani oʻzgartiring. */
  /* Roʻyxatdan oʻtgandan keyin odam SHU YERGA yuboriladi.
     Jonli efir Telegram kanalda boʻlsa — kanal havolasi.
     ⚠️ TEKSHIRILISHI KERAK: hozir vaqtinchalik havola turibdi. */
  TELEGRAM_URL: "https://t.me/+50kAzWqEQ0U4YjFi",

  /* Jonli efir sanasi va vaqti. Toshkent = +05:00.
     Sanoq shu qatordan oʻqiydi — oʻzgartirsangiz sayt darrov moslashadi. */
  EFIR_VAQTI: "2026-09-02T20:00:00+05:00",

  /* Google Apps Script web app URL — lidlar shu yerga tushadi.
     Qanday olish: google-apps-script.gs faylidagi yo'riqnomani o'qing.
     Bo'sh qoldirilsa sayt baribir ishlaydi, lid faqat brauzer konsoliga yoziladi. */
  SHEETS_URL: "https://script.google.com/macros/s/AKfycbyVuvT13aItagowSXa5qyN_QJ_1Z_fz50mkQY2XLrIVXlpvi3OI2LDVSHIAmFFeT-g/exec",

  /* Taymer necha soniya. TZ bo'yicha 60. */
  TIMER_SECONDS: 60,

  /* Taymer tugaganda tugma yo'qoladimi.
     true  = TZ'dagidek: tugma o'chadi, "kechikdingiz" chiqadi
     false = tugma qoladi, faqat matn kuchayadi (konversiya uchun xavfsizroq) */
  HIDE_CTA_ON_EXPIRE: true,

  /* ==========================================================================
     /mentorship sahifasi uchun
     ========================================================================== */

  /* mentorship-rahmat sahifasidagi "BONUSLARNI OLISH" tugmasi qayerga boradi.
     Yopiq kanal taklifnomasi, menejer akkaunti yoki bot. */
  MANAGER_URL: "https://t.me/+PRc6KKKYEPdmYWU6",

  /* "Win Your Money Back" bo'limidagi "kanalda batafsil" havolasi.
     Bo'sh qoldirilsa — matn qoladi, lekin havola bo'lmaydi. */
  CHANNEL_URL: "https://t.me/tgads_haqida",

  /* Defitsit ko'rsatkichi. DIQQAT: bu son avtomatik kamaymaydi.
     Har 2-3 kunda qo'lda kamaytirib turing — o'zgarmasa ishonchni yo'qotasiz. */
  SPOTS_TOTAL: 25,
  SPOTS_LEFT: 22,
};

/* ============================================================================
   OLCHA — o'z analitikamiz (Google Analytics o'rniga)
   ----------------------------------------------------------------------------
   url   — Apps Script web app havolasi (/exec bilan tugaydi)
   sayt  — dashboard'da shu nom bilan ko'rinadi
   kalit — Script Properties'dagi OLCHA_KALIT

   url BO'SH bo'lsa sayt baribir ishlaydi — hodisalar faqat brauzer konsoliga
   yoziladi (F12 -> Console -> «[OLCHA]»). Ya'ni noto'g'ri sozlash saytni
   sindirmaydi.
   ============================================================================ */
window.OLCHA = {
  url:   "https://script.google.com/macros/s/AKfycbzitIKpjCkVQk7PLIF0Bl4uIdAk1BhdaScIWxFF6FdsXJQDvbQ3WHvYcv4HhfSiXcmV/exec",
  sayt:  "tgads-jonli-b",
  kalit: ""
};
