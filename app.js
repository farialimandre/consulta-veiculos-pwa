const MONTHLY_QUOTA = 89;
const PIX_PRICE_LABEL = "R$ 9,90";
const FIPE_BASE = "https://parallelum.com.br/fipe/api/v1";

const els = {
  quotaCounter: document.getElementById("quotaCounter"),
  tabPlaca: document.getElementById("tabPlaca"),
  tabManual: document.getElementById("tabManual"),
  panelPlaca: document.getElementById("panelPlaca"),
  panelManual: document.getElementById("panelManual"),
  plateInput: document.getElementById("plateInput"),
  btnSearchPlate: document.getElementById("btnSearchPlate"),
  plateError: document.getElementById("plateError"),
  categorySelect: document.getElementById("categorySelect"),
  brandSelect: document.getElementById("brandSelect"),
  modelSelect: document.getElementById("modelSelect"),
  yearSelect: document.getElementById("yearSelect"),
  manualError: document.getElementById("manualError"),
  btnManualResult: document.getElementById("btnManualResult"),
  resultCard: document.getElementById("resultCard"),
  badgePlate: document.getElementById("badgePlate"),
  refMonth: document.getElementById("refMonth"),
  vehicleModel: document.getElementById("vehicleModel"),
  vehicleYear: document.getElementById("vehicleYear"),
  vehicleValue: document.getElementById("vehicleValue"),
  btnCopySummary: document.getElementById("btnCopySummary"),
  copyFeedback: document.getElementById("copyFeedback"),
  btnOpenDebts: document.getElementById("btnOpenDebts"),
  historyList: document.getElementById("historyList"),
  btnClearHistory: document.getElementById("btnClearHistory"),
  debtModal: document.getElementById("debtModal"),
  btnCloseModal: document.getElementById("btnCloseModal"),
  modalVehicleLabel: document.getElementById("modalVehicleLabel"),
  pixPriceLabel: document.getElementById("pixPriceLabel"),
  btnGeneratePix: document.getElementById("btnGeneratePix"),
  pixStatusArea: document.getElementById("pixStatusArea"),
};

let currentVehicle = null;
let isFetchingReference = false;

function getMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function getQuotaUsed() {
  return Number(localStorage.getItem(`quota_${getMonthKey()}`) || "0");
}

function renderQuota() {
  els.quotaCounter.textContent = `${getQuotaUsed()} / ${MONTHLY_QUOTA}`;
}

function normalizePlate(raw) {
  return raw.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
}

function isValidPlate(plate) {
  return /^[A-Z]{3}[0-9]{4}$/.test(plate) || /^[A-Z]{3}[0-9][A-Z][0-9]{2}$/.test(plate);
}

function getHistory() {
  try {
    return JSON.parse(localStorage.getItem("vehicle_history") || "[]");
  } catch {
    return [];
  }
}

function saveToHistory(item) {
  const list = getHistory().filter((h) => h.key !== item.key);
  list.unshift(item);
  localStorage.setItem("vehicle_history", JSON.stringify(list.slice(0, 10)));
  renderHistory();
}

function renderHistory() {
  const list = getHistory();
  if (!list.length) {
    els.historyList.innerHTML = `<li class="muted">Nenhuma consulta feita ainda.</li>`;
    return;
  }
  els.historyList.innerHTML = list
    .map(
      (item, idx) => `
    <li class="history-item" data-index="${idx}">
      <div><strong>${item.badge}</strong> • ${item.model} (${item.year})</div>
      <strong>${item.value}</strong>
    </li>
  `
    )
    .join("");
  els.historyList.querySelectorAll(".history-item").forEach((el) => {
    el.addEventListener("click", () => {
      const chosen = list[Number(el.dataset.index)];
      if (chosen) showVehicleCard(chosen);
    });
  });
}

function showVehicleCard(data) {
  currentVehicle = data;
  els.badgePlate.textContent = data.badge;
  els.refMonth.textContent = `Ref: ${data.refMonth}`;
  els.vehicleModel.textContent = data.model;
  els.vehicleYear.textContent = `Ano: ${data.year} • Categoria: ${data.category}`;
  els.vehicleValue.textContent = data.value;
  els.copyFeedback.classList.add("hidden");
  els.resultCard.classList.remove("hidden");
}

function setManualError(msg) {
  if (!msg) {
    els.manualError.classList.add("hidden");
    els.manualError.textContent = "";
    return;
  }
  els.manualError.textContent = msg;
  els.manualError.classList.remove("hidden");
}

async function loadBrands() {
  setManualError("");
  const cat = els.categorySelect.value;
  els.brandSelect.disabled = true;
  els.brandSelect.innerHTML = `<option value="">Carregando marcas...</option>`;
  els.modelSelect.disabled = true;
  els.modelSelect.innerHTML = `<option value="">Escolha a marca primeiro</option>`;
  els.yearSelect.disabled = true;
  els.yearSelect.innerHTML = `<option value="">Escolha o modelo primeiro</option>`;
  els.btnManualResult.disabled = true;

  try {
    const res = await fetch(`${FIPE_BASE}/${cat}/marcas`);
    if (!res.ok) throw new Error();
    const brands = await res.json();
    els.brandSelect.innerHTML =
      `<option value="">Selecione a marca</option>` +
      brands.map((b) => `<option value="${b.codigo}">${b.nome}</option>`).join("");
    els.brandSelect.disabled = false;
  } catch {
    els.brandSelect.innerHTML = `<option value="">Falha ao carregar marcas</option>`;
    setManualError("Não foi possível carregar as marcas agora. Tente novamente.");
  }
}

async function loadModels() {
  setManualError("");
  const cat = els.categorySelect.value;
  const brandCode = els.brandSelect.value;
  els.modelSelect.disabled = true;
  els.modelSelect.innerHTML = `<option value="">Carregando modelos...</option>`;
  els.yearSelect.disabled = true;
  els.yearSelect.innerHTML = `<option value="">Escolha o modelo primeiro</option>`;
  els.btnManualResult.disabled = true;
  if (!brandCode) return;

  try {
    const res = await fetch(`${FIPE_BASE}/${cat}/marcas/${brandCode}/modelos`);
    if (!res.ok) throw new Error();
    const data = await res.json();
    const models = data.modelos || [];
    els.modelSelect.innerHTML =
      `<option value="">Selecione o modelo</option>` +
      models.map((m) => `<option value="${m.codigo}">${m.nome}</option>`).join("");
    els.modelSelect.disabled = false;
  } catch {
    els.modelSelect.innerHTML = `<option value="">Falha ao carregar modelos</option>`;
    setManualError("Não foi possível carregar os modelos.");
  }
}

async function loadYears() {
  setManualError("");
  const cat = els.categorySelect.value;
  const brandCode = els.brandSelect.value;
  const modelCode = els.modelSelect.value;
  els.yearSelect.disabled = true;
  els.yearSelect.innerHTML = `<option value="">Carregando anos...</option>`;
  els.btnManualResult.disabled = true;
  if (!modelCode) return;

  try {
    const res = await fetch(`${FIPE_BASE}/${cat}/marcas/${brandCode}/modelos/${modelCode}/anos`);
    if (!res.ok) throw new Error();
    const years = await res.json();
    els.yearSelect.innerHTML =
      `<option value="">Selecione o ano</option>` +
      years.map((y) => `<option value="${y.codigo}">${y.nome}</option>`).join("");
    els.yearSelect.disabled = false;
  } catch {
    els.yearSelect.innerHTML = `<option value="">Falha ao carregar anos</option>`;
    setManualError("Não foi possível carregar os anos.");
  }
}

els.categorySelect.addEventListener("change", loadBrands);
els.brandSelect.addEventListener("change", loadModels);
els.modelSelect.addEventListener("change", loadYears);
els.yearSelect.addEventListener("change", () => {
  els.btnManualResult.disabled = !els.yearSelect.value;
});

els.btnManualResult.addEventListener("click", async () => {
  if (isFetchingReference) return;
  setManualError("");
  const cat = els.categorySelect.value;
  const brandCode = els.brandSelect.value;
  const modelCode = els.modelSelect.value;
  const yearCode = els.yearSelect.value;
  if (!brandCode || !modelCode || !yearCode) return;

  isFetchingReference = true;
  els.btnManualResult.disabled = true;
  els.btnManualResult.textContent = "Buscando valor...";

  try {
    const res = await fetch(
      `${FIPE_BASE}/${cat}/marcas/${brandCode}/modelos/${modelCode}/anos/${yearCode}`
    );
    if (!res.ok) throw new Error();
    const v = await res.json();
    const catLabel =
      cat === "carros" ? "Carros" : cat === "motos" ? "Motos" : "Caminhões";
    const yearLabel =
      v.AnoModelo && String(v.AnoModelo) !== "32000"
        ? `${v.AnoModelo} (${v.Combustivel || ""})`.trim()
        : v.Combustivel || "Zero KM";

    const data = {
      key: `ref_${cat}_${brandCode}_${modelCode}_${yearCode}`,
      badge: `REF • ${catLabel.toUpperCase()}`,
      category: catLabel,
      model: `${v.Marca} ${v.Modelo}`,
      year: yearLabel,
      value: v.Valor,
      refMonth: v.MesReferencia || "Atual",
    };
    saveToHistory(data);
    showVehicleCard(data);
  } catch {
    setManualError("Erro ao buscar o valor de referência. Tente novamente.");
  } finally {
    isFetchingReference = false;
    els.btnManualResult.disabled = !els.yearSelect.value;
    els.btnManualResult.textContent = "Consultar valor de referência";
  }
});

els.tabPlaca.addEventListener("click", () => {
  els.tabPlaca.classList.add("active");
  els.tabManual.classList.remove("active");
  els.panelPlaca.classList.remove("hidden");
  els.panelManual.classList.add("hidden");
});

els.tabManual.addEventListener("click", () => {
  els.tabManual.classList.add("active");
  els.tabPlaca.classList.remove("active");
  els.panelManual.classList.remove("hidden");
  els.panelPlaca.classList.add("hidden");
  if (els.brandSelect.options.length <= 1) loadBrands();
});

els.btnSearchPlate.addEventListener("click", () => {
  els.plateError.classList.add("hidden");
  const plate = normalizePlate(els.plateInput.value);
  els.plateInput.value = plate;

  if (!isValidPlate(plate)) {
    els.plateError.textContent = "Informe uma placa válida (ABC1234 ou ABC1D23).";
    els.plateError.classList.remove("hidden");
    return;
  }

  els.plateError.textContent = "Consulta por placa sem API externa ativa. Use a aba Tabela de Referência (gratuita).";
  els.plateError.classList.remove("hidden");
});

els.btnCopySummary.addEventListener("click", async () => {
  if (!currentVehicle) return;
  const text = `Veículo: ${currentVehicle.model}\nAno: ${currentVehicle.year}\nIdentificação: ${currentVehicle.badge}\nValor de referência: ${currentVehicle.value} (${currentVehicle.refMonth})`;
  try {
    await navigator.clipboard.writeText(text);
    els.copyFeedback.classList.remove("hidden");
  } catch {
    alert("Erro ao copiar.");
  }
});

els.btnClearHistory.addEventListener("click", () => {
  localStorage.removeItem("vehicle_history");
  renderHistory();
});

els.btnOpenDebts.addEventListener("click", () => {
  if (!currentVehicle) return;
  els.modalVehicleLabel.textContent = `${currentVehicle.model} (${currentVehicle.badge})`;
  els.pixPriceLabel.textContent = PIX_PRICE_LABEL;
  els.pixStatusArea.classList.add("hidden");
  els.debtModal.classList.remove("hidden");
});

els.btnCloseModal.addEventListener("click", () => els.debtModal.classList.add("hidden"));

els.btnGeneratePix.addEventListener("click", () => {
  els.pixStatusArea.classList.remove("hidden");
  els.pixStatusArea.innerHTML = `<strong>Cobrança Pix (${PIX_PRICE_LABEL})</strong><br/>Função em pausa.`;
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
renderQuota();
renderHistory();
loadBrands();
