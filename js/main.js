/* =========================================================
   คำนวณเหรียญ by BB — logic (ใช้กับ index.html)
   ========================================================= */
(function () {
  "use strict";

  const STORAGE_KEY = "bb_coin_ring_settings_v4";
  const DEFAULT_CONFIG = { baseRings: 10, baseCoins: 8244, ringsPerRound: 0 };
  const $ = (id) => document.getElementById(id);

  let config = loadConfig();
  let activeSource = "rings";
  let latestSummaryText = "";
  let latestDetailText = "";

  /* ---------- ตั้งค่า (localStorage) ---------- */
  function loadConfig() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (parsed && parsed.baseRings > 0 && parsed.baseCoins > 0) {
        return {
          baseRings: Number(parsed.baseRings),
          baseCoins: Number(parsed.baseCoins),
          ringsPerRound: Math.max(0, Number(parsed.ringsPerRound) || 0),
        };
      }
    } catch (e) {}
    return Object.assign({}, DEFAULT_CONFIG);
  }

  function saveConfig() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch (e) {}
  }

  /* ---------- ตัวเลข ---------- */
  function formatNum(num) {
    return Math.round(num).toLocaleString("en-US");
  }

  function formatDecimal(num) {
    return Number(num).toLocaleString("en-US", { maximumFractionDigits: 2 });
  }

  function parseNum(str) {
    const raw = String(str || "").replace(/[^\d]/g, "");
    return raw === "" ? 0 : parseInt(raw, 10);
  }

  // เติมลูกน้ำขณะพิมพ์ โดยรักษาตำแหน่งเคอร์เซอร์ (นับจากท้าย)
  function formatInput(el) {
    const raw = el.value.replace(/[^\d]/g, "");
    const value = raw === "" ? "" : parseInt(raw, 10).toLocaleString("en-US");
    const fromEnd = el.value.length - (el.selectionEnd ?? el.value.length);
    el.value = value;
    if (document.activeElement === el) {
      const pos = Math.max(0, value.length - fromEnd);
      try { el.setSelectionRange(pos, pos); } catch (e) {}
    }
  }

  function setInputValue(el, num) {
    el.value = num > 0 ? formatNum(num) : "";
  }

  /* ---------- Toast ---------- */
  let toastTimer;
  function showToast(icon, message) {
    $("toastIcon").textContent = icon;
    $("toastMessage").textContent = message;
    $("toast").classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("toast").classList.remove("show"), 2200);
  }

  /* ---------- แสดงเงื่อนไขปัจจุบัน ---------- */
  function renderConfig() {
    const coinPerRing = config.baseCoins / config.baseRings;
    $("condRings").textContent = formatNum(config.baseRings);
    $("condCoins").textContent = formatNum(config.baseCoins);
    $("condAvg").textContent = formatDecimal(coinPerRing);

    $("condRound").textContent =
      config.ringsPerRound > 0
        ? "รอบละ " + formatNum(config.ringsPerRound) + " วง (= " +
          formatNum(config.ringsPerRound * coinPerRing) + " เหรียญ)"
        : "ยังไม่กำหนดจำนวนแหวนต่อรอบ";

    setInputValue($("cfgRings"), config.baseRings);
    setInputValue($("cfgCoins"), config.baseCoins);
    setInputValue($("cfgRoundSize"), config.ringsPerRound);
    if (document.activeElement !== $("roundSizeInput")) {
      setInputValue($("roundSizeInput"), config.ringsPerRound);
    }
  }

  function highlightPresets() {
    const rings = parseNum($("ringInput").value);
    const coins = parseNum($("coinInput").value);
    document.querySelectorAll("[data-ring-preset]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(Number(btn.dataset.ringPreset) === rings));
    });
    document.querySelectorAll("[data-coin-preset]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(Number(btn.dataset.coinPreset) === coins));
    });
  }

  function setActiveSource(source) {
    activeSource = source === "coins" ? "coins" : "rings";
    $("sectionRings").classList.toggle("is-active", activeSource === "rings");
    $("sectionCoins").classList.toggle("is-active", activeSource === "coins");
    recalculateAll();
  }

  /* ---------- คำนวณ ---------- */
  function recalculateAll() {
    const baseRings = Math.max(1, Number(config.baseRings) || DEFAULT_CONFIG.baseRings);
    const baseCoins = Math.max(1, Number(config.baseCoins) || DEFAULT_CONFIG.baseCoins);
    const coinPerRing = baseCoins / baseRings;
    const ringsPerRound = Math.max(0, Number(config.ringsPerRound) || 0);
    const hasRoundRule = ringsPerRound > 0;
    const noRoundHint = "กรอกวง/รอบด้านบนเพื่อนับรอบ";

    highlightPresets();

    // 1) จากจำนวนแหวน
    const inputRings = parseNum($("ringInput").value);
    const ringModeCoins = Math.round(inputRings * coinPerRing);
    const ringModeRounds = hasRoundRule ? inputRings / ringsPerRound : null;

    $("ringResRings").textContent = formatNum(inputRings);
    $("ringResCoins").textContent = formatNum(ringModeCoins);
    $("ringResCoinsSub").textContent = "เฉลี่ย " + formatDecimal(coinPerRing) + " เหรียญ/วง";
    if (hasRoundRule) {
      $("ringResRounds").textContent = formatDecimal(ringModeRounds);
      $("ringResRoundsSub").textContent = formatNum(ringsPerRound) + " วง/รอบ";
    } else {
      $("ringResRounds").textContent = "-";
      $("ringResRoundsSub").textContent = noRoundHint;
    }

    // 2) จากเป้าหมายเหรียญ
    const targetCoins = parseNum($("coinInput").value);
    let coinModeRings = 0;
    let coinModeRounds = null;

    if (hasRoundRule) {
      const exactRounds = targetCoins / (ringsPerRound * coinPerRing);
      coinModeRounds = Math.ceil(exactRounds);
      coinModeRings = coinModeRounds * ringsPerRound;

      $("coinResRounds").textContent = formatNum(coinModeRounds);
      $("coinResRoundsSub").textContent =
        targetCoins > 0 ? "ค่าจริง " + formatDecimal(exactRounds) + " รอบ" : " ";
      $("coinResRingsSub").textContent = formatNum(coinModeRounds) + " รอบ × " + formatNum(ringsPerRound) + " วง";
    } else {
      const exactRings = targetCoins / coinPerRing;
      coinModeRings = Math.ceil(exactRings);

      $("coinResRounds").textContent = "-";
      $("coinResRoundsSub").textContent = noRoundHint;
      $("coinResRingsSub").textContent =
        targetCoins > 0 ? "ขั้นต่ำ " + formatDecimal(exactRings) + " วง" : " ";
    }

    const coinModeActualCoins = Math.round(coinModeRings * coinPerRing);
    const extraCoins = coinModeActualCoins - targetCoins;
    $("coinResRings").textContent = formatNum(coinModeRings);
    $("coinResCoins").textContent = formatNum(coinModeActualCoins);
    $("coinResCoinsSub").textContent =
      targetCoins <= 0 ? "กรุณาใส่เป้าหมายเหรียญ"
        : extraCoins > 0 ? "เกินเป้า +" + formatNum(extraCoins) + " เหรียญ"
        : "พอดีเป้าหมาย";

    // 3) ข้อความสรุป
    const lvRaw = $("levelInput").value.trim();
    const lvText = lvRaw !== "" ? lvRaw : "-";
    const isRings = activeSource === "rings";
    const summaryRings = isRings ? inputRings : coinModeRings;
    const summaryRounds = isRings ? ringModeRounds : coinModeRounds;
    const summaryCoins = isRings ? ringModeCoins : coinModeActualCoins;
    const rateText = "เงื่อนไข: แหวน " + formatNum(baseRings) + " วง = " + formatNum(baseCoins) + " เหรียญ";

    if (hasRoundRule) {
      const roundStr = formatDecimal(summaryRounds);
      const perRoundStr = formatNum(ringsPerRound);
      latestSummaryText =
        "เวล " + lvText + " , จำนวนรอบที่วน\n" +
        roundStr + " รอบ (" + perRoundStr + " วง/รอบ) , เหรียญที่ได้รวม " + formatNum(summaryCoins) + " เหรียญ\n" +
        "(" + rateText + ")";
      latestDetailText =
        "📊 สรุปคำนวณเหรียญ by BB\n" +
        "• เลเวล: " + lvText + "\n" +
        "• เงื่อนไขรอบ: " + perRoundStr + " วง/รอบ\n" +
        "• จำนวนรอบที่วน: " + roundStr + " รอบ\n" +
        "• จำนวนแหวนที่ใช้: " + formatNum(summaryRings) + " วง\n" +
        "• เหรียญที่ได้รวม: " + formatNum(summaryCoins) + " เหรียญ\n" +
        "(" + rateText + ")";
    } else {
      latestSummaryText =
        "เวล " + lvText + " , จำนวนรอบที่วน\n" +
        "- รอบ (แหวน " + formatNum(summaryRings) + " วง) , เหรียญที่ได้รวม " + formatNum(summaryCoins) + " เหรียญ\n" +
        "(" + rateText + ")";
      latestDetailText =
        "📊 สรุปคำนวณเหรียญ by BB\n" +
        "• เลเวล: " + lvText + "\n" +
        "• จำนวนแหวนที่ใช้: " + formatNum(summaryRings) + " วง\n" +
        "• เหรียญที่ได้รวม: " + formatNum(summaryCoins) + " เหรียญ\n" +
        "(" + rateText + ")";
    }

    $("summaryPreview").textContent = latestSummaryText;
  }

  /* ---------- การตั้งค่า ---------- */
  function toggleSettings(force) {
    const panel = $("settingsPanel");
    const open = typeof force === "boolean" ? force : panel.classList.contains("hidden");
    panel.classList.toggle("hidden", !open);
    $("settingsBtn").setAttribute("aria-expanded", String(open));
    if (open) {
      renderConfig();
      panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  function saveSettings() {
    const newRings = parseNum($("cfgRings").value);
    const newCoins = parseNum($("cfgCoins").value);
    if (newRings <= 0 || newCoins <= 0) {
      showToast("!", "กรุณากรอกจำนวนแหวนและเหรียญพื้นฐานให้มากกว่า 0");
      return;
    }
    config = { baseRings: newRings, baseCoins: newCoins, ringsPerRound: parseNum($("cfgRoundSize").value) };
    saveConfig();
    renderConfig();
    recalculateAll();
    toggleSettings(false);
    showToast("✓", "บันทึกการตั้งค่าเรียบร้อยแล้ว");
  }

  function resetSettings() {
    config = Object.assign({}, DEFAULT_CONFIG);
    saveConfig();
    renderConfig();
    recalculateAll();
    showToast("↺", "รีเซ็ตเป็นแหวน 10 วง = 8,244 เหรียญ แล้ว");
  }

  function syncRoundSizeFromMain() {
    config.ringsPerRound = parseNum($("roundSizeInput").value);
    saveConfig();
    renderConfig();
    recalculateAll();
  }

  /* ---------- คัดลอก ---------- */
  function fallbackCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.className = "clip-helper";
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    if (!ok) throw new Error("copy failed");
  }

  async function copyText(text, btn) {
    if (!text) {
      showToast("!", "ยังไม่มีข้อมูลให้คัดลอก");
      return;
    }
    try {
      if (navigator.clipboard && window.isSecureContext) {
        try {
          await navigator.clipboard.writeText(text);
        } catch (e) {
          fallbackCopy(text);
        }
      } else {
        fallbackCopy(text);
      }
    } catch (err) {
      showToast("!", "คัดลอกอัตโนมัติไม่ได้ กรุณาคัดลอกด้วยตนเอง");
      return;
    }
    showToast("✓", "คัดลอกแล้ว นำไปวางในแชทได้เลย");
    if (btn) {
      if (!btn.dataset.label) btn.dataset.label = btn.textContent;
      btn.textContent = "✅ คัดลอกแล้ว!";
      clearTimeout(btn._restoreTimer);
      btn._restoreTimer = setTimeout(() => { btn.textContent = btn.dataset.label; }, 1500);
    }
  }

  function getRulesText() {
    return $("rulesPreview").textContent
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .join("\n");
  }

  const copySummary = (btn) => copyText(latestSummaryText, btn);
  const copyRules = (btn) => copyText(getRulesText(), btn);

  /* ---------- ผูก Event ---------- */
  function onActivate(el, handler) {
    el.addEventListener("click", handler);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handler();
      }
    });
  }

  function bindEvents() {
    document.querySelectorAll("input[data-format]").forEach((el) => {
      el.addEventListener("input", () => formatInput(el));
    });

    $("settingsBtn").addEventListener("click", () => toggleSettings());
    $("condBar").addEventListener("click", () => toggleSettings(true));
    $("cfgSave").addEventListener("click", saveSettings);
    $("cfgReset").addEventListener("click", resetSettings);
    $("roundSizeInput").addEventListener("input", syncRoundSizeFromMain);

    ["rings", "coins"].forEach((source) => {
      const section = source === "rings" ? $("sectionRings") : $("sectionCoins");
      const input = source === "rings" ? $("ringInput") : $("coinInput");
      section.addEventListener("click", () => {
        if (activeSource !== source) setActiveSource(source);
      });
      input.addEventListener("focus", () => {
        if (activeSource !== source) setActiveSource(source);
      });
      input.addEventListener("input", () => {
        activeSource === source ? recalculateAll() : setActiveSource(source);
      });
    });

    document.querySelectorAll("[data-ring-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setInputValue($("ringInput"), Number(btn.dataset.ringPreset));
        setActiveSource("rings");
      });
    });
    document.querySelectorAll("[data-coin-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setInputValue($("coinInput"), Number(btn.dataset.coinPreset));
        setActiveSource("coins");
      });
    });

    $("levelInput").addEventListener("input", recalculateAll);

    onActivate($("summaryPreview"), () => copySummary($("copySummaryBtn")));
    $("copySummaryBtn").addEventListener("click", (e) => copySummary(e.currentTarget));
    $("bottomCopyBtn").addEventListener("click", (e) => copySummary(e.currentTarget));
    $("copyDetailBtn").addEventListener("click", (e) => copyText(latestDetailText, e.currentTarget));
    onActivate($("rulesPreview"), () => copyRules($("copyRulesBtn")));
    $("copyRulesBtn").addEventListener("click", (e) => copyRules(e.currentTarget));

    // กด Enter/เสร็จ บนมือถือแล้วซ่อนคีย์บอร์ด
    document.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && e.target.matches("input")) e.target.blur();
    });
  }

  bindEvents();
  renderConfig();
  setActiveSource("rings");
})();
