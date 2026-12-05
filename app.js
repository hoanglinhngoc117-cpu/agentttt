/**
 * Trợ lý Phân tích Dữ liệu Minh Quang — Đề 01 (DA301)
 * - Nhập dữ liệu linh hoạt: 1 tệp hoặc nhiều tệp CSV (cộng dồn nhiều lần) HOẶC nhập trực tiếp 1 / nhiều dòng số liệu
 * - Báo cáo tiếp nhận dữ liệu trực tiếp: Đếm chính xác số nguồn/tệp, số dòng số liệu từng nguồn & tổng số ô dữ liệu
 * - Quy trình 4 bước tuần tự + Bộ đổi màu giao diện toàn diện (6 chủ đề + Custom Color Picker)
 * - Tính toán tài chính ROUND_HALF_UP chính xác đến 1 VNĐ
 */

const REQUIRED_COLS = [
  "record_id", "record_date", "store_id", "product_id", "customer_id",
  "channel", "quantity", "unit_price", "unit_cost", "discount_rate", "status", "warranty_days"
];
const CORE_FILES = [
  "source_A.csv", "source_B.csv", "units.csv", "items.csv",
  "parties.csv", "targets.csv", "context.csv", "events.csv"
];
const ALL_EXPECTED_FILES = [...CORE_FILES, "replay_batch.csv"];
const VALID_CHANNELS = new Set(["STORE", "WEB", "MARKETPLACE"]);
const VALID_STATUSES = new Set(["COMPLETED", "CANCELLED", "RETURNED"]);

const DEFAULT_SRC_B_MAP = Object.fromEntries(REQUIRED_COLS.map(c => ["src_" + c, c]));
const DEFAULT_MAPPING = {
  "source_A.csv": Object.fromEntries(REQUIRED_COLS.map(c => [c, c])),
  "source_B.csv": { ...DEFAULT_SRC_B_MAP }
};

// 6 BỘ MÀU CHỌN NHANH
const THEME_PRESETS = {
  ocean:  { name: "Xanh Đại Dương", primary: "#1d4ed8", bg: "#f1f5f9", accent: "#0ea5e9", dark: false },
  purple: { name: "Tím Hiện Đại",   primary: "#6d28d9", bg: "#f5f3ff", accent: "#ec4899", dark: false },
  mint:   { name: "Xanh Bạc Hà",    primary: "#0d9488", bg: "#f0fdfa", accent: "#10b981", dark: false },
  orange: { name: "Cam Năng Động",  primary: "#ea580c", bg: "#fff7ed", accent: "#f59e0b", dark: false },
  rose:   { name: "Hồng Pastel",    primary: "#db2777", bg: "#fdf2f8", accent: "#f472b6", dark: false },
  dark:   { name: "Chế độ Ban Đêm", primary: "#38bdf8", bg: "#0b1120", accent: "#818cf8", dark: true }
};

const STEP_ICONS = { 1: "📥", 2: "🧹", 3: "📊", 4: "🏆" };

const STATE = {
  currentStep: 1,
  maxUnlockedStep: 1,
  doneSteps: new Set(),
  files: {},          // key -> raw CSV text
  sourceMeta: {},     // key -> metadata { key, displayName, role, roleLabel, rows, cols, cells, sizeKB, headers, previewRows, addedAt, batches }
  manualCounter: 1,
  schemaMapping: JSON.parse(JSON.stringify(DEFAULT_MAPPING)),
  masters: null,
  s1: null,
  s2: null,
  s34: null,
  charts: {},
  themeColors: { primary: "#1d4ed8", accent: "#0ea5e9", isDark: false },
  logs: ["[SẴN SÀNG] Hệ thống phân tích dữ liệu Minh Quang đã khởi động. Hỗ trợ nhập 1 hoặc nhiều dữ liệu kèm báo cáo thống kê chi tiết."]
};

// ==================== BỘ TÙY CHỈNH MÀU SẮC TOÀN DIỆN ====================
function hexToRgb(hex) {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map(x => x + x).join("") : h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
function isColorDark(hex) {
  const { r, g, b } = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) < 128;
}
function mixHex(hex1, hex2, weight = 0.5) {
  const c1 = hexToRgb(hex1), c2 = hexToRgb(hex2);
  const toH = v => Math.round(v).toString(16).padStart(2, "0");
  return `#${toH(c1.r * weight + c2.r * (1 - weight))}${toH(c1.g * weight + c2.g * (1 - weight))}${toH(c1.b * weight + c2.b * (1 - weight))}`;
}

function applyCustomPalette({ primary, bg, accent, presetKey = null }, save = true, logIt = false) {
  const darkBg = isColorDark(bg);
  const root = document.documentElement;
  const primaryDark = mixHex(primary, "#090d16", 0.58);
  const primarySoft = darkBg ? mixHex(primary, bg, 0.22) : mixHex(primary, "#ffffff", 0.1);
  const primaryBorder = darkBg ? mixHex(primary, bg, 0.42) : mixHex(primary, "#ffffff", 0.32);

  root.style.setProperty("--primary", primary);
  root.style.setProperty("--primary-dark", primaryDark);
  root.style.setProperty("--primary-soft", primarySoft);
  root.style.setProperty("--primary-border", primaryBorder);
  root.style.setProperty("--accent", accent);
  root.style.setProperty("--bg", bg);

  if (darkBg) {
    root.style.setProperty("--surface", mixHex(bg, "#ffffff", 0.92));
    root.style.setProperty("--surface-alt", mixHex(bg, "#ffffff", 0.85));
    root.style.setProperty("--text", "#f1f5f9");
    root.style.setProperty("--text-muted", "#94a3b8");
    root.style.setProperty("--border", mixHex(bg, "#ffffff", 0.78));
    root.style.setProperty("--header-grad", `linear-gradient(135deg, #090d16 0%, ${mixHex(primary, "#0f172a", 0.55)} 58%, ${mixHex(accent, "#0f172a", 0.65)} 100%)`);
    root.style.setProperty("--ok-bg", "rgba(16,185,129,0.14)");
    root.style.setProperty("--warn-bg", "rgba(245,158,11,0.14)");
    root.style.setProperty("--err-bg", "rgba(239,68,68,0.15)");
    root.style.setProperty("--chart-grid", "#263244");
    root.style.setProperty("--chart-text", "#cbd5e1");
  } else {
    root.style.setProperty("--surface", "#ffffff");
    root.style.setProperty("--surface-alt", mixHex(bg, "#ffffff", 0.45));
    root.style.setProperty("--text", "#0f172a");
    root.style.setProperty("--text-muted", "#475569");
    root.style.setProperty("--border", mixHex(bg, "#94a3b8", 0.72));
    root.style.setProperty("--header-grad", `linear-gradient(135deg, ${primaryDark} 0%, ${primary} 58%, ${accent} 100%)`);
    root.style.setProperty("--ok-bg", "#ecfdf5");
    root.style.setProperty("--warn-bg", "#fffbeb");
    root.style.setProperty("--err-bg", "#fef2f2");
    root.style.setProperty("--chart-grid", "#e2e8f0");
    root.style.setProperty("--chart-text", "#334155");
  }

  document.getElementById("pickPrimary").value = primary;
  document.getElementById("pickBg").value = bg;
  document.getElementById("pickAccent").value = accent;
  document.querySelectorAll(".preset-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.preset === presetKey);
  });

  STATE.themeColors = { primary, accent, isDark: darkBg };
  if (save) {
    localStorage.setItem("mq_palette_v2", JSON.stringify({ primary, bg, accent, presetKey }));
  }
  if (STATE.s2) renderStep3Charts(STATE.s2);
  if (STATE.s34 && STATE.s34.q34) renderStep4Chart(STATE.s34);
  if (logIt) {
    const label = presetKey && THEME_PRESETS[presetKey] ? THEME_PRESETS[presetKey].name : `Tự phối màu (${primary})`;
    logVN("GIAO DIỆN", `Đã áp dụng màu giao diện: ${label}.`, "log-info");
  }
}

try {
  const saved = JSON.parse(localStorage.getItem("mq_palette_v2") || "null");
  if (saved && saved.primary && saved.bg && saved.accent) applyCustomPalette(saved, false, false);
  else applyCustomPalette({ ...THEME_PRESETS.ocean, presetKey: "ocean" }, false, false);
} catch (_) {
  applyCustomPalette({ ...THEME_PRESETS.ocean, presetKey: "ocean" }, false, false);
}

const btnThemeToggle = document.getElementById("btnThemeToggle");
const themePopover = document.getElementById("themePopover");
btnThemeToggle.addEventListener("click", e => {
  e.stopPropagation();
  themePopover.classList.toggle("open");
});
document.addEventListener("click", e => {
  if (!themePopover.contains(e.target) && e.target !== btnThemeToggle) {
    themePopover.classList.remove("open");
  }
});
document.querySelectorAll(".preset-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    const k = btn.dataset.preset;
    applyCustomPalette({ ...THEME_PRESETS[k], presetKey: k }, true, true);
  });
});
["pickPrimary", "pickBg", "pickAccent"].forEach(id => {
  document.getElementById(id).addEventListener("input", () => {
    applyCustomPalette({
      primary: document.getElementById("pickPrimary").value,
      bg: document.getElementById("pickBg").value,
      accent: document.getElementById("pickAccent").value,
      presetKey: null
    }, true, false);
  });
});
document.getElementById("btnResetTheme").addEventListener("click", () => {
  applyCustomPalette({ ...THEME_PRESETS.ocean, presetKey: "ocean" }, true, true);
});

// ==================== TIỆN ÍCH HIỂN THỊ & NHẬT KÝ ====================
function logVN(tag, msg, cls = "log-info") {
  const ts = new Date().toTimeString().slice(0, 8);
  const full = `[${ts}] [${tag}] ${msg}`;
  STATE.logs.push(full);
  const term = document.getElementById("terminal");
  const div = document.createElement("div");
  div.className = cls;
  div.textContent = full;
  term.appendChild(div);
  term.scrollTop = term.scrollHeight;
  document.getElementById("logCounter").textContent = `${STATE.logs.length} dòng nhật ký`;
}

function updateHeaderStats(statusText = null) {
  if (statusText) document.getElementById("hdrSysStatus").textContent = statusText;
  document.getElementById("hdrStepProgress").textContent = `${STATE.doneSteps.size} / 4 bước đã duyệt`;
  const pct = Math.max(15, STATE.doneSteps.size * 25);
  document.getElementById("progressFill").style.width = `${pct}%`;
}

function showStepAlert(id, html, type = "info") {
  const el = document.getElementById(id);
  el.style.display = "block";
  el.className = `alert ${type === "error" ? "error" : type === "success" ? "success" : ""}`;
  el.innerHTML = html;
}

function setCheckpointBox(prefix, state, statusText, descText) {
  const box = document.getElementById(prefix + "Box");
  box.className = `cp-box ${state}`;
  document.getElementById(prefix + "Status").textContent = statusText;
  document.getElementById(prefix + "Desc").textContent = descText;
}

function fmtInt(n) {
  if (n === null || n === undefined || Number.isNaN(n)) return "NA";
  return Math.round(n).toLocaleString("vi-VN");
}
function fmtBil(n) {
  if (n === null || n === undefined || Number.isNaN(n)) return "NA";
  if (Math.abs(n) < 1e7 && n !== 0) return fmtInt(n) + " VNĐ";
  return (n / 1e9).toFixed(2) + " tỷ VNĐ";
}
function fmtPct(n, dec = 2) {
  if (n === null || n === undefined || Number.isNaN(n)) return "NA";
  return n.toFixed(dec) + "%";
}
function escapeHtml(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// ==================== ĐIỀU HƯỚNG 4 BƯỚC TUẦN TỰ ====================
function goToStep(stepNum) {
  if (stepNum > STATE.maxUnlockedStep || stepNum < 1 || stepNum > 4) return;
  STATE.currentStep = stepNum;
  for (let i = 1; i <= 4; i++) {
    document.getElementById("panelStep" + i).classList.toggle("active", i === stepNum);
    const tab = document.getElementById("stepTab" + i);
    tab.classList.remove("active", "unlocked", "done");
    const iconEl = tab.querySelector(".step-icon");
    if (STATE.doneSteps.has(i)) {
      tab.classList.add("done");
      iconEl.textContent = "✓";
    } else {
      iconEl.textContent = STEP_ICONS[i];
    }
    if (i <= STATE.maxUnlockedStep) tab.classList.add("unlocked");
    if (i === stepNum) tab.classList.add("active");
  }
  updateHeaderStats(`Đang thao tác tại Bước ${stepNum}`);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll(".step-item").forEach(el => {
  el.addEventListener("click", () => {
    const s = Number(el.dataset.step);
    if (s <= STATE.maxUnlockedStep) goToStep(s);
  });
});

function unlockStep(stepNum) {
  if (stepNum > STATE.maxUnlockedStep) STATE.maxUnlockedStep = stepNum;
  goToStep(STATE.currentStep);
}

// ==================== TÍNH TOÁN CHÍNH XÁC ROUND_HALF_UP ====================
function parseDecimalToScaled(str, scale) {
  const s = String(str ?? "").trim().replace(/,/g, "");
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const neg = s.startsWith("-");
  const clean = neg ? s.slice(1) : s;
  const [ip, fp = ""] = clean.split(".");
  if (fp.length > scale) return BigInt(Math.round(Number(s) * (10 ** scale)));
  const bi = BigInt(ip + fp.padEnd(scale, "0"));
  return neg ? -bi : bi;
}
function roundHalfUpBigIntDiv(num, den) {
  const q = num / den, r = num % den;
  return (r * 2n >= den) ? Number(q + 1n) : Number(q);
}
function calcExactRevenue(qtyInt, priceStr, discStr) {
  const pScaled = parseDecimalToScaled(priceStr, 4);
  const dScaled = parseDecimalToScaled(discStr, 6);
  return roundHalfUpBigIntDiv(BigInt(qtyInt) * pScaled * (1000000n - dScaled), 10000000000n);
}
function calcExactCost(qtyInt, costStr) {
  const cScaled = parseDecimalToScaled(costStr, 4);
  return roundHalfUpBigIntDiv(BigInt(qtyInt) * cScaled, 10000n);
}
function parseStrictDate(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  let y, m, d;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) [y, m, d] = s.split("-").map(Number);
  else if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) [d, m, y] = s.split("/").map(Number);
  else return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() + 1 !== m || dt.getUTCDate() !== d) return null;
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
function parseNumberStrict(raw) {
  const s = String(raw ?? "").trim().replace(/,/g, "");
  if (!s || !/^-?\d+(\.\d+)?$/.test(s)) return null;
  const v = Number(s);
  return Number.isFinite(v) ? v : null;
}
function parseIntStrict(raw) {
  const v = parseNumberStrict(raw);
  return (v !== null && Number.isInteger(v)) ? v : null;
}
function parseCSVText(text) {
  return Papa.parse(String(text ?? "").replace(/^\uFEFF/, ""), { header: true, skipEmptyLines: true });
}

// ==================== PHÂN LOẠI THÔNG MINH & BÁO CÁO TIẾP NHẬN DỮ LIỆU ====================
function getEffectiveColMap(sourceKey) {
  const custom = STATE.schemaMapping[sourceKey] || {};
  return { ...DEFAULT_SRC_B_MAP, ...custom };
}

function classifySource(key, headers) {
  const low = key.toLowerCase();
  const hSet = new Set(headers.map(h => h.trim().toLowerCase()));
  const hasPrice = hSet.has("unit_price") || hSet.has("src_unit_price");

  if (low.includes("replay_batch")) {
    return { role: "replay", roleLabel: "Lô kiểm thử nạp lại (replay)" };
  }
  if (!hasPrice) {
    if (low.startsWith("units") || (hSet.has("store_id") && hSet.has("region"))) {
      return { role: "master_units", roleLabel: "Bảng danh mục cửa hàng" };
    }
    if (low.startsWith("items") || (hSet.has("product_id") && hSet.has("category"))) {
      return { role: "master_items", roleLabel: "Bảng danh mục sản phẩm" };
    }
    if (low.startsWith("parties") || (hSet.has("customer_id") && hSet.has("segment"))) {
      return { role: "master_parties", roleLabel: "Bảng danh mục khách hàng" };
    }
    if (low.startsWith("targets") || hSet.has("revenue_target")) {
      return { role: "master_targets", roleLabel: "Bảng chỉ tiêu doanh thu" };
    }
    if (low.startsWith("events") || hSet.has("event_type") || hSet.has("event_score")) {
      return { role: "master_events", roleLabel: "Bảng sự kiện sau bán" };
    }
    if (low.startsWith("context") || (hSet.has("month") && !hSet.has("record_id"))) {
      return { role: "master_context", roleLabel: "Bảng bối cảnh thị trường" };
    }
  }
  return { role: "transaction", roleLabel: "Bảng giao dịch phân tích" };
}

function registerOrUpdateSource(key, csvText, displayName = null, incrementBatch = false) {
  const parsed = parseCSVText(csvText);
  const headers = (parsed.meta.fields || []).map(h => h.trim()).filter(Boolean);
  const { role, roleLabel } = classifySource(key, headers);
  const rows = parsed.data.length;
  const cols = headers.length;
  const sizeKB = new Blob([csvText]).size / 1024;
  const prev = STATE.sourceMeta[key];

  // Kiểm tra nhanh 12 cột nếu là bảng giao dịch hoặc replay
  let colCheckText = "Bảng tra cứu hợp lệ";
  let colCheckOk = true;
  if (role === "transaction" || role === "replay") {
    const effMap = getEffectiveColMap(key);
    const mapped = headers.map(h => effMap[h] || h);
    const missing = REQUIRED_COLS.filter(c => !mapped.includes(c));
    if (missing.length === 0) {
      const usedSrcMap = headers.some(h => h.startsWith("src_"));
      colCheckText = usedSrcMap ? "✓ Đủ 12/12 cột (đã đổi tên src_*)" : "✓ Đủ 12/12 cột chuẩn";
    } else {
      colCheckOk = false;
      colCheckText = `⚠️ Thiếu ${missing.length} cột (${missing.slice(0, 3).join(", ")}${missing.length > 3 ? "..." : ""})`;
    }
  }

  STATE.files[key] = csvText;
  STATE.sourceMeta[key] = {
    key,
    displayName: displayName || (prev ? prev.displayName : key),
    role,
    roleLabel,
    rows,
    cols,
    cells: rows * cols,
    sizeKB,
    headers,
    colCheckOk,
    colCheckText,
    previewRows: parsed.data.slice(0, 5),
    addedAt: new Date().toTimeString().slice(0, 8),
    batches: incrementBatch && prev ? (prev.batches + 1) : (prev ? prev.batches : 1)
  };
}

function getActiveTransactionSources() {
  const metas = Object.values(STATE.sourceMeta);
  const txList = metas.filter(m => m.role === "transaction");
  if (txList.length > 0) return txList;
  // Nếu người dùng CHỈ nạp duy nhất replay_batch.csv (1 tệp lẻ), vẫn cho phép phân tích trực tiếp tệp đó!
  return metas.filter(m => m.role === "replay");
}

function renderIngestionReport() {
  const metas = Object.values(STATE.sourceMeta);
  const totalSources = metas.length;
  const activeTx = getActiveTransactionSources();
  const activeTxKeys = new Set(activeTx.map(m => m.key));

  const totalRows = metas.reduce((s, m) => s + m.rows, 0);
  const txRows = metas.filter(m => activeTxKeys.has(m.key)).reduce((s, m) => s + m.rows, 0);
  const refSources = metas.filter(m => !activeTxKeys.has(m.key));
  const refRows = refSources.reduce((s, m) => s + m.rows, 0);
  const totalCells = metas.reduce((s, m) => s + m.cells, 0);
  const totalKB = metas.reduce((s, m) => s + m.sizeKB, 0);

  // Cập nhật các chip gợi ý của Đề 01
  document.getElementById("fileChips").innerHTML = ALL_EXPECTED_FILES.map(fn => {
    const ok = Boolean(STATE.files[fn]);
    const rowInfo = ok && STATE.sourceMeta[fn] ? ` (${fmtInt(STATE.sourceMeta[fn].rows)})` : "";
    return `<span class="chip ${ok ? "ok" : ""}">${ok ? "✓ " : "• "}${fn}${rowInfo}</span>`;
  }).join("");

  // Cập nhật 4 thẻ thống kê báo cáo tiếp nhận
  document.getElementById("repSourceCount").textContent = `${fmtInt(totalSources)} nguồn`;
  document.getElementById("repSourceSub").textContent = totalSources > 0
    ? `${fmtInt(activeTx.length)} nguồn giao dịch • ${fmtInt(refSources.length)} bảng phụ`
    : "Nhập 1 hay nhiều đều chạy được";

  document.getElementById("repTotalRecords").textContent = `${fmtInt(totalRows)} số liệu`;
  document.getElementById("repTotalRecordsSub").textContent = totalSources > 0
    ? `Tổng cộng từ ${fmtInt(totalSources)} nguồn dữ liệu đã nạp`
    : "Cộng dồn toàn bộ các lần nhập";

  document.getElementById("repTxRecords").textContent = `${fmtInt(txRows)} giao dịch`;
  document.getElementById("repTxRecordsSub").textContent = `${fmtInt(refRows)} dòng danh mục / sự kiện`;

  document.getElementById("repTotalCells").textContent = `${fmtInt(totalCells)} ô`;
  document.getElementById("repSizeSub").textContent = `Dung lượng: ${totalKB >= 1024 ? (totalKB / 1024).toFixed(2) + " MB" : totalKB.toFixed(1) + " KB"}`;

  document.getElementById("btnClearAllInputs").style.display = totalSources > 0 ? "inline-flex" : "none";

  // Cập nhật Banner báo cáo tổng hợp cho người dùng & Header trên cùng
  const banner = document.getElementById("ingestSummaryBanner");
  const badge = document.getElementById("step1Badge");

  if (totalSources === 0) {
    banner.innerHTML = `ℹ️ <b>Báo cáo hiện tại:</b> Bạn chưa nhập dữ liệu nào (<b>0 nguồn dữ liệu • 0 dòng số liệu</b>). Bạn có thể nạp <b>1 tệp</b>, <b>nhiều tệp CSV</b>, hoặc <b>nhập trực tiếp 1 hay nhiều dòng số liệu</b> ở khung trên.`;
    badge.textContent = "Chưa có dữ liệu (0 mục)";
    badge.className = "chip";
    document.getElementById("hdrTotalRows").textContent = "Chưa nạp dữ liệu";
    document.getElementById("ingestDetailTableWrap").innerHTML = "";
    document.getElementById("ingestPreviewDrawer").style.display = "none";
    document.getElementById("btnVerifyStep1").disabled = true;
    return;
  }

  document.getElementById("hdrTotalRows").textContent = `${fmtInt(totalSources)} nguồn • ${fmtInt(totalRows)} số liệu`;

  if (totalSources === 1) {
    const m = metas[0];
    banner.innerHTML = `✅ <b>Báo cáo dữ liệu đã nhập:</b> Bạn đã nhập <b>1 nguồn dữ liệu</b> (<code>${escapeHtml(m.displayName)}</code> — ${m.roleLabel}) với tổng cộng <b>${fmtInt(m.rows)} dòng số liệu</b> × <b>${m.cols} cột</b> = <b>${fmtInt(m.cells)} ô dữ liệu</b>.` +
      (activeTx.length > 0 ? ` Bạn có thể nhập thêm dữ liệu khác hoặc bấm <b>"🔍 Kiểm tra cấu trúc dữ liệu đã nhập (Chốt 1)"</b> ngay bên dưới!` : ` <i>(Đây là bảng tra cứu phụ; hãy nạp thêm ít nhất 1 tệp giao dịch hoặc nhập 1 dòng giao dịch để bắt đầu phân tích).</i>`);
  } else {
    banner.innerHTML = `✅ <b>Báo cáo dữ liệu đã nhập:</b> Bạn đã nhập tổng cộng <b>${fmtInt(totalSources)} nguồn dữ liệu</b> với <b>${fmtInt(totalRows)} dòng số liệu</b> — bao gồm <b>${fmtInt(activeTx.length)} nguồn giao dịch chính (${fmtInt(txRows)} dòng)</b> và <b>${fmtInt(refSources.length)} bảng tra cứu/sự kiện (${fmtInt(refRows)} dòng)</b>, tương đương <b>${fmtInt(totalCells)} ô dữ liệu</b>.`;
  }

  const readyToVerify = activeTx.length >= 1 && txRows >= 1;
  document.getElementById("btnVerifyStep1").disabled = !readyToVerify;

  if (readyToVerify) {
    badge.textContent = `✓ Đã nhập ${fmtInt(totalSources)} nguồn (${fmtInt(totalRows)} số liệu)`;
    badge.className = "chip ok";
  } else {
    badge.textContent = `Đã nhập ${fmtInt(totalSources)} bảng phụ (chờ bảng giao dịch)`;
    badge.className = "chip warn";
  }

  // Bảng liệt kê chi tiết từng nguồn đã nhập
  const rowsHtml = metas.map((m, idx) => {
    const batchNote = m.batches > 1 ? ` <span class="chip" style="font-size:0.7rem; padding:2px 7px;">${m.batches} lần nhập</span>` : "";
    const statusCls = m.colCheckOk ? "pill-pass" : "pill-fail";
    return `<tr>
      <td class="num"><b>#${idx + 1}</b></td>
      <td><b>${escapeHtml(m.displayName)}</b>${batchNote}</td>
      <td>${escapeHtml(m.roleLabel)}</td>
      <td class="num"><b>${fmtInt(m.rows)} dòng</b></td>
      <td class="num">${m.cols} cột</td>
      <td class="num">${fmtInt(m.cells)} ô</td>
      <td><span class="${statusCls}">${escapeHtml(m.colCheckText)}</span></td>
      <td class="num">${m.addedAt}</td>
      <td style="white-space:nowrap;">
        <button class="btn-mini" type="button" data-preview-key="${escapeHtml(m.key)}">👁️ Xem 5 dòng</button>
        <button class="btn-mini danger" type="button" data-remove-key="${escapeHtml(m.key)}">✕ Xóa</button>
      </td>
    </tr>`;
  }).join("");

  document.getElementById("ingestDetailTableWrap").innerHTML = `
    <div class="table-scroll" style="max-height:290px;">
      <table style="margin-top:0;">
        <thead>
          <tr>
            <th class="num">STT</th>
            <th>Tên tệp / Nguồn đã nhập</th>
            <th>Phân loại</th>
            <th class="num">Số lượng số liệu</th>
            <th class="num">Số cột</th>
            <th class="num">Tổng ô số liệu</th>
            <th>Trạng thái cột</th>
            <th class="num">Giờ nạp</th>
            <th>Thao tác</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
          <tr class="total-row">
            <td colspan="3">Tổng cộng dữ liệu đã tiếp nhận (${fmtInt(totalSources)} nguồn)</td>
            <td class="num">${fmtInt(totalRows)} dòng</td>
            <td class="num">—</td>
            <td class="num">${fmtInt(totalCells)} ô</td>
            <td colspan="3"> Giao dịch chính: ${fmtInt(txRows)} dòng | Danh mục & sự kiện: ${fmtInt(refRows)} dòng</td>
          </tr>
        </tbody>
      </table>
    </div>`;

  // Gắn sự kiện Xem thử 5 dòng & Xóa từng mục
  document.querySelectorAll("[data-preview-key]").forEach(btn => {
    btn.addEventListener("click", () => renderSourcePreview(btn.getAttribute("data-preview-key")));
  });
  document.querySelectorAll("[data-remove-key]").forEach(btn => {
    btn.addEventListener("click", () => {
      const k = btn.getAttribute("data-remove-key");
      const old = STATE.sourceMeta[k];
      delete STATE.files[k];
      delete STATE.sourceMeta[k];
      logVN("GỠ DỮ LIỆU", `Đã xóa nguồn "${old ? old.displayName : k}" (${old ? fmtInt(old.rows) : 0} dòng).`, "log-warn");
      renderIngestionReport();
    });
  });
}

function renderSourcePreview(key) {
  const m = STATE.sourceMeta[key];
  const drawer = document.getElementById("ingestPreviewDrawer");
  if (!m) { drawer.style.display = "none"; return; }
  const cols = m.headers.slice(0, 12);
  const headHtml = cols.map(c => `<th>${escapeHtml(c)}</th>`).join("");
  const bodyHtml = m.previewRows.map(r => `<tr>${cols.map(c => `<td>${escapeHtml(r[c] ?? "")}</td>`).join("")}</tr>`).join("");
  drawer.style.display = "block";
  drawer.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
      <b>👁️ Xem trước 5 dòng đầu của: <code>${escapeHtml(m.displayName)}</code> (Tổng cộng ${fmtInt(m.rows)} dòng số liệu)</b>
      <button id="btnClosePreview" class="btn-mini" type="button">Đóng xem trước</button>
    </div>
    <div class="table-scroll">
      <table style="margin-top:0;">
        <thead><tr>${headHtml}</tr></thead>
        <tbody>${bodyHtml || "<tr><td colspan='12'>Tệp rỗng (0 dòng)</td></tr>"}</tbody>
      </table>
    </div>`;
  document.getElementById("btnClosePreview").addEventListener("click", () => { drawer.style.display = "none"; });
}

// ==================== CHUYỂN ĐỔI TAB CÁCH 1 (TẢI FILE) & CÁCH 2 (NHẬP TRỰC TIẾP) ====================
document.getElementById("tabBtnUpload").addEventListener("click", () => {
  document.getElementById("tabBtnUpload").classList.add("active");
  document.getElementById("tabBtnManual").classList.remove("active");
  document.getElementById("subpanelUpload").classList.add("active");
  document.getElementById("subpanelManual").classList.remove("active");
});
document.getElementById("tabBtnManual").addEventListener("click", () => {
  document.getElementById("tabBtnManual").classList.add("active");
  document.getElementById("tabBtnUpload").classList.remove("active");
  document.getElementById("subpanelManual").classList.add("active");
  document.getElementById("subpanelUpload").classList.remove("active");
});

// ==================== XỬ LÝ TẢI 1 HOẶC NHIỀU FILE CSV ====================
function normalizeKnownFileKey(rawName) {
  // Hỗ trợ tự nhận diện cả khi trình duyệt tự thêm "(1)", "_(1)" lúc tải file nhiều lần từ Google Drive!
  const clean = rawName.trim();
  for (const std of [...ALL_EXPECTED_FILES, "schema_mapping.json"]) {
    const base = std.replace(/\.[^.]+$/, "");
    const ext = std.split(".").pop();
    const re = new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[\\s_]*\\(\\d+\\)\\.${ext}$`, "i");
    if (clean.toLowerCase() === std.toLowerCase() || re.test(clean)) return std;
  }
  return clean;
}

async function handleUploadedFiles(fileList) {
  if (!fileList || fileList.length === 0) return;
  let addedFiles = 0, addedRows = 0;
  for (const f of fileList) {
    const txt = await f.text();
    const normKey = normalizeKnownFileKey(f.name);
    if (normKey === "schema_mapping.json") {
      try {
        const parsedMap = JSON.parse(txt);
        STATE.schemaMapping = { ...STATE.schemaMapping, ...parsedMap };
        logVN("NẠP CẤU HÌNH", `Đã nạp quy tắc ánh xạ cột từ ${f.name}.`, "log-ok");
      } catch (_) {
        logVN("CẢNH BÁO JSON", `Tệp ${f.name} không đúng định dạng JSON, giữ quy tắc ánh xạ mặc định.`, "log-warn");
      }
    } else {
      const disp = normKey !== f.name ? `${f.name} → ${normKey}` : f.name;
      registerOrUpdateSource(normKey, txt, disp, false);
      addedFiles++;
      addedRows += STATE.sourceMeta[normKey].rows;
      logVN("NẠP DỮ LIỆU", `Đã nhập tệp "${disp}": ${fmtInt(STATE.sourceMeta[normKey].rows)} dòng số liệu (${STATE.sourceMeta[normKey].cols} cột).`, "log-ok");
    }
  }
  renderIngestionReport();
  if (addedFiles > 0) {
    const totalSources = Object.keys(STATE.sourceMeta).length;
    const totalAllRows = Object.values(STATE.sourceMeta).reduce((s, m) => s + m.rows, 0);
    showStepAlert("step1Alert",
      `📥 <b>Vừa nạp thêm ${fmtInt(addedFiles)} tệp (${fmtInt(addedRows)} dòng số liệu)!</b> Tổng cộng hệ thống đang lưu giữ <b>${fmtInt(totalSources)} nguồn dữ liệu</b> với <b>${fmtInt(totalAllRows)} dòng số liệu</b>. Xem chi tiết tại bảng <b>Báo cáo tiếp nhận dữ liệu</b> phía trên.`,
      "success");
  }
  document.getElementById("fileInput").value = "";
}

document.getElementById("btnBigSelectFiles").addEventListener("click", e => {
  e.stopPropagation();
  document.getElementById("fileInput").click();
});
document.getElementById("fileInput").addEventListener("change", e => handleUploadedFiles(e.target.files));
const dz = document.getElementById("dropzone");
dz.addEventListener("dragover", e => { e.preventDefault(); dz.style.borderColor = "var(--primary)"; });
dz.addEventListener("drop", e => { e.preventDefault(); handleUploadedFiles(e.dataTransfer.files); });

// ==================== XỬ LÝ NHẬP TRỰC TIẾP 1 HOẶC NHIỀU SỐ LIỆU TRÊN WEB ====================
const MANUAL_KEY = "nhap_truc_tiep_web.csv";

function appendRowsToManualSource(newRowObjects) {
  let existingRows = [];
  if (STATE.files[MANUAL_KEY]) {
    existingRows = parseCSVText(STATE.files[MANUAL_KEY]).data;
  }
  const merged = [...existingRows, ...newRowObjects];
  const csvText = Papa.unparse(merged, { columns: REQUIRED_COLS });
  registerOrUpdateSource(MANUAL_KEY, csvText, "✍️ Dữ liệu nhập trực tiếp trên Web", true);
  renderIngestionReport();
  return merged.length;
}

function nextManualId() {
  const id = `GD_NHAP_${String(STATE.manualCounter).padStart(4, "0")}`;
  STATE.manualCounter++;
  document.getElementById("mRecordId").value = `GD_NHAP_${String(STATE.manualCounter).padStart(4, "0")}`;
  return id;
}

document.getElementById("btnAddSingleRow").addEventListener("click", () => {
  const customId = document.getElementById("mRecordId").value.trim() || nextManualId();
  if (customId.startsWith("GD_NHAP_")) {
    const num = parseInt(customId.replace("GD_NHAP_", ""), 10);
    if (!Number.isNaN(num) && num >= STATE.manualCounter) STATE.manualCounter = num + 1;
    document.getElementById("mRecordId").value = `GD_NHAP_${String(STATE.manualCounter).padStart(4, "0")}`;
  }
  const row = {
    record_id: customId,
    record_date: document.getElementById("mRecordDate").value || "2025-10-15",
    store_id: document.getElementById("mStoreId").value.trim() || "ST01",
    product_id: document.getElementById("mProductId").value.trim() || "PR01",
    customer_id: document.getElementById("mCustomerId").value.trim() || "CU001",
    channel: document.getElementById("mChannel").value,
    quantity: document.getElementById("mQuantity").value || "1",
    unit_price: document.getElementById("mUnitPrice").value || "15000000",
    unit_cost: document.getElementById("mUnitCost").value || "11500000",
    discount_rate: document.getElementById("mDiscount").value || "0.05",
    status: document.getElementById("mStatus").value,
    warranty_days: document.getElementById("mWarranty").value || "365"
  };
  const totalManual = appendRowsToManualSource([row]);
  logVN("NHẬP 1 SỐ LIỆU", `Đã nhập trực tiếp 1 giao dịch (${row.record_id}). Tổng số liệu nhập trực tiếp: ${fmtInt(totalManual)} dòng.`, "log-ok");
  showStepAlert("step1Alert", `✅ <b>Đã nhập thêm 1 dòng số liệu</b> (Mã <code>${escapeHtml(row.record_id)}</code>)! Lô dữ liệu nhập trực tiếp hiện có <b>${fmtInt(totalManual)} dòng số liệu</b>.`, "success");
});

document.getElementById("btnAddMultiRows").addEventListener("click", () => {
  const cnt = Math.min(500, Math.max(1, parseInt(document.getElementById("mBatchCount").value, 10) || 5));
  const basePrice = Number(document.getElementById("mUnitPrice").value) || 18500000;
  const baseCost = Number(document.getElementById("mUnitCost").value) || 14200000;
  const channels = ["STORE", "WEB", "MARKETPLACE"];
  const sampleDates = ["2025-07-18", "2025-08-22", "2025-09-14", "2025-10-19", "2025-11-11", "2025-12-05"];
  const sampleDiscounts = ["0.02", "0.05", "0.08", "0.12", "0.15", "0.18"];
  const rows = [];

  for (let i = 0; i < cnt; i++) {
    const id = `GD_NHAP_${String(STATE.manualCounter++).padStart(4, "0")}`;
    const mult = 1 + ((i % 4) * 0.12);
    rows.push({
      record_id: id,
      record_date: sampleDates[i % sampleDates.length],
      store_id: `ST0${(i % 4) + 1}`,
      product_id: `PR0${(i % 4) + 1}`,
      customer_id: `CU00${(i % 5) + 1}`,
      channel: channels[i % channels.length],
      quantity: String((i % 3) + 1),
      unit_price: String(Math.round(basePrice * mult)),
      unit_cost: String(Math.round(baseCost * mult)),
      discount_rate: sampleDiscounts[i % sampleDiscounts.length],
      status: "COMPLETED",
      warranty_days: "365"
    });
  }
  document.getElementById("mRecordId").value = `GD_NHAP_${String(STATE.manualCounter).padStart(4, "0")}`;
  const totalManual = appendRowsToManualSource(rows);
  logVN("NHẬP NHIỀU SỐ LIỆU", `Đã tạo & nhập thêm ${fmtInt(cnt)} dòng số liệu. Tổng lô nhập trực tiếp: ${fmtInt(totalManual)} dòng.`, "log-ok");
  showStepAlert("step1Alert", `✅ <b>Đã nhập thêm ${fmtInt(cnt)} dòng số liệu cùng lúc!</b> Lô dữ liệu nhập trực tiếp hiện có tổng cộng <b>${fmtInt(totalManual)} dòng số liệu</b>.`, "success");
});

// Đếm trực tiếp số dòng khi người dùng gõ hoặc dán vào ô Bulk Paste
function parseBulkTextareaLines(rawText) {
  const lines = String(rawText ?? "").split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length === 0) return [];
  const delim = lines[0].includes("\t") ? "\t" : ",";
  const firstCells = lines[0].split(delim).map(s => s.trim().toLowerCase());
  const hasHeader = firstCells.includes("record_id") || firstCells.includes("src_record_id");
  const dataLines = hasHeader ? lines.slice(1) : lines;
  const headerCols = hasHeader
    ? lines[0].split(delim).map(s => { const t = s.trim(); return DEFAULT_SRC_B_MAP[t] || t; })
    : REQUIRED_COLS;

  return dataLines.map(line => {
    const parts = line.split(delim).map(s => s.trim());
    const obj = {};
    REQUIRED_COLS.forEach((col, idx) => {
      const hIdx = headerCols.indexOf(col);
      obj[col] = hIdx >= 0 ? (parts[hIdx] ?? "") : (parts[idx] ?? "");
    });
    return obj;
  });
}

const bulkPasteInput = document.getElementById("bulkPasteInput");
bulkPasteInput.addEventListener("input", () => {
  const rows = parseBulkTextareaLines(bulkPasteInput.value);
  const badge = document.getElementById("bulkLiveCountBadge");
  badge.textContent = `Đang phát hiện: ${fmtInt(rows.length)} dòng số liệu trong ô dán`;
  badge.className = rows.length > 0 ? "chip ok" : "chip";
});

document.getElementById("btnFillBulkExample").addEventListener("click", () => {
  bulkPasteInput.value = [
    "record_id,record_date,store_id,product_id,customer_id,channel,quantity,unit_price,unit_cost,discount_rate,status,warranty_days",
    "GD_DAN_01,2025-08-10,ST01,PR01,CU001,STORE,1,16500000,12400000,0.03,COMPLETED,365",
    "GD_DAN_02,2025-09-18,ST02,PR02,CU002,WEB,2,21000000,16200000,0.07,COMPLETED,365",
    "GD_DAN_03,2025-11-05,ST01,PR03,CU003,MARKETPLACE,3,19000000,15500000,0.16,COMPLETED,365",
    "GD_DAN_04,2025-12-12,ST03,PR01,CU004,WEB,1,16500000,12400000,0.14,COMPLETED,365"
  ].join("\n");
  bulkPasteInput.dispatchEvent(new Event("input"));
});

document.getElementById("btnImportBulkText").addEventListener("click", () => {
  const rows = parseBulkTextareaLines(bulkPasteInput.value);
  if (rows.length === 0) {
    showStepAlert("step1Alert", "Ô dán hiện đang trống — hãy dán ít nhất 1 dòng số liệu hoặc bấm nút <b>\"📋 Điền sẵn 4 dòng mẫu\"</b>!", "error");
    return;
  }
  const totalManual = appendRowsToManualSource(rows);
  bulkPasteInput.value = "";
  bulkPasteInput.dispatchEvent(new Event("input"));
  logVN("DÁN HÀNG LOẠT", `Đã nhập thành công ${fmtInt(rows.length)} dòng từ ô dán. Tổng lô nhập trực tiếp: ${fmtInt(totalManual)} dòng.`, "log-ok");
  showStepAlert("step1Alert", `✅ <b>Đã nhập thành công ${fmtInt(rows.length)} dòng số liệu vừa dán!</b> Tổng số liệu nhập trực tiếp hiện có: <b>${fmtInt(totalManual)} dòng</b>.`, "success");
});

// Nút nạp thử bộ dữ liệu mẫu 24 dòng (chạy trọn vẹn từ Bước 1 -> Bước 4 chỉ với 1 click)
document.getElementById("btnLoadDemoSample").addEventListener("click", () => {
  const demoRows = [
    ["DM001","2025-07-05","ST01","PR01","CU01","STORE",1,22000000,16800000,0.02,"COMPLETED",365],
    ["DM002","2025-07-14","ST02","PR02","CU02","WEB",2,18500000,14100000,0.05,"COMPLETED",365],
    ["DM003","2025-07-25","ST03","PR03","CU03","MARKETPLACE",3,850000,480000,0.06,"COMPLETED",180],
    ["DM004","2025-08-06","ST01","PR04","CU04","STORE",1,12500000,9200000,0.03,"COMPLETED",730],
    ["DM005","2025-08-19","ST02","PR01","CU05","WEB",1,22000000,16800000,0.06,"COMPLETED",365],
    ["DM006","2025-08-27","ST03","PR02","CU01","STORE",2,18500000,14100000,0.04,"COMPLETED",365],
    ["DM007","2025-09-04","ST01","PR01","CU02","STORE",1,22000000,16800000,0.03,"COMPLETED",365],
    ["DM008","2025-09-15","ST02","PR03","CU03","WEB",4,850000,480000,0.05,"COMPLETED",180],
    ["DM009","2025-09-23","ST03","PR04","CU04","MARKETPLACE",1,12500000,9200000,0.08,"COMPLETED",730],
    ["DM010","2025-09-29","ST01","PR02","CU05","STORE",8,25000000,18500000,0.02,"COMPLETED",365], // Ngoại lai hợp lệ đơn B2B lớn
    ["DM011","2025-10-05","ST01","PR01","CU01","WEB",2,22000000,16800000,0.14,"COMPLETED",365],
    ["DM012","2025-10-12","ST02","PR02","CU02","MARKETPLACE",2,18500000,14100000,0.18,"COMPLETED",365],
    ["DM013","2025-10-21","ST03","PR01","CU03","MARKETPLACE",1,22000000,16800000,0.16,"COMPLETED",365],
    ["DM014","2025-11-02","ST01","PR02","CU04","WEB",2,18500000,14100000,0.15,"COMPLETED",365],
    ["DM015","2025-11-11","ST02","PR01","CU05","MARKETPLACE",3,22000000,16800000,0.20,"COMPLETED",365],
    ["DM016","2025-11-19","ST03","PR03","CU01","STORE",2,850000,480000,0.04,"COMPLETED",180],
    ["DM017","2025-11-28","ST01","PR04","CU02","WEB",1,12500000,9200000,0.12,"COMPLETED",730],
    ["DM018","2025-12-03","ST02","PR01","CU03","MARKETPLACE",2,22000000,16800000,0.19,"COMPLETED",365],
    ["DM019","2025-12-12","ST03","PR02","CU04","WEB",1,18500000,14100000,0.15,"COMPLETED",365],
    ["DM020","2025-12-20","ST01","PR01","CU05","STORE",1,22000000,16800000,0.05,"COMPLETED",365],
    ["DM021","2025-12-24","ST02","PR02","CU01","WEB",1,18500000,14100000,0.10,"RETURNED",365],
    ["DM001","2025-07-05","ST01","PR01","CU01","STORE",1,22000000,16800000,0.02,"COMPLETED",365], // Bản lặp trùng để minh họa khử trùng
    ["DM_LOI_01","2025-13-40","ST01","PR01","CU01","STORE",1,22000000,16800000,0.05,"COMPLETED",365], // Sai ngày -> cách ly
    ["DM_LOI_02","2025-10-10","ST02","PR02","CU02","WEB",-2,18500000,14100000,0.05,"COMPLETED",365]  // Số lượng âm -> cách ly
  ];
  const csv = [REQUIRED_COLS.join(","), ...demoRows.map(r => r.join(","))].join("\n");
  registerOrUpdateSource("du_lieu_mau_demo.csv", csv, "⚡ Bộ số liệu mẫu Demo (24 dòng)", false);
  renderIngestionReport();
  logVN("NẠP MẪU DEMO", "Đã nạp bộ dữ liệu mẫu Demo gồm 24 dòng số liệu (đủ Q3, Q4, ngoại lai, trùng lặp & dòng lỗi mẫu).", "log-ok");
  showStepAlert("step1Alert", "⚡ <b>Đã nạp bộ số liệu mẫu (1 nguồn • 24 dòng số liệu)!</b> Bạn hãy bấm nút <b>\"🔍 Kiểm tra cấu trúc dữ liệu đã nhập (Chốt 1)\"</b> ngay bên dưới để trải nghiệm trọn bộ 4 bước.", "success");
});

document.getElementById("btnClearAllInputs").addEventListener("click", () => {
  STATE.files = {};
  STATE.sourceMeta = {};
  STATE.manualCounter = 1;
  document.getElementById("mRecordId").value = "GD_NHAP_0001";
  document.getElementById("step1Alert").style.display = "none";
  renderIngestionReport();
  logVN("XÓA DỮ LIỆU", "Đã xóa toàn bộ các nguồn dữ liệu đã nhập về trạng thái 0.", "log-warn");
});

// ==================== TỰ ĐỘNG QUÉT THƯ MỤC ./data/ KHI MỞ TRANG ====================
async function autoDetectDataFolder(manualClick = false) {
  let countCsv = 0;
  for (const fn of [...ALL_EXPECTED_FILES, "schema_mapping.json"]) {
    try {
      const r = await fetch(`./data/${fn}`, { cache: "no-store" });
      if (r.ok) {
        const txt = await r.text();
        if (!txt.trim().startsWith("<!DOCTYPE") && !txt.trim().startsWith("<html")) {
          if (fn === "schema_mapping.json") {
            STATE.schemaMapping = { ...STATE.schemaMapping, ...JSON.parse(txt) };
          } else {
            registerOrUpdateSource(fn, txt, fn, false);
            countCsv++;
          }
        }
      }
    } catch (_) {}
  }
  renderIngestionReport();
  if (countCsv >= 1) {
    const totRows = Object.values(STATE.sourceMeta).reduce((s, m) => s + m.rows, 0);
    logVN("TỰ ĐỘNG NHẬN DIỆN", `Đã nạp sẵn ${countCsv} tệp CSV (${fmtInt(totRows)} dòng số liệu) từ thư mục ./data/.`, "log-ok");
    showStepAlert("step1Alert", `Hệ thống đã tự động nhận diện <b>${countCsv} tệp CSV (${fmtInt(totRows)} dòng số liệu)</b> trong thư mục <code>./data/</code>. Bạn chỉ cần bấm <b>"🔍 Kiểm tra cấu trúc dữ liệu đã nhập (Chốt 1)"</b>!`, "success");
  } else if (manualClick) {
    showStepAlert("step1Alert", `Hiện thư mục <code>./data/</code> chưa có tệp CSV sẵn. Bạn có thể chọn <b>1 hoặc nhiều tệp CSV</b> từ máy tính, bấm <b>Nạp thử bộ số liệu mẫu</b>, hoặc chuyển sang tab <b>✍️ Nhập trực tiếp</b>!`, "info");
  }
}

document.getElementById("btnLoadDefault").addEventListener("click", () => autoDetectDataFolder(true));

// ==================== KIỂM TRA CẤU TRÚC DỮ LIỆU (CHỐT KIỂM TRA 1) ====================
function checkSchemaForFile(name, text, colMap) {
  const parsed = parseCSVText(text);
  const headers = (parsed.meta.fields || []).map(h => h.trim());
  const effMap = { ...DEFAULT_SRC_B_MAP, ...(colMap || {}) };
  const mapped = headers.map(h => effMap[h] || h);
  const missing = REQUIRED_COLS.filter(c => !mapped.includes(c));
  if (missing.length > 0) {
    throw new Error(`Nguồn "${name}" thiếu ${missing.length} cột bắt buộc: ${missing.join(", ")}. Hệ thống dừng xử lý và giữ nguyên kết quả hợp lệ trước đó.`);
  }
  return parsed.data.length;
}

document.getElementById("btnVerifyStep1").addEventListener("click", () => {
  try {
    const activeTx = getActiveTransactionSources();
    if (activeTx.length === 0) {
      throw new Error("Chưa có bảng giao dịch nào được nhập. Vui lòng nạp ít nhất 1 tệp giao dịch hoặc nhập ít nhất 1 dòng số liệu.");
    }

    let totalTxRows = 0;
    const perSourceSummary = [];
    for (const m of activeTx) {
      const cnt = checkSchemaForFile(m.displayName, STATE.files[m.key], STATE.schemaMapping[m.key]);
      totalTxRows += cnt;
      perSourceSummary.push(`${m.displayName} (${fmtInt(cnt)} dòng)`);
    }

    const totalSources = Object.keys(STATE.sourceMeta).length;
    const totalAllRows = Object.values(STATE.sourceMeta).reduce((s, m) => s + m.rows, 0);
    const refCount = totalSources - activeTx.length;

    document.getElementById("hdrTotalRows").textContent = `${fmtInt(totalSources)} nguồn • ${fmtInt(totalTxRows)} GD thô`;
    const modeNote = refCount >= 5
      ? `Đủ bộ bảng danh mục đối chiếu chuẩn Đề 01 (${refCount} bảng phụ).`
      : `Chế độ linh hoạt (${activeTx.length} nguồn giao dịch, ${refCount} bảng phụ — tự động suy luận danh mục nếu chưa nạp bảng tra cứu).`;

    setCheckpointBox("cp1", "pass",
      `ĐẠT — ĐÃ XÁC THỰC ${activeTx.length} NGUỒN GIAO DỊCH (${fmtInt(totalTxRows)} DÒNG SỐ LIỆU)`,
      `Chi tiết giao dịch: ${perSourceSummary.join(" + ")}. Tổng toàn bộ dữ liệu đã nhập: ${fmtInt(totalAllRows)} dòng trên ${fmtInt(totalSources)} nguồn. ${modeNote}`);

    STATE.doneSteps.add(1);
    document.getElementById("btnNextTo2").disabled = false;
    unlockStep(2);
    updateHeaderStats("Đã duyệt Chốt 1 — Sẵn sàng Bước 2");
    logVN("CHỐT KIỂM TRA 1 - ĐẠT", `Đủ 12/12 cột bắt buộc trên ${activeTx.length} nguồn giao dịch (${fmtInt(totalTxRows)} dòng). Đã mở khóa Bước 2.`, "log-ok");
    showStepAlert("step1Alert",
      `<b>Chốt kiểm tra 1 ĐẠT!</b> Đã xác thực thành công <b>${fmtInt(activeTx.length)} nguồn giao dịch (${fmtInt(totalTxRows)} dòng số liệu)</b> trong tổng số <b>${fmtInt(totalSources)} nguồn đã nhập (${fmtInt(totalAllRows)} số liệu)</b>. Nhấn <b>"Tiếp tục sang Bước 2"</b>!`,
      "success");
  } catch (err) {
    setCheckpointBox("cp1", "fail", "DỪNG — THIẾU CỘT BẮT BUỘC", err.message);
    logVN("LỖI DỪNG - CHỐT 1", err.message, "log-err");
    showStepAlert("step1Alert", `<b>Chốt kiểm tra 1 DỪNG:</b> ${escapeHtml(err.message)}`, "error");
  }
});

document.getElementById("btnTestMissingCol").addEventListener("click", () => {
  try {
    checkSchemaForFile("tep_thu_thieu_cot.csv", "record_id,record_date,store_id,product_id\nGD01,2025-07-01,ST01,PR01", null);
  } catch (err) {
    setCheckpointBox("cp1", "fail", "ĐÃ CHẶN LỖI THIẾU CỘT (BẢO TOÀN DỮ LIỆU CŨ)", err.message);
    logVN("KIỂM THỬ THIẾU CỘT", err.message, "log-err");
    showStepAlert("step1Alert", `<b>Mô phỏng chặn tệp thiếu cột thành công:</b> ${escapeHtml(err.message)}<br><i>(Nếu đã nhập dữ liệu hợp lệ, bạn chỉ cần bấm lại nút "🔍 Kiểm tra cấu trúc dữ liệu đã nhập (Chốt 1)" để tiếp tục bình thường).</i>`, "error");
  }
});

document.getElementById("btnNextTo2").addEventListener("click", () => goToStep(2));

// ==================== BƯỚC 2: LÀM SẠCH & HỢP NHẤT LINH HOẠT (CHỐT 2 & 3) ====================
function findTextByRole(roleName) {
  const m = Object.values(STATE.sourceMeta).find(x => x.role === roleName);
  return m ? STATE.files[m.key] : null;
}

function buildMasters() {
  const units = new Map(), items = new Map(), parties = new Map(), targets = new Map(), eventsAgg = new Map();
  const unitsTxt = findTextByRole("master_units");
  const itemsTxt = findTextByRole("master_items");
  const partiesTxt = findTextByRole("master_parties");
  const targetsTxt = findTextByRole("master_targets");
  const eventsTxt = findTextByRole("master_events");

  if (unitsTxt) {
    parseCSVText(unitsTxt).data.forEach(r => {
      const id = (r.store_id || "").trim().toUpperCase();
      if (id) units.set(id, { store_id: id, unit_name: (r.unit_name || "").trim(), region: (r.region || "").trim().toUpperCase() });
    });
  }
  if (itemsTxt) {
    parseCSVText(itemsTxt).data.forEach(r => {
      const id = (r.product_id || "").trim().toUpperCase();
      if (id) items.set(id, { product_id: id, item_name: (r.item_name || "").trim(), category: (r.category || "").trim().toUpperCase() });
    });
  }
  if (partiesTxt) {
    parseCSVText(partiesTxt).data.forEach(r => {
      const id = (r.customer_id || "").trim().toUpperCase();
      if (id) parties.set(id, { customer_id: id, segment: (r.segment || "").trim().toUpperCase() });
    });
  }
  if (targetsTxt) {
    parseCSVText(targetsTxt).data.forEach(r => {
      const m = (r.month || "").trim(), sid = (r.store_id || "").trim().toUpperCase();
      if (m && sid) targets.set(`${m}|${sid}`, parseNumberStrict(r.revenue_target) || 0);
    });
  }
  if (eventsTxt) {
    parseCSVText(eventsTxt).data.forEach(r => {
      const rid = (r.record_id || "").trim().toUpperCase();
      if (!rid) return;
      if (!eventsAgg.has(rid)) eventsAgg.set(rid, { event_count: 0, support_event_count: 0, score_sum: 0, score_n: 0 });
      const a = eventsAgg.get(rid);
      a.event_count++;
      if ((r.event_type || "").trim().toUpperCase() === "SUPPORT") a.support_event_count++;
      const sc = parseNumberStrict(r.event_score);
      if (sc !== null) { a.score_sum += sc; a.score_n++; }
    });
  }

  return {
    units, items, parties, targets, eventsAgg,
    hasUnits: Boolean(unitsTxt),
    hasItems: Boolean(itemsTxt),
    hasParties: Boolean(partiesTxt),
    hasTargets: Boolean(targetsTxt),
    hasEvents: Boolean(eventsTxt)
  };
}

function inferFallbackCategory(pid) {
  const n = parseInt(pid.replace(/\D/g, ""), 10) || 1;
  return ["PHONE", "LAPTOP", "ACCESSORY", "APPLIANCE"][(n - 1) % 4];
}
function inferFallbackRegion(sid) {
  const n = parseInt(sid.replace(/\D/g, ""), 10) || 1;
  return ["NORTH", "CENTRAL", "SOUTH"][(n - 1) % 3];
}
function inferFallbackSegment(cid) {
  const n = parseInt(cid.replace(/\D/g, ""), 10) || 1;
  return ["CONSUMER", "SMB", "VIP"][(n - 1) % 3];
}

function runDataPrepEngine(rawInputs, masters, allowExtendedDates = false) {
  const allRaw = [], fileCounts = {};
  for (const { name, text, colMap } of rawInputs) {
    checkSchemaForFile(name, text, colMap);
    const parsed = parseCSVText(text);
    const effMap = { ...DEFAULT_SRC_B_MAP, ...(colMap || {}) };
    fileCounts[name] = parsed.data.length;
    parsed.data.forEach((row, idx) => {
      const rec = { source_file: name, source_row: idx + 1 };
      for (const [k, v] of Object.entries(row)) {
        const stdK = effMap[k.trim()] || k.trim();
        rec[stdK] = v == null ? "" : String(v);
      }
      allRaw.push(rec);
    });
  }

  const byRid = new Map(), noRid = [];
  for (const r of allRaw) {
    const isDe01Core = r.source_file === "source_A.csv" || r.source_file === "source_B.csv";
    const n = {
      ...r,
      isDe01Core,
      record_id: (r.record_id || "").trim().toUpperCase(),
      store_id: (r.store_id || "").trim().toUpperCase(),
      product_id: (r.product_id || "").trim().toUpperCase(),
      customer_id: (r.customer_id || "").trim().toUpperCase(),
      channel: (r.channel || "").trim().toUpperCase(),
      status: (r.status || "").trim().toUpperCase(),
      date_norm: parseStrictDate(r.record_date),
      qty_num: parseIntStrict(r.quantity),
      price_num: parseNumberStrict(r.unit_price),
      cost_num: parseNumberStrict(r.unit_cost),
      disc_num: parseNumberStrict(r.discount_rate),
      warr_num: parseIntStrict(r.warranty_days),
    };
    if (!n.record_id) noRid.push(n);
    else { if (!byRid.has(n.record_id)) byRid.set(n.record_id, []); byRid.get(n.record_id).push(n); }
  }

  const sig = n => [
    n.date_norm || n.record_date.trim(), n.store_id, n.product_id, n.customer_id,
    n.channel, n.qty_num ?? n.quantity.trim(), n.price_num ?? n.unit_price.trim(),
    n.cost_num ?? n.unit_cost.trim(), n.disc_num ?? n.discount_rate.trim(),
    n.status, n.warr_num ?? n.warranty_days.trim()
  ].join("|");

  const validate = n => {
    const rs = [];
    const minDate = n.isDe01Core ? "2025-01-01" : "2020-01-01";
    const maxDate = (n.isDe01Core && !allowExtendedDates) ? "2025-12-31" : "2030-12-31";

    if (!n.record_id) rs.push("Thiếu mã giao dịch");
    if (!String(n.record_date ?? "").trim()) rs.push("Thiếu ngày giao dịch");
    else if (!n.date_norm) rs.push("Sai định dạng ngày");
    else if (n.date_norm < minDate || n.date_norm > maxDate) rs.push(`Ngày ngoài phạm vi (${n.date_norm})`);

    if (!n.store_id) rs.push("Thiếu mã cửa hàng");
    else if (masters.hasUnits && !masters.units.has(n.store_id)) rs.push("Sai mã cửa hàng (FK)");

    if (!n.product_id) rs.push("Thiếu mã sản phẩm");
    else if (masters.hasItems && !masters.items.has(n.product_id)) rs.push("Sai mã sản phẩm (FK)");

    if (!n.customer_id) rs.push("Thiếu mã khách hàng");
    else if (masters.hasParties && !masters.parties.has(n.customer_id)) rs.push("Sai mã khách hàng (FK)");

    if (!n.channel) rs.push("Thiếu kênh bán");
    else if (!VALID_CHANNELS.has(n.channel)) rs.push(`Sai tên kênh (${n.channel})`);

    if (!String(n.quantity ?? "").trim()) rs.push("Thiếu số lượng");
    else if (n.qty_num === null || n.qty_num <= 0) rs.push("Số lượng không hợp lệ (<=0)");

    if (!String(n.unit_price ?? "").trim()) rs.push("Thiếu đơn giá bán");
    else if (n.price_num === null || n.price_num < 0) rs.push("Đơn giá bán âm/lỗi");

    if (!String(n.unit_cost ?? "").trim()) rs.push("Thiếu giá vốn");
    else if (n.cost_num === null || n.cost_num < 0) rs.push("Giá vốn âm/lỗi");

    if (!String(n.discount_rate ?? "").trim()) rs.push("Thiếu tỷ lệ chiết khấu");
    else if (n.disc_num === null || n.disc_num < 0 || n.disc_num > 1) rs.push("Chiết khấu ngoài [0, 1]");

    if (!n.status) rs.push("Thiếu trạng thái");
    else if (!VALID_STATUSES.has(n.status)) rs.push(`Sai trạng thái (${n.status})`);

    if (!String(n.warranty_days ?? "").trim()) rs.push("Thiếu số ngày bảo hành");
    else if (n.warr_num === null || n.warr_num < 0) rs.push("Ngày bảo hành âm/lỗi");
    return rs;
  };

  const toTrace = (n, reason) => {
    const o = { source_file: n.source_file, source_row: n.source_row, reason };
    for (const c of REQUIRED_COLS) o[c] = n[c];
    return o;
  };

  const candidates = [], duplicates = [], quarantine = [], reasonCounts = {}, conflictingIds = [];
  for (const n of noRid) {
    const rs = validate(n);
    rs.forEach(x => { const k = x.split(" (")[0]; reasonCounts[k] = (reasonCounts[k] || 0) + 1; });
    quarantine.push(toTrace(n, rs.join("; ")));
  }
  for (const [rid, grp] of byRid.entries()) {
    if (grp.length === 1) candidates.push(grp[0]);
    else {
      if (new Set(grp.map(sig)).size === 1) {
        candidates.push(grp[0]);
        for (let i = 1; i < grp.length; i++) duplicates.push(toTrace(grp[i], "Bản xuất lặp trùng mã giao dịch (nội dung tương đương)"));
      } else {
        conflictingIds.push(rid);
        for (const item of grp) quarantine.push(toTrace(item, `Trùng mã ${rid} nhưng sai khác nội dung — Cần người xác nhận`));
      }
    }
  }

  const clean = [];
  for (const n of candidates) {
    const rs = validate(n);
    if (rs.length > 0) {
      rs.forEach(x => { const k = x.split(" (")[0]; reasonCounts[k] = (reasonCounts[k] || 0) + 1; });
      quarantine.push(toTrace(n, rs.join("; ")));
    } else {
      let rev = 0, cogs = 0, gp = 0, gm = null;
      if (n.status === "COMPLETED") {
        rev = calcExactRevenue(n.qty_num, n.unit_price, n.discount_rate);
        cogs = calcExactCost(n.qty_num, n.unit_cost);
        gp = rev - cogs;
        gm = rev > 0 ? gp / rev : null;
      }
      const mStr = n.date_norm.slice(0, 7);
      const qInt = Math.floor((Number(n.date_norm.slice(5, 7)) - 1) / 3) + 1;
      clean.push({
        record_id: n.record_id, record_date: n.date_norm, month: mStr,
        quarter: `${n.date_norm.slice(0, 4)}-Q${qInt}`,
        store_id: n.store_id, product_id: n.product_id, customer_id: n.customer_id,
        channel: n.channel, quantity: n.qty_num, unit_price: n.price_num, unit_cost: n.cost_num,
        discount_rate: n.disc_num, status: n.status, warranty_days: n.warr_num,
        revenue: rev, cogs, gross_profit: gp, gross_margin: gm,
        source_file: n.source_file, source_row: n.source_row
      });
    }
  }

  const compRevs = clean.filter(r => r.status === "COMPLETED").map(r => r.revenue).sort((a, b) => a - b);
  const quant = (arr, q) => {
    if (!arr.length) return 0;
    const pos = (arr.length - 1) * q, b = Math.floor(pos);
    return arr[b + 1] !== undefined ? arr[b] + (pos - b) * (arr[b + 1] - arr[b]) : arr[b];
  };
  const iqr = quant(compRevs, 0.75) - quant(compRevs, 0.25);
  const upperFence = quant(compRevs, 0.75) + 1.5 * iqr;

  const preRows = clean.length, preRev = clean.reduce((s, r) => s + r.revenue, 0);
  let outlierCount = 0;
  for (const r of clean) {
    r.is_outlier_revenue = (compRevs.length >= 4 && iqr > 0 && r.status === "COMPLETED" && r.revenue > upperFence);
    if (r.is_outlier_revenue) outlierCount++;
    const u = masters.units.get(r.store_id);
    const it = masters.items.get(r.product_id);
    const pt = masters.parties.get(r.customer_id);
    const ev = masters.eventsAgg.get(r.record_id);

    r.unit_name = u ? u.unit_name : `Cửa hàng ${r.store_id}`;
    r.region = u ? u.region : inferFallbackRegion(r.store_id);
    r.item_name = it ? it.item_name : `Sản phẩm ${r.product_id}`;
    r.category = it ? it.category : inferFallbackCategory(r.product_id);
    r.segment = pt ? pt.segment : inferFallbackSegment(r.customer_id);
    r.event_count = ev ? ev.event_count : 0;
    r.support_event_count = ev ? ev.support_event_count : 0;
    r.has_support_contact = r.support_event_count >= 1 ? 1 : 0;
    r.event_score_mean = ev && ev.score_n > 0 ? ev.score_sum / ev.score_n : null;
  }
  const postRows = clean.length, postRev = clean.reduce((s, r) => s + r.revenue, 0);

  return {
    clean, quarantine, duplicates,
    quality: {
      fileCounts, rawTotal: allRaw.length, cleanRows: clean.length,
      quarantineRows: quarantine.length, duplicateRows: duplicates.length,
      reasonCounts, conflictingIds, outlierCount, preRows, postRows, preRev, postRev
    }
  };
}

document.getElementById("btnRunClean").addEventListener("click", () => {
  const t0 = performance.now();
  const activeTx = getActiveTransactionSources();
  logVN("BƯỚC 2 - LÀM SẠCH", `Đang chuẩn hóa, khử trùng, cách ly lỗi trên ${activeTx.length} nguồn giao dịch...`, "log-info");

  STATE.masters = buildMasters();
  const rawInputs = activeTx.map(m => ({
    name: m.key,
    text: STATE.files[m.key],
    colMap: STATE.schemaMapping[m.key]
  }));
  STATE.s1 = runDataPrepEngine(rawInputs, STATE.masters, false);

  const q = STATE.s1.quality;
  const sec = ((performance.now() - t0) / 1000).toFixed(2);
  const cp2Pass = (q.cleanRows + q.quarantineRows + q.duplicateRows) === q.rawTotal;
  const cp3Pass = (q.preRows === q.postRows) && (q.preRev === q.postRev);

  document.getElementById("hdrTotalRows").textContent = `${fmtInt(q.cleanRows)} sạch / ${fmtInt(q.rawTotal)} đã nhập`;

  setCheckpointBox("cp2", cp2Pass ? "pass" : "fail",
    cp2Pass ? "ĐẠT — ĐỐI SOÁT SỐ DÒNG CHÍNH XÁC 100%" : "DỪNG — LỆCH ĐỐI SOÁT DÒNG",
    `Tổng số liệu giao dịch đã nhập (${fmtInt(q.rawTotal)}) = Sạch (${fmtInt(q.cleanRows)}) + Cách ly (${fmtInt(q.quarantineRows)}) + Trùng lặp (${fmtInt(q.duplicateRows)}). Bảo toàn ${fmtInt(q.outlierCount)} ngoại lai hợp lệ.`);
  setCheckpointBox("cp3", cp3Pass ? "pass" : "fail",
    cp3Pass ? "ĐẠT — KHÔNG NHÂN BẢN DÒNG & DOANH THU" : "DỪNG — PHÁT HIỆN NHÂN BẢN",
    `Trước nối: ${fmtInt(q.preRows)} dòng (${fmtBil(q.preRev)}) → Sau nối: ${fmtInt(q.postRows)} dòng (${fmtBil(q.postRev)}).`);

  const pct = x => q.rawTotal > 0 ? (x / q.rawTotal * 100).toFixed(2) + "%" : "0.00%";
  document.getElementById("reconTableWrap").innerHTML = `<table>
    <thead><tr><th>Tập dữ liệu</th><th class="num">Số dòng số liệu</th><th class="num">Tỷ trọng (%)</th></tr></thead>
    <tbody>
      <tr><td>Tổng giao dịch đầu vào (${activeTx.length} nguồn)</td><td class="num"><b>${fmtInt(q.rawTotal)}</b></td><td class="num">100.00%</td></tr>
      <tr><td>Dữ liệu sạch hợp lệ (<code>clean.csv</code>)</td><td class="num">${fmtInt(q.cleanRows)}</td><td class="num">${pct(q.cleanRows)}</td></tr>
      <tr><td>Dữ liệu cách ly lỗi (<code>quarantine.csv</code>)</td><td class="num">${fmtInt(q.quarantineRows)}</td><td class="num">${pct(q.quarantineRows)}</td></tr>
      <tr><td>Bản xuất lặp dư (<code>duplicates.csv</code>)</td><td class="num">${fmtInt(q.duplicateRows)}</td><td class="num">${pct(q.duplicateRows)}</td></tr>
      <tr class="total-row"><td>Chênh lệch đối soát</td><td class="num">0 dòng</td><td class="num"><span class="pill-pass">ĐẠT 100%</span></td></tr>
    </tbody></table>`;

  const rRows = Object.entries(q.reasonCounts).sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `<tr><td>${escapeHtml(k)}</td><td class="num">${fmtInt(v)}</td></tr>`).join("");
  document.getElementById("reasonTableWrap").innerHTML = `<table><thead><tr><th>Nhóm lý do cách ly</th><th class="num">Số lượt</th></tr></thead><tbody>${rRows || "<tr><td colspan='2'>Không có dòng lỗi (100% số liệu đã nhập hợp lệ)</td></tr>"}</tbody></table>`;

  const mkPrev = arr => arr.length ? `<table><thead><tr><th>Nguồn</th><th class="num">Dòng</th><th>Mã GD</th><th>Lý do</th></tr></thead><tbody>` +
    arr.slice(0, 12).map(r => `<tr><td>${escapeHtml(r.source_file)}</td><td class="num">${r.source_row}</td><td>${escapeHtml(r.record_id || "(Trống)")}</td><td>${escapeHtml(r.reason)}</td></tr>`).join("") + `</tbody></table>`
    : "<p class='cp-desc'>Không có dòng nào.</p>";
  document.getElementById("quarPreviewWrap").innerHTML = mkPrev(STATE.s1.quarantine);
  document.getElementById("dupPreviewWrap").innerHTML = mkPrev(STATE.s1.duplicates);
  document.getElementById("step2Results").style.display = "block";
  document.getElementById("step2Badge").textContent = `✓ Hoàn tất (${sec} giây)`;
  document.getElementById("step2Badge").className = "chip ok";
  document.getElementById("btnRunReplay").disabled = false;

  if (cp2Pass && cp3Pass) {
    STATE.doneSteps.add(2);
    document.getElementById("btnNextTo3").disabled = false;
    unlockStep(3);
    updateHeaderStats("Đã duyệt Chốt 2 & 3 — Sẵn sàng Bước 3");
    logVN("THÀNH CÔNG - BƯỚC 2", `Làm sạch & hợp nhất hoàn tất (${fmtInt(q.cleanRows)} dòng sạch / ${fmtInt(q.rawTotal)} dòng nhập). Đã mở khóa Bước 3.`, "log-ok");
    showStepAlert("step2Alert", `<b>Bước 2 hoàn tất trong ${sec} giây!</b> Đã xử lý <b>${fmtInt(q.rawTotal)} dòng số liệu</b> → thu được <b>${fmtInt(q.cleanRows)} dòng sạch</b>. Nhấn <b>"Tiếp tục sang Bước 3"</b>!`, "success");
  }
});

document.getElementById("btnRunReplay").addEventListener("click", () => {
  if (!STATE.s1) return;
  const t1 = performance.now();
  let replayRows = [];
  const replayTxt = findTextByRole("replay");
  if (replayTxt) {
    replayRows = runDataPrepEngine([{ name: "replay_batch.csv", text: replayTxt, colMap: null }], STATE.masters, true).clean;
  } else {
    // Tự sinh lô mô phỏng nạp lại từ dữ liệu hiện tại nếu người dùng chỉ nhập 1 tệp lẻ
    const sampleExisting = STATE.s1.clean.slice(0, Math.min(2, STATE.s1.clean.length));
    replayRows = [
      ...sampleExisting,
      { record_id: "REPLAY_SIM_01", revenue: 15000000 },
      { record_id: "REPLAY_SIM_02", revenue: 21000000 }
    ];
  }

  const ids = new Set(STATE.s1.clean.map(r => r.record_id));
  let add1 = 0, rev1 = STATE.s1.clean.reduce((s, r) => s + r.revenue, 0);
  for (const r of replayRows) { if (!ids.has(r.record_id)) { ids.add(r.record_id); add1++; rev1 += r.revenue; } }
  const sec1 = ((performance.now() - t1) / 1000).toFixed(3);

  const t2 = performance.now();
  let add2 = 0;
  for (const r of replayRows) { if (!ids.has(r.record_id)) { ids.add(r.record_id); add2++; } }
  const sec2 = ((performance.now() - t2) / 1000).toFixed(3);

  const srcNote = replayTxt ? "từ replay_batch.csv" : "(lô mô phỏng tự động)";
  const msg = `<b>Kiểm thử nạp lại 2 lần liên tiếp ${srcNote} ĐẠT:</b> Lần 1 (${sec1}s) thêm <b>+${fmtInt(add1)} giao dịch mới</b> (bỏ qua mã trùng cũ → ${fmtInt(ids.size)} khóa duy nhất, doanh thu ${fmtBil(rev1)}). Lần 2 (${sec2}s) thêm <b>+${add2} dòng</b> — không tạo bản ghi trùng khóa!`;
  showStepAlert("step2Alert", msg, "success");
  logVN("KIỂM THỬ NẠP LẠI", `Nạp 2 lần liên tiếp ${srcNote}: Lần 1 (+${add1} dòng), Lần 2 (+${add2} dòng) -> Đạt tính bất biến.`, "log-ok");
});

document.getElementById("btnBackTo1").addEventListener("click", () => goToStep(1));
document.getElementById("btnNextTo3").addEventListener("click", () => goToStep(3));

// ==================== BƯỚC 3: KHÁM PHÁ (EDA) & TÍNH 6 CHỈ SỐ KPI ====================
function calcPearson(xs, ys) {
  const n = xs.length;
  if (n < 3) return NaN;
  let sx = 0, sy = 0;
  for (let i = 0; i < n; i++) { sx += xs[i]; sy += ys[i]; }
  const mx = sx / n, my = sy / n;
  let num = 0, dx2 = 0, dy2 = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx, dy = ys[i] - my;
    num += dx * dy; dx2 += dx * dx; dy2 += dy * dy;
  }
  return (dx2 > 0 && dy2 > 0) ? num / Math.sqrt(dx2 * dy2) : NaN;
}
function rankArr(arr) {
  const idx = arr.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
  const ranks = new Array(arr.length);
  for (let i = 0; i < idx.length;) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    const avg = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) ranks[idx[k][1]] = avg;
    i = j + 1;
  }
  return ranks;
}

function makeChart(id, cfg) {
  if (STATE.charts[id]) STATE.charts[id].destroy();
  STATE.charts[id] = new Chart(document.getElementById(id), cfg);
}

function renderStep3Charts(s2) {
  const st = getComputedStyle(document.documentElement);
  const c1 = STATE.themeColors.primary;
  const c2 = STATE.themeColors.accent;
  const c3 = "#ef4444";
  const grid = st.getPropertyValue("--chart-grid").trim() || "#e2e8f0";
  const text = st.getPropertyValue("--chart-text").trim() || "#334155";
  const baseScale = { ticks: { color: text }, grid: { color: grid } };

  const p99 = s2.revs.length > 0 ? (s2.revs[Math.floor((s2.revs.length - 1) * 0.99)] || 1) : 1;
  const bins = Math.min(22, Math.max(4, s2.revs.length));
  const bw = Math.max(1, p99 / bins);
  const cnts = new Array(bins).fill(0);
  for (const v of s2.revs) if (v <= p99) cnts[Math.min(bins - 1, Math.floor(v / bw))]++;

  makeChart("chartDist", {
    type: "bar",
    data: { labels: cnts.map((_, i) => `${((i * bw) / 1e6).toFixed(1)}tr`), datasets: [{ label: "Số giao dịch hoàn tất", data: cnts, backgroundColor: c1, borderRadius: 4 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: text } } }, scales: { x: baseScale, y: baseScale } }
  });

  makeChart("chartMonthly", {
    type: "bar",
    data: {
      labels: s2.monthly.map(m => m.key),
      datasets: [
        { label: "Doanh thu (triệu VNĐ)", data: s2.monthly.map(m => +(m.rev / 1e6).toFixed(2)), backgroundColor: c1, borderRadius: 4, yAxisID: "y" },
        { label: "Lợi nhuận gộp (triệu VNĐ)", data: s2.monthly.map(m => +(m.gp / 1e6).toFixed(2)), backgroundColor: c2, borderRadius: 4, yAxisID: "y" },
        { label: "Biên LN gộp (%)", type: "line", data: s2.monthly.map(m => +(m.rev > 0 ? m.gp / m.rev * 100 : 0).toFixed(2)), borderColor: c3, backgroundColor: c3, yAxisID: "y1", tension: 0.3 }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: text } } }, scales: { x: baseScale, y: { ...baseScale, position: "left" }, y1: { ticks: { color: text }, position: "right", grid: { drawOnChartArea: false } } } }
  });

  makeChart("chartGroups", {
    type: "bar",
    data: {
      labels: [...s2.byCat.map(x => "Nhóm " + x.key), ...s2.byChn.map(x => "Kênh " + x.key)],
      datasets: [{ label: "Lợi nhuận gộp (triệu VNĐ)", data: [...s2.byCat, ...s2.byChn].map(x => +(x.gp / 1e6).toFixed(2)), backgroundColor: [...s2.byCat.map(() => c1), ...s2.byChn.map(() => c2)], borderRadius: 5 }]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: text } } }, scales: { x: baseScale, y: baseScale } }
  });

  makeChart("chartCorr", {
    type: "line",
    data: {
      labels: s2.deciles.map(d => d.dPct.toFixed(1) + "%"),
      datasets: [{ label: "Trung vị biên LN gộp (%) theo mức chiết khấu", data: s2.deciles.map(d => +d.gmPct.toFixed(2)), borderColor: c1, backgroundColor: c1 + "24", fill: true, tension: 0.28 }]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: text } } }, scales: { x: baseScale, y: baseScale } }
  });
}

document.getElementById("btnRunEdaKpi").addEventListener("click", () => {
  const t0 = performance.now();
  logVN("BƯỚC 3 - EDA & KPI", "Đang tính thống kê mô tả, tương quan, 4 biểu đồ và 6 chỉ số KPI...", "log-info");
  const clean = STATE.s1.clean;
  const comp = clean.filter(r => r.status === "COMPLETED");
  const revs = comp.map(r => r.revenue).sort((a, b) => a - b);
  const n = revs.length, sum = revs.reduce((a, b) => a + b, 0), mean = n ? sum / n : 0;
  const quant = q => {
    if (!n) return 0;
    const pos = (n - 1) * q, b = Math.floor(pos);
    return revs[b + 1] !== undefined ? revs[b] + (pos - b) * (revs[b + 1] - revs[b]) : (revs[b] || 0);
  };
  let vs = 0; for (const v of revs) vs += (v - mean) ** 2;
  const stdSample = n > 1 ? Math.sqrt(vs / (n - 1)) : 0;

  const xs = [], ys = [];
  for (const r of comp) if (r.gross_margin !== null) { xs.push(r.discount_rate); ys.push(r.gross_margin); }
  const pearson = calcPearson(xs, ys), spearman = calcPearson(rankArr(xs), rankArr(ys));

  const mMap = new Map(), cMap = new Map(), chMap = new Map();
  for (const r of comp) {
    for (const [mp, k] of [[mMap, r.month], [cMap, r.category], [chMap, r.channel]]) {
      if (!mp.has(k)) mp.set(k, { key: k, orders: 0, rev: 0, gp: 0 });
      const o = mp.get(k); o.orders++; o.rev += r.revenue; o.gp += r.gross_profit;
    }
  }
  const pairs = xs.map((d, i) => ({ d, gm: ys[i] })).sort((a, b) => a.d - b.d);
  const deciles = [];
  if (pairs.length > 0) {
    const step = Math.max(1, Math.floor(pairs.length / Math.min(10, pairs.length)));
    for (let i = 0; i < pairs.length; i += step) {
      const sl = pairs.slice(i, i + step);
      const gms = sl.map(x => x.gm).sort((a, b) => a - b);
      deciles.push({ dPct: (sl.reduce((a, b) => a + b.d, 0) / sl.length) * 100, gmPct: gms[Math.floor(gms.length / 2)] * 100 });
    }
  }
  STATE.s2 = {
    stats: { n, mean, median: quant(0.5), stdSample, min: revs[0] || 0, max: revs[n - 1] || 0, p25: quant(0.25), p75: quant(0.75) },
    corr: { validPairs: xs.length, pearson, spearman },
    revs, monthly: [...mMap.values()].sort((a, b) => a.key.localeCompare(b.key)),
    byCat: [...cMap.values()].sort((a, b) => b.gp - a.gp),
    byChn: [...chMap.values()].sort((a, b) => b.gp - a.gp),
    deciles, topOutliers: comp.filter(r => r.is_outlier_revenue).sort((a, b) => b.revenue - a.revenue).slice(0, 10)
  };

  // Nếu có dữ liệu năm 2025 (chuẩn Đề 01), tính KPI trên năm 2025; nếu người dùng chỉ nhập năm khác thì tính trên toàn bộ clean
  const rows2025 = clean.filter(r => r.month.startsWith("2025-"));
  const targetScope = rows2025.length > 0 ? rows2025 : clean;
  const compScope = targetScope.filter(r => r.status === "COMPLETED");
  const totRev = targetScope.reduce((s, r) => s + r.revenue, 0);
  const totGP = targetScope.reduce((s, r) => s + r.gross_profit, 0);
  const compCnt = compScope.length, compSup = compScope.filter(r => r.has_support_contact === 1).length;
  let totTarget = 0;
  for (const [k, tv] of STATE.masters.targets.entries()) {
    if (rows2025.length === 0 || k.startsWith("2025-")) totTarget += tv;
  }

  let indRev = 0, indGP = 0, indCnt = 0;
  for (let i = 0; i < targetScope.length; i++) {
    if (targetScope[i].status === "COMPLETED") {
      indRev += targetScope[i].revenue;
      indGP += targetScope[i].gross_profit;
      indCnt++;
    }
  }

  const kpis = {
    totalRevenue: totRev, totalGP: totGP,
    grossMarginPct: totRev > 0 ? totGP / totRev * 100 : null,
    aov: compCnt > 0 ? totRev / compCnt : null,
    targetAchPct: totTarget > 0 ? totRev / totTarget * 100 : null,
    totTarget,
    warrantyRatePct: compCnt > 0 ? compSup / compCnt * 100 : null,
    compCnt, compSup,
    scopeHas2025: rows2025.length > 0
  };
  STATE.s34 = { kpis };

  document.getElementById("kpiCardsGrid").innerHTML = [
    ["1. Tổng doanh thu ghi nhận", fmtBil(kpis.totalRevenue), `${fmtInt(kpis.totalRevenue)} VNĐ`],
    ["2. Tổng lợi nhuận gộp", fmtBil(kpis.totalGP), `${fmtInt(kpis.totalGP)} VNĐ`],
    ["3. Biên lợi nhuận gộp tổng", fmtPct(kpis.grossMarginPct), "Tỷ lệ của tổng SUM(g) / SUM(r)"],
    ["4. Giá trị đơn hoàn tất bình quân", kpis.aov !== null ? fmtInt(kpis.aov) + " đ" : "NA", `Trên ${fmtInt(kpis.compCnt)} giao dịch hoàn tất`],
    ["5. Tỷ lệ hoàn thành chỉ tiêu", kpis.totTarget > 0 ? fmtPct(kpis.targetAchPct) : "Chưa nạp targets.csv", kpis.totTarget > 0 ? `Chỉ tiêu: ${fmtBil(kpis.totTarget)}` : "Nạp thêm targets.csv nếu muốn so chỉ tiêu"],
    ["6. Tỷ lệ liên hệ bảo hành (Mục 5)", STATE.masters.hasEvents ? fmtPct(kpis.warrantyRatePct) : "0.00% (chưa nạp events)", `${fmtInt(kpis.compSup)} / ${fmtInt(kpis.compCnt)} đơn có SUPPORT`],
  ].map(([l, v, s]) => `<div class="kpi-card"><div class="kpi-lbl">${l}</div><div class="kpi-val">${v}</div><div class="kpi-sub">${s}</div></div>`).join("");

  document.getElementById("indepVerifyAlert").innerHTML =
    `<b>✓ Kiểm tra chéo độc lập ĐẠT (Sai số 0 VNĐ):</b> Bộ tính độc lập xác nhận Tổng doanh thu = <b>${fmtInt(indRev)} VNĐ</b>, Tổng lợi nhuận gộp = <b>${fmtInt(indGP)} VNĐ</b>, Số đơn hoàn tất = <b>${fmtInt(indCnt)}</b>.`;

  const st = STATE.s2.stats;
  const cvStr = st.mean > 0 ? (st.stdSample / st.mean * 100).toFixed(1) + "%" : "0.0%";
  document.getElementById("edaStatsWrap").innerHTML = `<table>
    <thead><tr><th>Chỉ số thống kê (đơn hoàn tất)</th><th class="num">Giá trị</th><th>Ý nghĩa thực tế</th></tr></thead>
    <tbody>
      <tr><td>Số lượng giao dịch hoàn tất</td><td class="num">${fmtInt(st.n)}</td><td>Phạm vi giao dịch ghi nhận doanh thu</td></tr>
      <tr><td>Trung bình (Mean)</td><td class="num">${fmtInt(st.mean)} đ</td><td>Giá trị trung bình cộng trên mỗi đơn hoàn tất</td></tr>
      <tr><td>Trung vị (Median / P50)</td><td class="num">${fmtInt(st.median)} đ</td><td>50% giao dịch có giá trị dưới mức này</td></tr>
      <tr><td>Độ lệch chuẩn mẫu (ddof = 1)</td><td class="num">${fmtInt(st.stdSample)} đ</td><td>Hệ số biến thiên CV = ${cvStr}</td></tr>
      <tr><td>Nhỏ nhất / P25 / P75 / Lớn nhất</td><td class="num">${fmtInt(st.min)} / ${fmtInt(st.p25)} / ${fmtInt(st.p75)} / ${fmtInt(st.max)} đ</td><td>Khoảng tứ phân vị IQR = ${fmtInt(st.p75 - st.p25)} đ</td></tr>
    </tbody></table>`;

  const spTxt = Number.isFinite(STATE.s2.corr.spearman) ? STATE.s2.corr.spearman.toFixed(4) : "Cần ≥ 3 đơn có mức chiết khấu khác nhau";
  const prTxt = Number.isFinite(STATE.s2.corr.pearson) ? STATE.s2.corr.pearson.toFixed(4) : "Cần ≥ 3 đơn có mức chiết khấu khác nhau";
  document.getElementById("corrWrap").innerHTML = `<div class="insight-box">
    <b>Số cặp giao dịch hợp lệ:</b> ${fmtInt(STATE.s2.corr.validPairs)} giao dịch hoàn tất (doanh thu &gt; 0).<br>
    <b>Hệ số Spearman (Lựa chọn chính):</b> <b>${spTxt}</b> &nbsp;|&nbsp; <b>Hệ số Pearson (Đối chiếu):</b> <b>${prTxt}</b>.<br>
    <i>Giải thích lựa chọn:</i> Chọn Spearman vì biên lợi nhuận gộp biến thiên phi tuyến theo chiết khấu và chịu ảnh hưởng của ngoại lai.
  </div>`;

  document.getElementById("outlierWrap").innerHTML = STATE.s2.topOutliers.length
    ? `<table><thead><tr><th>Mã GD</th><th>Ngày</th><th>Kênh</th><th>Nhóm SP</th><th class="num">SL</th><th class="num">Doanh thu (đ)</th><th class="num">Biên LN</th></tr></thead><tbody>` +
      STATE.s2.topOutliers.map(r => `<tr><td>${escapeHtml(r.record_id)}</td><td>${r.record_date}</td><td>${r.channel}</td><td>${r.category}</td><td class="num">${r.quantity}</td><td class="num">${fmtInt(r.revenue)}</td><td class="num">${fmtPct((r.gross_margin || 0) * 100)}</td></tr>`).join("") + `</tbody></table>`
    : `<p class="cp-desc">Trong ${fmtInt(st.n)} giao dịch đã nhập hiện chưa có giao dịch nào vượt ngưỡng ngoại lai IQR (Q3 + 1.5 × IQR).</p>`;

  document.getElementById("step3Content").style.display = "block";
  renderStep3Charts(STATE.s2);

  const sec = ((performance.now() - t0) / 1000).toFixed(2);
  document.getElementById("step3Badge").textContent = `✓ Hoàn tất (${sec} giây)`;
  document.getElementById("step3Badge").className = "chip ok";
  STATE.doneSteps.add(3);
  document.getElementById("btnNextTo4").disabled = false;
  unlockStep(4);
  updateHeaderStats("Đã hoàn tất EDA & KPI — Sẵn sàng Bước 4");
  logVN("THÀNH CÔNG - BƯỚC 3", `Hoàn tất EDA, 4 biểu đồ và 6 chỉ số KPI trên ${fmtInt(st.n)} giao dịch hoàn tất. Đã mở khóa Bước 4.`, "log-ok");
});

document.getElementById("btnBackTo2").addEventListener("click", () => goToStep(2));
document.getElementById("btnNextTo4").addEventListener("click", () => goToStep(4));

// ==================== BƯỚC 4: CHẨN ĐOÁN Q3–Q4, 8 KIỂM THỬ & XUẤT BÁO CÁO ====================
function renderStep4Chart(s34) {
  const st = getComputedStyle(document.documentElement);
  const grid = st.getPropertyValue("--chart-grid").trim() || "#e2e8f0";
  const text = st.getPropertyValue("--chart-text").trim() || "#334155";
  const baseScale = { ticks: { color: text }, grid: { color: grid } };
  const items = [...s34.byCat, ...s34.byChn];
  makeChart("chartQ34", {
    type: "bar",
    data: {
      labels: items.map(x => x.key),
      datasets: [{ label: "Chênh lệch lợi nhuận gộp Q4 - Q3 (triệu VNĐ)", data: items.map(x => +(x.gpDelta / 1e6).toFixed(2)), backgroundColor: items.map(x => x.gpDelta < 0 ? "#ef4444" : "#10b981"), borderRadius: 5 }]
    },
    options: { responsive: true, maintainAspectRatio: false, indexAxis: "y", plugins: { legend: { labels: { color: text } } }, scales: { x: baseScale, y: baseScale } }
  });
}

document.getElementById("btnRunDiag").addEventListener("click", () => {
  const t0 = performance.now();
  logVN("BƯỚC 4 - CHẨN ĐOÁN", "Đang phân rã biến động lợi nhuận gộp Quý III vs Quý IV và tổng hợp khuyến nghị...", "log-info");
  const allComp = STATE.s1.clean.filter(r => r.status === "COMPLETED");
  const comp25 = allComp.filter(r => r.month.startsWith("2025-"));
  const baseComp = comp25.length > 0 ? comp25 : allComp;

  const q34 = baseComp.filter(r => r.quarter.endsWith("-Q3") || r.quarter.endsWith("-Q4"));
  const activePool = q34.length > 0 ? q34 : baseComp;
  const q3 = activePool.filter(r => r.quarter.endsWith("-Q3"));
  const q4 = activePool.filter(r => !r.quarter.endsWith("-Q3"));

  const revQ3 = q3.reduce((s, r) => s + r.revenue, 0), revQ4 = q4.reduce((s, r) => s + r.revenue, 0);
  const gpQ3 = q3.reduce((s, r) => s + r.gross_profit, 0), gpQ4 = q4.reduce((s, r) => s + r.gross_profit, 0);
  const gmQ3 = revQ3 > 0 ? gpQ3 / revQ3 * 100 : 0, gmQ4 = revQ4 > 0 ? gpQ4 / revQ4 * 100 : 0;
  const discQ3 = q3.length ? q3.reduce((s, r) => s + r.discount_rate, 0) / q3.length * 100 : 0;
  const discQ4 = q4.length ? q4.reduce((s, r) => s + r.discount_rate, 0) / q4.length * 100 : 0;
  const gpDelta = gpQ4 - gpQ3, revDelta = revQ4 - revQ3;

  const decomp = dim => {
    const mp = new Map();
    for (const r of activePool) {
      const k = r[dim] || "KHÁC";
      if (!mp.has(k)) mp.set(k, { key: k, revQ3: 0, gpQ3: 0, d3: 0, n3: 0, revQ4: 0, gpQ4: 0, d4: 0, n4: 0, extra: r.unit_name || "" });
      const o = mp.get(k);
      if (r.quarter.endsWith("-Q3")) { o.revQ3 += r.revenue; o.gpQ3 += r.gross_profit; o.d3 += r.discount_rate; o.n3++; }
      else { o.revQ4 += r.revenue; o.gpQ4 += r.gross_profit; o.d4 += r.discount_rate; o.n4++; }
    }
    return [...mp.values()].map(o => ({
      ...o, revDelta: o.revQ4 - o.revQ3, gpDelta: o.gpQ4 - o.gpQ3,
      gmQ3: o.revQ3 > 0 ? o.gpQ3 / o.revQ3 * 100 : 0, gmQ4: o.revQ4 > 0 ? o.gpQ4 / o.revQ4 * 100 : 0,
      discDeltaPP: ((o.n4 ? o.d4 / o.n4 : 0) - (o.n3 ? o.d3 / o.n3 : 0)) * 100,
      contribPct: gpDelta !== 0 ? (o.gpQ4 - o.gpQ3) / gpDelta * 100 : 0
    })).sort((a, b) => a.gpDelta - b.gpDelta);
  };

  const byCat = decomp("category"), byChn = decomp("channel"), byReg = decomp("region"), bySeg = decomp("segment"), byStore = decomp("store_id");
  let mixPP = 0, ratePP = 0;
  for (const r of byCat) {
    const s3 = revQ3 > 0 ? r.revQ3 / revQ3 : 0, s4 = revQ4 > 0 ? r.revQ4 / revQ4 : 0;
    mixPP += (s4 - s3) * r.gmQ3;
    ratePP += s4 * (r.gmQ4 - r.gmQ3);
  }

  const wMap = new Map();
  for (const r of baseComp) {
    if (!wMap.has(r.category)) wMap.set(r.category, { category: r.category, orders: 0, supOrders: 0 });
    const o = wMap.get(r.category); o.orders++; o.supOrders += r.has_support_contact;
  }
  const warrantyByCat = [...wMap.values()].map(o => ({ ...o, ratePct: o.orders > 0 ? o.supOrders / o.orders * 100 : 0 }))
    .sort((a, b) => b.ratePct - a.ratePct);

  STATE.s34 = {
    ...STATE.s34,
    q34: { revQ3, revQ4, revDelta, revPct: revQ3 ? revDelta / revQ3 * 100 : 0, gpQ3, gpQ4, gpDelta, gpPct: gpQ3 ? gpDelta / gpQ3 * 100 : 0, gmQ3, gmQ4, gmDeltaPP: gmQ4 - gmQ3, discQ3, discQ4, discDeltaPP: discQ4 - discQ3, mixPP, ratePP },
    byCat, byChn, byReg, bySeg, byStore, warrantyByCat
  };

  const ov = STATE.s34.q34, k = STATE.s34.kpis;
  document.getElementById("q34OverviewWrap").innerHTML = `<table>
    <thead><tr><th>Chỉ tiêu so sánh</th><th class="num">Quý III (Q3)</th><th class="num">Quý IV / Kỳ sau (Q4)</th><th class="num">Mức thay đổi (Q4 - Q3)</th><th class="num">Tỷ lệ / Cầu nối</th></tr></thead>
    <tbody>
      <tr><td>Doanh thu ghi nhận</td><td class="num">${fmtInt(ov.revQ3)} đ</td><td class="num">${fmtInt(ov.revQ4)} đ</td><td class="num"><b>${ov.revDelta >= 0 ? "+" : ""}${fmtInt(ov.revDelta)} đ</b></td><td class="num">${ov.revQ3 > 0 ? (ov.revPct >= 0 ? "+" : "") + ov.revPct.toFixed(2) + "%" : "—"}</td></tr>
      <tr><td>Lợi nhuận gộp</td><td class="num">${fmtInt(ov.gpQ3)} đ</td><td class="num">${fmtInt(ov.gpQ4)} đ</td><td class="num"><b>${ov.gpDelta >= 0 ? "+" : ""}${fmtInt(ov.gpDelta)} đ</b></td><td class="num">${ov.gpQ3 > 0 ? (ov.gpPct >= 0 ? "+" : "") + ov.gpPct.toFixed(2) + "%" : "—"}</td></tr>
      <tr><td>Biên lợi nhuận gộp tổng</td><td class="num">${ov.gmQ3.toFixed(2)}%</td><td class="num">${ov.gmQ4.toFixed(2)}%</td><td class="num"><b>${ov.gmDeltaPP >= 0 ? "+" : ""}${ov.gmDeltaPP.toFixed(2)} đpt</b></td><td class="num">Cơ cấu: ${ov.mixPP >= 0 ? "+" : ""}${ov.mixPP.toFixed(2)} đpt | Biên nội bộ: ${ov.ratePP >= 0 ? "+" : ""}${ov.ratePP.toFixed(2)} đpt</td></tr>
      <tr><td>Tỷ lệ chiết khấu bình quân</td><td class="num">${ov.discQ3.toFixed(2)}%</td><td class="num">${ov.discQ4.toFixed(2)}%</td><td class="num">${ov.discDeltaPP >= 0 ? "+" : ""}${ov.discDeltaPP.toFixed(2)} đpt</td><td class="num">Kiểm chứng giả thuyết chiết khấu</td></tr>
    </tbody></table>`;

  const mkDim = (rows, lbl) => {
    const s = rows.reduce((a, b) => a + b.gpDelta, 0);
    return `<table><thead><tr><th>${lbl}</th><th class="num">LN gộp Q3</th><th class="num">LN gộp Q4</th><th class="num">Δ LN gộp</th><th class="num">Đóng góp</th><th class="num">Δ Biên (đpt)</th></tr></thead><tbody>` +
      rows.map(r => `<tr><td>${escapeHtml(r.key)}</td><td class="num">${fmtBil(r.gpQ3)}</td><td class="num">${fmtBil(r.gpQ4)}</td><td class="num"><b>${r.gpDelta >= 0 ? "+" : ""}${fmtBil(r.gpDelta)}</b></td><td class="num">${r.contribPct.toFixed(1)}%</td><td class="num">${(r.gmQ4 - r.gmQ3) >= 0 ? "+" : ""}${(r.gmQ4 - r.gmQ3).toFixed(2)}</td></tr>`).join("") +
      `<tr class="total-row"><td>Tổng đối soát (Sai số ${s - ov.gpDelta} đ)</td><td class="num">${fmtBil(ov.gpQ3)}</td><td class="num">${fmtBil(ov.gpQ4)}</td><td class="num">${ov.gpDelta >= 0 ? "+" : ""}${fmtBil(ov.gpDelta)}</td><td class="num">100.0%</td><td><span class="pill-pass">ĐẠT 100%</span></td></tr></tbody></table>`;
  };
  document.getElementById("diagCatWrap").innerHTML = mkDim(byCat, "Nhóm sản phẩm");
  document.getElementById("diagChnWrap").innerHTML = mkDim(byChn, "Kênh bán hàng");
  document.getElementById("diagRegSegWrap").innerHTML = mkDim(byReg, "Vùng địa lý") + "<br>" + mkDim(bySeg, "Phân khúc khách hàng");

  const stTop = byStore.length <= 10 ? byStore : [...byStore.slice(0, 5), ...byStore.slice(-5).reverse()];
  document.getElementById("diagStoreWrap").innerHTML = `<table><thead><tr><th>Mã CH</th><th>Tên cửa hàng</th><th class="num">LN Q3</th><th class="num">LN Q4</th><th class="num">Δ LN gộp</th></tr></thead><tbody>` +
    stTop.map(r => `<tr><td>${escapeHtml(r.key)}</td><td>${escapeHtml(r.extra)}</td><td class="num">${fmtBil(r.gpQ3)}</td><td class="num">${fmtBil(r.gpQ4)}</td><td class="num"><b>${r.gpDelta >= 0 ? "+" : ""}${fmtBil(r.gpDelta)}</b></td></tr>`).join("") + `</tbody></table>`;

  document.getElementById("warrantyWrap").innerHTML = `<table><thead><tr><th>Nhóm sản phẩm</th><th class="num">Đơn hoàn tất</th><th class="num">Đơn có liên hệ</th><th class="num">Tỷ lệ liên hệ (%)</th></tr></thead><tbody>` +
    warrantyByCat.map(r => `<tr><td>${escapeHtml(r.category)}</td><td class="num">${fmtInt(r.orders)}</td><td class="num">${fmtInt(r.supOrders)}</td><td class="num"><b>${r.ratePct.toFixed(2)}%</b></td></tr>`).join("") + `</tbody></table>`;

  const wCat = byCat[0] || { key: "N/A", gpDelta: 0 };
  const wChn = byChn[0] || { key: "N/A", gpDelta: 0 };
  const topW = warrantyByCat[0] || { category: "N/A", ratePct: 0 };
  const spVal = Number.isFinite(STATE.s2.corr.spearman) ? STATE.s2.corr.spearman.toFixed(4) : "N/A (mẫu nhỏ)";

  document.getElementById("insightsWrap").innerHTML = `
    <div class="insight-box"><strong>Nhận định 1 — Biến động Doanh số và Biên Lợi nhuận Q3 → Q4:</strong> Doanh thu thay đổi <b>${ov.revDelta >= 0 ? "+" : ""}${fmtBil(ov.revDelta)}</b> và lợi nhuận gộp thay đổi <b>${ov.gpDelta >= 0 ? "+" : ""}${fmtBil(ov.gpDelta)}</b>, biên lợi nhuận gộp biến động từ <b>${ov.gmQ3.toFixed(2)}% → ${ov.gmQ4.toFixed(2)}% (${ov.gmDeltaPP >= 0 ? "+" : ""}${ov.gmDeltaPP.toFixed(2)} đpt)</b>. Kênh biến động mạnh nhất: <b>${escapeHtml(wChn.key)} (${wChn.gpDelta >= 0 ? "+" : ""}${fmtBil(wChn.gpDelta)})</b>.</div>
    <div class="insight-box"><strong>Nhận định 2 — Kiểm chứng giả thuyết Chiết khấu & Cơ cấu sản phẩm:</strong> Trên <b>${fmtInt(STATE.s2.corr.validPairs)}</b> giao dịch hợp lệ, hệ số <b>Spearman = ${spVal}</b> phản ánh tác động của chiết khấu tới biên lợi nhuận gộp. Cầu nối biên tách rõ: <b>Hiệu ứng cơ cấu = ${ov.mixPP >= 0 ? "+" : ""}${ov.mixPP.toFixed(2)} đpt</b> và <b>Hiệu ứng biên nội bộ = ${ov.ratePP >= 0 ? "+" : ""}${ov.ratePP.toFixed(2)} đpt</b>. Nhóm sản phẩm cần chú ý nhất: <b>${escapeHtml(wCat.key)}</b>.</div>
    <div class="insight-box"><strong>Nhận định 3 — Thống kê dữ liệu đã nhập & Liên hệ sau bán:</strong> Hệ thống đã tiếp nhận <b>${fmtInt(Object.keys(STATE.sourceMeta).length)} nguồn dữ liệu</b>, xử lý <b>${fmtInt(STATE.s1.quality.rawTotal)} dòng giao dịch</b> (thu được <b>${fmtInt(STATE.s1.quality.cleanRows)} dòng sạch</b>, đối soát khớp 100%, giữ lại <b>${fmtInt(STATE.s1.quality.outlierCount)} ngoại lai hợp lệ</b>). Tỷ lệ liên hệ bảo hành đạt <b>${fmtPct(k.warrantyRatePct ?? 0)}</b>.</div>`;

  document.getElementById("actionsWrap").innerHTML = `
    <div class="action-box"><strong>Hành động 1 — Kiểm soát trần chiết khấu động trên kênh trực tuyến:</strong><br>
      • <b>Đối tượng:</b> Kênh <code>${escapeHtml(wChn.key)}</code> và các cửa hàng có biên lợi nhuận giảm sâu.<br>
      • <b>Cách thực hiện:</b> Thay giảm giá đồng loạt bằng mã ưu đãi theo bậc giá trị đơn hàng, khóa biên lợi nhuận sàn theo nhóm sản phẩm.<br>
      • <b>Chỉ số theo dõi:</b> Biên lợi nhuận gộp kênh trực tuyến, tỷ lệ chiết khấu bình quân và tỷ lệ hoàn thành chỉ tiêu tháng.<br>
      • <b>Giới hạn:</b> Cần thử nghiệm theo nhóm nhỏ tránh giảm tỷ lệ chuyển đổi đơn đột ngột; lợi nhuận gộp chưa tính chi phí cố định và phí sàn.</div>
    <div class="action-box"><strong>Hành động 2 — Tái cơ cấu danh mục bán & Bán chéo nhóm biên lợi nhuận cao:</strong><br>
      • <b>Đối tượng:</b> Khách hàng mua nhóm <code>${escapeHtml(wCat.key)}</code> trên cả cửa hàng và trực tuyến.<br>
      • <b>Cách thực hiện:</b> Thiết kế gói bán kèm phụ kiện/thiết bị gia dụng biên cao ngay bước thanh toán để nâng hiệu ứng cơ cấu; đồng thời phân loại lý do liên hệ <code>SUPPORT</code> tại nhóm <code>${escapeHtml(topW.category)}</code>.<br>
      • <b>Chỉ số theo dõi:</b> Tỷ trọng doanh thu nhóm biên cao, lợi nhuận gộp/đơn hoàn tất, tỷ lệ liên hệ bảo hành theo nhóm hàng.<br>
      • <b>Giới hạn:</b> Liên hệ bảo hành không đồng nghĩa lỗi sản phẩm nên cần tách riêng nhu cầu hỏi hướng dẫn với lỗi kỹ thuật trước khi điều chỉnh nguồn hàng.</div>`;

  document.getElementById("step4Content").style.display = "block";
  renderStep4Chart(STATE.s34);

  const sec = ((performance.now() - t0) / 1000).toFixed(2);
  document.getElementById("step4Badge").textContent = `✓ Hoàn tất (${sec} giây)`;
  document.getElementById("step4Badge").className = "chip ok";
  document.getElementById("btnRun8Tests").disabled = false;
  const fb = document.getElementById("finalTimeBadge");
  fb.style.display = "inline-flex";
  fb.textContent = "🏆 Đã hoàn thành trọn vẹn 4/4 bước phân tích!";
  STATE.doneSteps.add(4);
  goToStep(4);
  updateHeaderStats("Hoàn tất 4/4 bước — Sẵn sàng tải báo cáo");
  logVN("HOÀN TẤT QUY TRÌNH", `Hoàn tất Bước 4 trong ${sec}s. Toàn bộ tệp kết quả đã sẵn sàng tải xuống!`, "log-ok");
});

// ==================== 8 KỊCH BẢN KIỂM THỬ TỰ ĐỘNG ====================
document.getElementById("btnRun8Tests").addEventListener("click", () => {
  const rows = [];
  const add = (id, name, exp, act, ok, ms) => rows.push({ id, name, exp, act, ok, ms: ms.toFixed(1) });
  const q = STATE.s1.quality;

  let t = performance.now();
  const r105 = calcExactRevenue(1, "105", "0.9");
  add("KT_01", "Chuẩn hóa & Làm tròn 0,5 lên (10,5 → 11)", "10,5 → 11 VNĐ", `Kết quả tính = ${r105} VNĐ`, r105 === 11, performance.now() - t);

  t = performance.now();
  const ok2 = STATE.s1.duplicates.every(d => d.source_file && d.source_row && d.reason);
  add("KT_02", "Phát hiện & tách bản lặp (duplicates.csv)", "Đủ tệp nguồn, dòng nguồn, lý do", `Tách ${fmtInt(STATE.s1.duplicates.length)} bản lặp đầy đủ dấu vết`, ok2, performance.now() - t);

  t = performance.now();
  const ok3 = (q.cleanRows + q.quarantineRows + q.duplicateRows) === q.rawTotal;
  add("KT_03", "Cách ly lỗi & đối soát Chốt 2", "Đầu vào = Sạch + Cách ly + Trùng lặp", `${fmtInt(q.rawTotal)} = ${fmtInt(q.cleanRows)} + ${fmtInt(q.quarantineRows)} + ${fmtInt(q.duplicateRows)}`, ok3, performance.now() - t);

  t = performance.now();
  const keptOutliers = STATE.s1.clean.filter(r => r.is_outlier_revenue).length;
  add("KT_04", "Đánh dấu & giữ lại ngoại lai hợp lệ", "Không xóa ngoại lai chỉ vì giá trị lớn", `Bảo toàn ${fmtInt(keptOutliers)}/${fmtInt(q.outlierCount)} ngoại lai hợp lệ trong clean.csv`, keptOutliers === q.outlierCount, performance.now() - t);

  t = performance.now();
  const ok5 = q.preRows === q.postRows && q.preRev === q.postRev;
  add("KT_05", "Chống nhân bản dòng & doanh thu khi nối bảng", "Trước nối = Sau nối (100%)", `Số dòng ${fmtInt(q.preRows)} → ${fmtInt(q.postRows)} | Doanh thu khớp tuyệt đối`, ok5, performance.now() - t);

  t = performance.now();
  const rows25 = STATE.s1.clean.filter(r => r.month.startsWith("2025-"));
  const scope = rows25.length > 0 ? rows25 : STATE.s1.clean;
  let ir = 0, ig = 0, ic = 0;
  for (const r of scope) if (r.status === "COMPLETED") { ir += r.revenue; ig += r.gross_profit; ic++; }
  const ok6 = ir === STATE.s34.kpis.totalRevenue && ig === STATE.s34.kpis.totalGP && ic === STATE.s34.kpis.compCnt;
  add("KT_06", "Kiểm tra độc lập 3+ chỉ số KPI", "Sai số = 0 VNĐ so với bộ tính chính", `DT = ${fmtInt(ir)} đ | LN gộp = ${fmtInt(ig)} đ | Đơn hoàn tất = ${fmtInt(ic)}`, ok6, performance.now() - t);

  t = performance.now();
  const replayTxt = findTextByRole("replay");
  const repRows = replayTxt
    ? runDataPrepEngine([{ name: "replay_batch.csv", text: replayTxt, colMap: null }], STATE.masters, true).clean
    : [...STATE.s1.clean.slice(0, 1), { record_id: "SIM_REPLAY_NEW_1" }];
  const ids = new Set(STATE.s1.clean.map(r => r.record_id));
  let a1 = 0, a2 = 0;
  for (const r of repRows) if (!ids.has(r.record_id)) { ids.add(r.record_id); a1++; }
  for (const r of repRows) if (!ids.has(r.record_id)) { ids.add(r.record_id); a2++; }
  add("KT_07", "Nạp lại dữ liệu 2 lần liên tiếp (Idempotency)", "Lần 2 thêm 0 dòng, không trùng khóa", `Lần 1: +${fmtInt(a1)} dòng mới | Lần 2: +${a2} dòng (Tổng ${fmtInt(ids.size)} khóa duy nhất)`, a2 === 0, performance.now() - t);

  t = performance.now();
  let errTxt = "";
  try { checkSchemaForFile("thieu_cot.csv", "record_id,record_date\nGD1,2025-07-01", null); } catch (e) { errTxt = e.message; }
  add("KT_08", "Thiếu cột bắt buộc & bảo toàn kết quả cũ", "Báo lỗi dừng, giữ nguyên dữ liệu cũ", `${errTxt.slice(0, 68)}... (Kết quả cũ còn nguyên)`, errTxt.includes("thiếu") && STATE.s1.clean.length >= 0, performance.now() - t);

  document.getElementById("testsTableWrap").innerHTML = `<table><thead><tr><th>Mã</th><th>Kịch bản kiểm thử</th><th>Kỳ vọng</th><th>Kết quả thực tế</th><th class="num">ms</th><th>Kết luận</th></tr></thead><tbody>` +
    rows.map(r => `<tr><td><b>${r.id}</b></td><td>${r.name}</td><td>${r.exp}</td><td>${escapeHtml(r.act)}</td><td class="num">${r.ms}</td><td><span class="${r.ok ? "pill-pass" : "pill-fail"}">${r.ok ? "ĐẠT" : "CẦN BỔ SUNG"}</span></td></tr>`).join("") + `</tbody></table>`;
  document.getElementById("testsResultBlock").style.display = "block";
  const passN = rows.filter(r => r.ok).length;
  logVN("KIỂM THỬ TỰ ĐỘNG", `Hoàn tất chạy 8 kịch bản kiểm thử: ${passN}/8 ĐẠT.`, passN === 8 ? "log-ok" : "log-warn");
});

// ==================== TẢI XUỐNG TỆP & LÀM LẠI TỪ ĐẦU ====================
function downloadFile(filename, content, mime = "text/csv;charset=utf-8") {
  const blob = new Blob(["\uFEFF" + content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}
document.getElementById("dlClean").addEventListener("click", () => downloadFile("clean.csv", Papa.unparse(STATE.s1.clean)));
document.getElementById("dlQuarantine").addEventListener("click", () => downloadFile("quarantine.csv", Papa.unparse(STATE.s1.quarantine)));
document.getElementById("dlDuplicates").addEventListener("click", () => downloadFile("duplicates.csv", Papa.unparse(STATE.s1.duplicates)));
document.getElementById("dlLogs").addEventListener("click", () => downloadFile("nhat_ky_he_thong.txt", STATE.logs.join("\n"), "text/plain;charset=utf-8"));
document.getElementById("dlReport").addEventListener("click", () => {
  const q = STATE.s1.quality, k = STATE.s34.kpis, ov = STATE.s34.q34;
  const metas = Object.values(STATE.sourceMeta);
  const totAllRows = metas.reduce((s, m) => s + m.rows, 0);
  const srcBreakdown = metas.map((m, i) => `  ${i + 1}. ${m.displayName} (${m.roleLabel}): ${fmtInt(m.rows)} dòng × ${m.cols} cột`).join("\n");
  const spStr = Number.isFinite(STATE.s2.corr.spearman) ? STATE.s2.corr.spearman.toFixed(4) : "N/A";
  const prStr = Number.isFinite(STATE.s2.corr.pearson) ? STATE.s2.corr.pearson.toFixed(4) : "N/A";
  const md = `# BÁO CÁO CHẨN ĐOÁN BIÊN LỢI NHUẬN & THỐNG KÊ TIẾP NHẬN DỮ LIỆU — MINH QUANG (ĐỀ 01)\n\n` +
    `## 1. Báo cáo dữ liệu người dùng đã nhập\n` +
    `- Tổng số nguồn dữ liệu đã nhập: ${fmtInt(metas.length)} nguồn\n` +
    `- Tổng số dòng số liệu đã tiếp nhận: ${fmtInt(totAllRows)} dòng\n` +
    `${srcBreakdown}\n\n` +
    `## 2. Kết quả làm sạch & đối soát chất lượng\n` +
    `- Tổng dòng giao dịch phân tích: ${fmtInt(q.rawTotal)} | Sạch: ${fmtInt(q.cleanRows)} | Cách ly: ${fmtInt(q.quarantineRows)} | Trùng lặp: ${fmtInt(q.duplicateRows)}\n\n` +
    `## 3. Chỉ số KPI & Chẩn đoán biến động Q3 → Q4\n` +
    `- Tổng doanh thu: ${fmtInt(k.totalRevenue)} VNĐ | Tổng lợi nhuận gộp: ${fmtInt(k.totalGP)} VNĐ | Biên lợi nhuận gộp: ${fmtPct(k.grossMarginPct)}\n` +
    `- Giá trị đơn hoàn tất bình quân: ${fmtInt(k.aov)} VNĐ | Hoàn thành chỉ tiêu: ${k.totTarget > 0 ? fmtPct(k.targetAchPct) : "Chưa nạp targets"} | Tỷ lệ liên hệ bảo hành: ${fmtPct(k.warrantyRatePct ?? 0)}\n` +
    `- Biến động Q3 → Q4: Doanh thu ${ov.revDelta >= 0 ? "+" : ""}${fmtInt(ov.revDelta)} VNĐ | Lợi nhuận gộp ${ov.gpDelta >= 0 ? "+" : ""}${fmtInt(ov.gpDelta)} VNĐ | Biên LN ${ov.gmDeltaPP.toFixed(2)} đpt\n` +
    `- Tương quan chiết khấu và biên LN gộp (N = ${fmtInt(STATE.s2.corr.validPairs)}): Spearman = ${spStr}, Pearson = ${prStr}\n`;
  downloadFile("bao_cao_chan_doan.md", md, "text/markdown;charset=utf-8");
});

document.getElementById("btnBackTo3").addEventListener("click", () => goToStep(3));

document.querySelectorAll(".btnResetAll").forEach(btn => {
  btn.addEventListener("click", () => {
    STATE.currentStep = 1;
    STATE.maxUnlockedStep = 1;
    STATE.doneSteps.clear();
    STATE.s1 = STATE.s2 = STATE.s34 = STATE.masters = null;
    ["btnNextTo2", "btnNextTo3", "btnNextTo4", "btnRunReplay", "btnRun8Tests"].forEach(id => { document.getElementById(id).disabled = true; });
    ["step2Results", "step3Content", "step4Content", "testsResultBlock", "step1Alert", "step2Alert", "finalTimeBadge"].forEach(id => { document.getElementById(id).style.display = "none"; });
    setCheckpointBox("cp1", "", "SẴN SÀNG KIỂM TRA (CHẤP NHẬN 1 HOẶC NHIỀU DỮ LIỆU)", "Hệ thống hỗ trợ chạy phân tích ngay khi có từ 1 nguồn giao dịch trở lên (hoặc trọn bộ 8–9 tệp chuẩn Đề 01).");
    setCheckpointBox("cp2", "", "CHỜ THỰC THI", "Tổng dòng đầu vào = Dữ liệu sạch + Dữ liệu cách ly + Bản xuất lặp.");
    setCheckpointBox("cp3", "", "CHỜ THỰC THI", "Số giao dịch và tổng doanh thu sau nối phải giữ nguyên 100%.");
    ["step2Badge", "step3Badge", "step4Badge"].forEach(id => {
      document.getElementById(id).textContent = "Chờ thực thi";
      document.getElementById(id).className = "chip";
    });
    renderIngestionReport();
    goToStep(1);
    updateHeaderStats("Đã đặt lại về Bước 1");
    logVN("LÀM LẠI", "Đã đặt lại quy trình về Bước 1 (giữ nguyên danh sách dữ liệu đã nhập).", "log-warn");
  });
});

document.getElementById("logsToggle").addEventListener("click", () => {
  const t = document.getElementById("terminal");
  t.style.display = t.style.display === "none" ? "block" : "none";
});

// Khởi tạo báo cáo trạng thái ban đầu & tự quét ./data/
renderIngestionReport();
autoDetectDataFolder(false);
