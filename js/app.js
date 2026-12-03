let latestTargetSummary = "";
let latestReverseSummary = "";
let currentMode = "target";
let ready = false;
const STORAGE_KEY = "hayday-ring-calc";
const $ = (id) => document.getElementById(id);

function formatNumber(num) {
  if (isNaN(num) || num === null) return "0";
  return Math.round(num).toLocaleString("en-US");
}

function parseNumber(str) {
  if (!str) return 0;
  const val = parseFloat(String(str).replace(/,/g, "").replace(/[^\d.]/g, ""));
  return isNaN(val) ? 0 : val;
}

// ใส่ค่าที่จัดรูปแบบแล้ว โดยรักษาตำแหน่งเคอร์เซอร์ (นับจากท้าย) ไม่ให้กระโดดตอนเติมลูกน้ำ
function setFormatted(el, value) {
  const fromEnd = el.value.length - (el.selectionEnd ?? el.value.length);
  el.value = value;
  if (document.activeElement === el) {
    const pos = Math.max(0, value.length - fromEnd);
    try { el.setSelectionRange(pos, pos); } catch (e) {}
  }
}

function handleNumberInput(el, callback) {
  const raw = el.value.replace(/[^\d]/g, "");
  setFormatted(el, raw === "" ? "" : parseInt(raw, 10).toLocaleString("en-US"));
  if (callback) callback();
}

function getBaseValues() {
  return {
    ringsPerLoop: Math.max(1, parseNumber($("baseRings").value)),
    coinsPerLoop: Math.max(1, parseNumber($("baseCoins").value)),
  };
}

function pop(el) {
  el.classList.remove("pop");
  void el.offsetWidth;
  el.classList.add("pop");
}

function resetBaseSettings() {
  $("baseRings").value = "100";
  $("baseCoins").value = "82,440";
  updateAll();
  showToast("↺", "รีเซ็ตเป็น 100 วง = 82,440 เหรียญ แล้ว");
}

function toggleSettings(force) {
  const panel = $("basePanel");
  const open = typeof force === "boolean" ? force : panel.classList.contains("hidden");
  panel.classList.toggle("hidden", !open);
  $("settingsBtn").setAttribute("aria-expanded", String(open));
  if (open) {
    panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
    $("baseCoins").focus({ preventScroll: true });
  }
}

function switchMode(mode) {
  currentMode = mode;
  const isTarget = mode === "target";
  $("tabTarget").setAttribute("aria-selected", String(isTarget));
  $("tabReverse").setAttribute("aria-selected", String(!isTarget));
  $("sectionTarget").classList.toggle("hidden", !isTarget);
  $("sectionReverse").classList.toggle("hidden", isTarget);
  saveState();
}

function highlightPresets() {
  const current = parseNumber($("targetCoins").value);
  document.querySelectorAll("#presetChips .chip-btn").forEach((chip) => {
    chip.setAttribute("aria-pressed", String(Number(chip.dataset.amount) === current));
  });
}

function setTargetPreset(amount) {
  $("targetCoins").value = formatNumber(amount);
  calculateTarget();
}

function clearTarget() {
  $("targetCoins").value = "";
  calculateTarget();
  $("targetCoins").focus();
}

function calculateTarget() {
  const { ringsPerLoop, coinsPerLoop } = getBaseValues();
  const targetCoins = parseNumber($("targetCoins").value);
  highlightPresets();
  saveState();

  if (targetCoins <= 0) {
    $("exactLoopsText").textContent = "กรุณาใส่เป้าหมายเหรียญ";
    $("resUpLoops").textContent = "0";
    $("resUpRings").textContent = "0";
    $("ringsFormula").textContent = "—";
    $("resUpCoins").textContent = "0";
    $("resUpSurplus").textContent = "0 เหรียญ";
    $("roundDownBox").classList.add("hidden");
    latestTargetSummary = "";
    return;
  }

  const exactLoops = targetCoins / coinsPerLoop;
  $("exactLoopsText").textContent = `คำนวณได้ ${exactLoops.toFixed(2)} รอบ`;

  const upLoops = Math.ceil(exactLoops);
  const upRings = upLoops * ringsPerLoop;
  const upCoins = upLoops * coinsPerLoop;
  const upSurplus = upCoins - targetCoins;

  const loopsEl = $("resUpLoops");
  const loopsText = formatNumber(upLoops);
  if (ready && loopsEl.textContent.trim() !== loopsText) pop(loopsEl.parentElement);
  loopsEl.textContent = loopsText;
  $("resUpRings").textContent = formatNumber(upRings);
  $("ringsFormula").textContent = `${formatNumber(upLoops)} รอบ × ${formatNumber(ringsPerLoop)} วง`;
  $("resUpCoins").textContent = formatNumber(upCoins);
  $("resUpSurplus").textContent = upSurplus === 0 ? "พอดีเป้าหมาย" : `+${formatNumber(upSurplus)} เหรียญ`;

  latestTargetSummary = `เป้าหมาย ${formatNumber(targetCoins)} เหรียญ | วน ${formatNumber(upLoops)} รอบ (แหวน ${formatNumber(upRings)} วง) | ได้เหรียญจริง ${formatNumber(upCoins)} เหรียญ`;

  const downLoops = Math.floor(exactLoops);
  if (downLoops > 0 && downLoops < upLoops) {
    $("roundDownBox").classList.remove("hidden");
    const downCoins = downLoops * coinsPerLoop;
    $("resDownLoops").textContent = `${formatNumber(downLoops)} รอบ`;
    $("resDownRings").textContent = `${formatNumber(downLoops * ringsPerLoop)} วง`;
    $("resDownCoins").textContent = formatNumber(downCoins);
    $("resDownShortage").textContent = `ขาดอีก ${formatNumber(targetCoins - downCoins)} เหรียญ`;
  } else {
    $("roundDownBox").classList.add("hidden");
  }
}

function stepLoops(delta) {
  const el = $("inputLoops");
  el.value = formatNumber(Math.max(0, Math.floor(parseNumber(el.value)) + delta));
  handleReverseInput("loops");
}

function handleReverseInput(source) {
  const { ringsPerLoop, coinsPerLoop } = getBaseValues();
  const loopsInput = $("inputLoops");
  const ringsInput = $("inputRings");
  let loops = 0;
  let rings = 0;

  if (source === "loops") {
    const raw = loopsInput.value.replace(/[^\d]/g, "");
    loops = raw === "" ? 0 : parseInt(raw, 10);
    setFormatted(loopsInput, raw === "" ? "" : formatNumber(loops));
    rings = loops * ringsPerLoop;
    ringsInput.value = rings === 0 ? "" : formatNumber(rings);
  } else if (source === "rings") {
    const raw = ringsInput.value.replace(/[^\d]/g, "");
    rings = raw === "" ? 0 : parseInt(raw, 10);
    setFormatted(ringsInput, raw === "" ? "" : formatNumber(rings));
    loops = rings / ringsPerLoop;
    loopsInput.value = loops === 0 ? "" : Number.isInteger(loops) ? formatNumber(loops) : loops.toFixed(2);
  } else {
    loops = parseNumber(loopsInput.value);
    rings = loops * ringsPerLoop;
    ringsInput.value = formatNumber(rings);
  }

  const totalCoins = loops * coinsPerLoop;
  const loopsText = Number.isInteger(loops) ? formatNumber(loops) : loops.toFixed(2);
  $("revTotalCoins").textContent = formatNumber(totalCoins);
  $("revDetailText").textContent = `จากการวน ${loopsText} รอบ (ใช้แหวนรวม ${formatNumber(rings)} วง)`;
  latestReverseSummary = `วนแหวน ${loopsText} รอบ (แหวน ${formatNumber(rings)} วง) | ได้รับเหรียญทั้งหมด ${formatNumber(totalCoins)} เหรียญ`;
  saveState();
}

function renderReferenceTable() {
  const { ringsPerLoop, coinsPerLoop } = getBaseValues();
  const tbody = $("referenceTableBody");
  tbody.innerHTML = "";
  [1, 5, 10, 15, 20, 25, 30, 50].forEach((loop) => {
    const tr = document.createElement("tr");
    tr.title = "แตะเพื่อใช้จำนวนรอบนี้";
    tr.onclick = () => {
      switchMode("reverse");
      $("inputLoops").value = formatNumber(loop);
      handleReverseInput("loops");
      window.scrollTo({ top: 0, behavior: "smooth" });
      showToast("✓", `เลือก ${loop} รอบ แล้ว`);
    };
    tr.innerHTML = `
      <td class="t-loop">${formatNumber(loop)} รอบ</td>
      <td class="r t-ring">${formatNumber(loop * ringsPerLoop)}</td>
      <td class="r t-coin">${formatNumber(loop * coinsPerLoop)}</td>`;
    tbody.appendChild(tr);
  });
}

function updateAll() {
  const { ringsPerLoop, coinsPerLoop } = getBaseValues();
  $("condRings").textContent = formatNumber(ringsPerLoop);
  $("condCoins").textContent = formatNumber(coinsPerLoop);
  $("condAvg").textContent = (coinsPerLoop / ringsPerLoop).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  calculateTarget();
  handleReverseInput("recalc");
  renderReferenceTable();
}

async function copySummary(mode) {
  const text = mode === "target" ? latestTargetSummary : latestReverseSummary;
  if (!text) { showToast("!", "ยังไม่มีข้อมูลให้คัดลอก"); return; }
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const helper = $("clipboardHelper");
      helper.value = text;
      helper.select();
      helper.setSelectionRange(0, 99999);
      if (!document.execCommand("copy")) throw new Error("copy failed");
    }
    showToast("✓", "คัดลอกแล้ว นำไปวางในแชทได้เลย");
  } catch (err) {
    showToast("!", "คัดลอกอัตโนมัติไม่ได้ กรุณาลองใหม่");
  }
}

let toastTimeout;
function showToast(icon, message) {
  $("toastIcon").textContent = icon;
  $("toastMessage").textContent = message;
  $("toast").classList.add("show");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => $("toast").classList.remove("show"), 2400);
}

// จำค่าไว้ในเครื่อง (localStorage)
function saveState() {
  if (!ready) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      baseRings: $("baseRings").value,
      baseCoins: $("baseCoins").value,
      targetCoins: $("targetCoins").value,
      inputLoops: $("inputLoops").value,
      mode: currentMode,
    }));
  } catch (e) {}
}

function loadState() {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!s) return;
    ["baseRings", "baseCoins", "targetCoins", "inputLoops"].forEach((k) => {
      if (typeof s[k] === "string") $(k).value = s[k];
    });
    if (s.mode === "reverse") switchMode("reverse");
  } catch (e) {}
}

// กด Enter/เสร็จ บนมือถือแล้วซ่อนคีย์บอร์ด
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.matches("input")) e.target.blur();
});

document.addEventListener("DOMContentLoaded", () => {
  loadState();
  updateAll();
  handleReverseInput("loops");
  ready = true;
  saveState();
});
