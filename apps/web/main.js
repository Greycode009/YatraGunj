/* Yatragunj marketing site — language toggle, config wiring, menu, small animations. */
(function () {
  "use strict";

  var I18N = {
    ne: {
      pageTitle: "यात्रागञ्ज — नेपालगञ्जमा अटो बुक गर्नुहोस्",
      skip: "मुख्य सामग्रीमा जानुहोस्",
      menu: "मेनु",
      navLabel: "मुख्य मेनु",
      navHow: "कसरी चल्छ",
      navSafety: "सुरक्षा",
      navRider: "राइडर बन्नुहोस्",
      navContact: "सम्पर्क",
      navDownload: "एप डाउनलोड",

      heroEyebrow: "नेपालगञ्जको आफ्नै अटो एप",
      heroTitle: "नेपालगञ्जमा जहाँ पनि अटो बुक गर्नुहोस्",
      heroSub: "आफ्नो मूल्य, नजिकैका राइडर, सुरक्षित यात्रा",
      heroPassenger: "यात्री एप",
      heroRider: "राइडर एप",
      heroPoint1: "नगद · eSewa · Khalti",
      heroPoint2: "सेयर्ड यात्रा, प्रति सिट",
      altPassengerPhone: "यात्री एपमा नजिकैका राइडरका प्रस्तावहरू देखाइएको फोन",

      howEyebrow: "कसरी चल्छ",
      howTitle: "तीन सजिलो चरणमा यात्रा",
      step1Title: "पिकअप र गन्तव्यमा पिन राख्नुहोस्",
      step1Text: "नक्सामा आफू चढ्ने ठाउँ र जाने ठाउँ छान्नुहोस्।",
      step2Title: "आफ्नो भाडा प्रस्ताव गर्नुहोस्",
      step2Text: "आफूलाई ठीक लाग्ने भाडा भन्नुहोस्, वा सेयर्ड यात्रा छानेर प्रति सिट मात्र तिर्नुहोस्।",
      step3Title: "नजिकैको राइडरले स्वीकार गर्छन्",
      step3Text: "अटो कहाँ आइपुग्यो लाइभ हेर्नुहोस्, अनि नगद, eSewa वा Khalti बाट भुक्तानी गर्नुहोस्।",

      featEyebrow: "किन यात्रागञ्ज?",
      featTitle: "शहरभित्रको यात्रा, अझ सजिलो",
      feat1Title: "मोलमोलाइ गर्न मिल्ने भाडा",
      feat1Text: "भाडा तपाईं आफैं प्रस्ताव गर्नुहोस्, राइडरले स्वीकार वा अर्को मूल्य भन्न सक्छन्।",
      feat2Title: "सेयर्ड यात्रा, प्रति सिट भुक्तानी",
      feat2Text: "उही बाटोका यात्रुसँग अटो सेयर गर्नुहोस् र आफ्नो सिटको मात्र पैसा तिर्नुहोस्।",
      feat3Title: "लाइभ ट्र्याकिङ र ट्रिप कोड",
      feat3Text: "अटो कहाँ छ नक्सामा हेर्नुहोस्; ट्रिप कोड मिलेपछि मात्र यात्रा सुरु हुन्छ।",
      feat4Title: "SOS र परिवारसँग यात्रा सेयर",
      feat4Text: "आपतकालमा एक थिचाइमा SOS; आफ्नो यात्रा परिवारसँग लाइभ सेयर गर्नुहोस्।",
      feat5Title: "नगद, eSewa, Khalti",
      feat5Text: "आफूलाई सजिलो लाग्ने तरिकाले भुक्तानी गर्नुहोस्।",
      feat6Title: "नेपाली + English",
      feat6Text: "पूरै एप नेपाली वा अंग्रेजीमा चलाउनुहोस्।",

      safetyEyebrow: "सुरक्षा",
      safetyTitle: "तपाईंको सुरक्षा, हाम्रो प्राथमिकता",
      safe1Title: "SOS सूचना",
      safe1Text: "SOS थिच्नासाथ हाम्रो सपोर्ट टोली र तपाईंको आपतकालीन सम्पर्कलाई तुरुन्त खबर जान्छ।",
      safe2Title: "लाइभ लिंक सेयर",
      safe2Text: "यात्राको लाइभ लिंक पठाउनुहोस्, परिवारले तपाईं कहाँ पुग्नुभयो हेर्न सक्छन्।",
      safe3Title: "प्रमाणित राइडर",
      safe3Text: "हरेक राइडरको कागजात जाँच गरिन्छ; चढ्नुअघि अटोको नम्बर प्लेट मिलाउनुहोस्।",
      safe4Title: "दुवैतर्फ रेटिङ",
      safe4Text: "यात्री र राइडर दुवैले एकअर्कालाई रेटिङ दिन्छन्, त्यसैले सबैले राम्रो व्यवहार गर्छन्।",

      riderEyebrow: "राइडरका लागि",
      riderTitle: "आफ्नो अटोबाट कमाउनुहोस्",
      riderB1: "आफू नजिकैका यात्राका अनुरोधहरू",
      riderB2: "स्वीकार गर्नुहोस् वा आफ्नो मूल्य प्रस्ताव गर्नुहोस्",
      riderB3: "सेयर्ड यात्रा, एकै पटक धेरै यात्री",
      riderB4: "कमाइ र वालेट एकै ठाउँमा",
      riderB5: "बक्यौता अनलाइन तिर्नुहोस्",
      joinTitle: "जोडिन ३ चरण",
      join1: "राइडर एप डाउनलोड गर्नुहोस्",
      join2: "लाइसेन्स, ब्लुबुक र अटोको फोटो अपलोड गर्नुहोस्",
      join3: "स्वीकृत भएपछि कमाउन सुरु गर्नुहोस्",
      altRiderPhone: "राइडर एपमा नयाँ यात्राको अनुरोध देखाइएको फोन",

      dlEyebrow: "डाउनलोड",
      dlTitle: "एप डाउनलोड गर्नुहोस्",
      dlPassengerTitle: "यात्री एप",
      dlPassengerText: "नेपालगञ्जभित्र जहाँ पनि अटो बुक गर्न।",
      dlRiderTitle: "राइडर एप",
      dlRiderText: "अटो तथा ई-रिक्सा चालकका लागि।",
      downloadPassenger: "यात्री एप डाउनलोड गर्नुहोस्",
      downloadRider: "राइडर एप डाउनलोड गर्नुहोस्",
      comingSoon: "छिट्टै आउँदैछ",

      contactEyebrow: "सम्पर्क",
      contactTitle: "हामीलाई सम्पर्क गर्नुहोस्",
      contactSub: "प्रश्न, सुझाव वा राइडर बन्न सहयोग चाहियो? हामी सहयोग गर्न तयार छौं।",
      contactPhone: "फोन",
      contactEmail: "इमेल",
      contactAddress: "ठेगाना",

      footerTag: "नेपालगञ्जको अटो र ई-रिक्सा बुकिङ सेवा",
      footerLegal: "कानुनी जानकारी",
      footerPrivacy: "गोपनीयता नीति",
      footerTerms: "सर्तहरू",
      footerDelete: "खाता मेटाउने",

      privacyPageTitle: "गोपनीयता नीति — यात्रागञ्ज",
      termsPageTitle: "प्रयोगका सर्तहरू — यात्रागञ्ज",
      deletePageTitle: "खाता र डेटा मेटाउने — यात्रागञ्ज",
      contactSoon: "सम्पर्क विवरण छिट्टै यहाँ प्रकाशित गरिनेछ।"
    },

    en: {
      pageTitle: "Yatragunj — Book an auto in Nepalgunj",
      skip: "Skip to main content",
      menu: "Menu",
      navLabel: "Main menu",
      navHow: "How it works",
      navSafety: "Safety",
      navRider: "Become a rider",
      navContact: "Contact",
      navDownload: "Download app",

      heroEyebrow: "Nepalgunj's own auto app",
      heroTitle: "Book an auto anywhere in Nepalgunj",
      heroSub: "Your price, nearby riders, a safe trip",
      heroPassenger: "Passenger app",
      heroRider: "Rider app",
      heroPoint1: "Cash · eSewa · Khalti",
      heroPoint2: "Shared rides, per seat",
      altPassengerPhone: "Phone showing offers from nearby riders in the passenger app",

      howEyebrow: "How it works",
      howTitle: "Your trip in three easy steps",
      step1Title: "Drop a pin for pickup and destination",
      step1Text: "Pick where you are and where you're going on the map.",
      step2Title: "Offer your price",
      step2Text: "Name a fare that feels fair, or choose Shared and pay per seat.",
      step3Title: "A nearby rider accepts",
      step3Text: "Track the auto live, then pay by cash, eSewa or Khalti.",

      featEyebrow: "Why Yatragunj?",
      featTitle: "Getting around town, made easy",
      feat1Title: "Bargain-friendly prices",
      feat1Text: "You offer the fare; riders accept it or counter with their own.",
      feat2Title: "Shared rides, pay per seat",
      feat2Text: "Share an auto with people going your way and pay only for your seat.",
      feat3Title: "Live tracking & trip code",
      feat3Text: "See the auto on the map; the trip starts only when the code matches.",
      feat4Title: "SOS + share trip with family",
      feat4Text: "One-tap SOS in an emergency, and a live trip link for your family.",
      feat5Title: "Cash, eSewa, Khalti",
      feat5Text: "Pay whichever way suits you.",
      feat6Title: "नेपाली + English",
      feat6Text: "Use the whole app in Nepali or English.",

      safetyEyebrow: "Safety",
      safetyTitle: "Your safety comes first",
      safe1Title: "SOS alerts",
      safe1Text: "Pressing SOS instantly alerts our support team and your emergency contact.",
      safe2Title: "Share a live link",
      safe2Text: "Send a live trip link so your family can see where you are.",
      safe3Title: "Verified riders",
      safe3Text: "Every rider's documents are checked; match the plate number before you get in.",
      safe4Title: "Ratings both ways",
      safe4Text: "Passengers and riders rate each other, so everyone stays respectful.",

      riderEyebrow: "For riders",
      riderTitle: "Earn with your own auto",
      riderB1: "Ride requests near you",
      riderB2: "Accept or send a counter-offer",
      riderB3: "Shared trips, several passengers at once",
      riderB4: "Earnings & wallet in one place",
      riderB5: "Pay your dues online",
      joinTitle: "Join in 3 steps",
      join1: "Download the rider app",
      join2: "Upload your licence, bluebook and a photo of your auto",
      join3: "Get approved and start earning",
      altRiderPhone: "Phone showing a new ride request in the rider app",

      dlEyebrow: "Download",
      dlTitle: "Get the app",
      dlPassengerTitle: "Passenger app",
      dlPassengerText: "Book an auto anywhere in Nepalgunj.",
      dlRiderTitle: "Rider app",
      dlRiderText: "For auto and e-rickshaw drivers.",
      downloadPassenger: "Download passenger app",
      downloadRider: "Download rider app",
      comingSoon: "Coming soon",

      contactEyebrow: "Contact",
      contactTitle: "Get in touch",
      contactSub: "Questions, feedback or help becoming a rider? We're happy to help.",
      contactPhone: "Phone",
      contactEmail: "Email",
      contactAddress: "Address",

      footerTag: "Auto and e-rickshaw booking in Nepalgunj",
      footerLegal: "Legal",
      footerPrivacy: "Privacy",
      footerTerms: "Terms",
      footerDelete: "Delete account",

      privacyPageTitle: "Privacy Policy — Yatragunj",
      termsPageTitle: "Terms of Use — Yatragunj",
      deletePageTitle: "Delete your account and data — Yatragunj",
      contactSoon: "Contact details will be published here soon."
    }
  };

  var CONFIG = window.YATRAGUNJ_CONFIG || {};
  var STORAGE_KEY = "yatragunj-lang";
  var currentLang = "ne";

  function clean(v) { return typeof v === "string" ? v.trim() : ""; }

  function safeGet(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }
  function safeSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) { /* storage unavailable */ }
  }

  function t(key) {
    var dict = I18N[currentLang] || I18N.ne;
    return dict[key] != null ? dict[key] : (I18N.ne[key] || "");
  }

  /* ---------- Download buttons ---------- */
  function isSafeUrl(url) { return /^https?:\/\//i.test(url); }

  function applyDownloads() {
    var urls = { passenger: clean(CONFIG.passengerApkUrl), rider: clean(CONFIG.riderApkUrl) };
    document.querySelectorAll("[data-apk]").forEach(function (el) {
      var url = urls[el.getAttribute("data-apk")];
      if (url && isSafeUrl(url)) {
        el.setAttribute("href", url);
        el.setAttribute("target", "_blank");
        el.setAttribute("rel", "noopener");
        el.removeAttribute("aria-disabled");
        el.removeAttribute("role");
        el.removeAttribute("tabindex");
        el.textContent = t(el.getAttribute("data-label"));
      } else {
        el.removeAttribute("href");
        el.removeAttribute("target");
        el.setAttribute("aria-disabled", "true");
        el.setAttribute("role", "link");
        el.setAttribute("tabindex", "-1");
        el.textContent = t("comingSoon");
      }
    });
  }

  /* ---------- Contact rows (a page may have several contact lists) ---------- */
  function applyContacts() {
    var phone = clean(CONFIG.phone);
    var email = clean(CONFIG.email);
    var whatsapp = clean(CONFIG.whatsapp).replace(/\D/g, "");
    var address = clean(CONFIG.address);

    function row(name, text, href) {
      document.querySelectorAll('[data-contact="' + name + '"]').forEach(function (li) {
        var value = li.querySelector(".contact-value");
        if (!text) { li.hidden = true; return; }
        value.textContent = text;
        if (value.tagName === "A") {
          if (href) value.setAttribute("href", href);
          else value.removeAttribute("href");
        }
        li.hidden = false;
      });
    }

    var telDigits = phone.replace(/[^\d+]/g, "");
    row("phone", phone, telDigits ? "tel:" + telDigits : "");
    row("email", email, /^[^\s@]+@[^\s@]+$/.test(email) ? "mailto:" + email : "");
    row("whatsapp", whatsapp ? "+" + whatsapp : "", whatsapp ? "https://wa.me/" + whatsapp : "");
    row("address", address, "");

    // Hide a whole list if nothing in it is filled in.
    document.querySelectorAll(".contact-list").forEach(function (list) {
      list.hidden = !list.querySelector("li:not([hidden])");
    });

    // Legal pages: "Contact details will be published here soon" when there is no way to reach us.
    var reachable = Boolean(phone || email || whatsapp);
    document.querySelectorAll("[data-contact-empty]").forEach(function (el) { el.hidden = reachable; });
  }

  /* ---------- Language ---------- */
  function setLang(lang, persist) {
    currentLang = I18N[lang] ? lang : "ne";
    var root = document.documentElement;
    root.setAttribute("lang", currentLang);
    document.title = t(document.body.getAttribute("data-title-key") || "pageTitle");

    // Long texts (legal pages) are written as one block per language.
    document.querySelectorAll("[data-lang-block]").forEach(function (el) {
      el.hidden = el.getAttribute("data-lang-block") !== currentLang;
    });

    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      el.textContent = t(el.getAttribute("data-i18n"));
    });
    document.querySelectorAll("[data-i18n-attr]").forEach(function (el) {
      el.getAttribute("data-i18n-attr").split(";").forEach(function (pair) {
        var parts = pair.split(":");
        if (parts.length === 2) el.setAttribute(parts[0].trim(), t(parts[1].trim()));
      });
    });
    document.querySelectorAll(".lang-toggle [data-lang]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(btn.getAttribute("data-lang") === currentLang));
    });

    applyDownloads();
    if (persist) safeSet(STORAGE_KEY, currentLang);
  }

  document.querySelectorAll(".lang-toggle [data-lang]").forEach(function (btn) {
    btn.addEventListener("click", function () { setLang(btn.getAttribute("data-lang"), true); });
  });

  // Disabled "Coming soon" buttons must not navigate.
  document.addEventListener("click", function (e) {
    var el = e.target.closest && e.target.closest('[aria-disabled="true"]');
    if (el) e.preventDefault();
  });

  /* ---------- Mobile menu ---------- */
  var menuBtn = document.querySelector(".menu-btn");
  var nav = document.getElementById("site-nav");
  function setMenu(open) {
    if (!menuBtn || !nav) return;
    menuBtn.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("is-open", open);
  }
  if (menuBtn && nav) {
    menuBtn.addEventListener("click", function () {
      setMenu(menuBtn.getAttribute("aria-expanded") !== "true");
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) setMenu(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && menuBtn.getAttribute("aria-expanded") === "true") {
        setMenu(false);
        menuBtn.focus();
      }
    });
  }

  /* ---------- Entrance animations ---------- */
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduceMotion && "IntersectionObserver" in window) {
    document.documentElement.classList.add("anim");
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    document.querySelectorAll(".reveal").forEach(function (el) { io.observe(el); });
  }

  /* ---------- Init ---------- */
  var year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());

  applyContacts();
  // ?lang=en (or ?lang=ne) in the address opens the page in that language, e.g. for Play Console links.
  var urlLang = (/[?&]lang=(ne|en)(?![a-z])/.exec(window.location.search) || [])[1];
  var saved = safeGet(STORAGE_KEY);
  setLang(urlLang || (saved && I18N[saved] ? saved : "ne"), false);
})();
