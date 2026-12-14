const MONTHLY_QUOTA = 89;
const PIX_PRICE_LABEL = "R$ 9,90";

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
  brandInput: document.getElementById("brandInput"),
  modelInput: document.getElementById("modelInput"),
  yearInput: document.getElementById("yearInput"),
  valueInput: document.getElementById("valueInput"),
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

function getMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function getQuotaUsed() {
  return Number(localStorage.getItem(`quota_${getMonthKey()}`) || "0");
}

function incrementQuotaUsed() {
  const next = getQuotaUsed() + 1;
  localStorage.setItem(`quota_${getMonthKey()}`, String(next));
  renderQuota();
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
  try { return JSON.parse(localStorage.getItem("vehicle_history") || "[]"); } catch { return []; }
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
  els.historyList.innerHTML = list.map((item, idx) => `
    <li class="history-item" data-index="${idx}">
      <div><strong>${item.badge}</strong> • ${item.model} (${item.year})</div>
      <strong>${item.value}</strong>
    </li>
  `).join("");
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

async function lookupByPlate(plate) {
  const res = await fetch(`/.netlify/functions/consulta-placa?placa=${encodeURIComponent(plate)}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || "Falha na consulta da placa.");
  return data;
}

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
});

els.btnSearchPlate.addEventListener("click", async () => {
  els.plateError.classList.add("hidden");
  const plate = normalizePlate(els.plateInput.value);
  els.plateInput.value = plate;

  if (!isValidPlate(plate)) {
    els.plateError.textContent = "Informe uma placa válida (ABC1234 ou ABC1D23).";
    els.plateError.classList.remove("hidden");
    return;
  }
  if (getQuotaUsed() >= MONTHLY_QUOTA) {
    els.plateError.textContent = `Limite mensal de ${MONTHLY_QUOTA} consultas atingido. Use o Modo Manual.`;
    els.plateError.classList.remove("hidden");
    return;
  }

  els.btnSearchPlate.disabled = true;
  els.btnSearchPlate.textContent = "Buscando...";
  try {
    const data = await lookupByPlate(plate);
    incrementQuotaUsed();
    saveToHistory(data);
    showVehicleCard(data);
  } catch (err) {
    els.plateError.textContent = err.message || "Erro ao consultar placa.";
    els.plateError.classList.remove("hidden");
  } finally {
    els.btnSearchPlate.disabled = false;
    els.btnSearchPlate.textContent = "Consultar";
  }
});

els.btnManualResult.addEventListener("click", () => {
  const category = els.categorySelect.value;
  const brand = els.brandInput.value.trim();
  const model = els.modelInput.value.trim();
  const year = els.yearInput.value.trim() || "----";
  const value = els.valueInput.value.trim() || "A confirmar";
  if (!model) return alert("Preencha ao menos o modelo.");
  const fullName = brand ? `${brand} ${model}` : model;
  const data = {
    key: `manual_${fullName}_${year}`.toLowerCase(),
    badge: `MANUAL • ${category.toUpperCase()}`,
    category, model: fullName, year, value, refMonth: "Consulta manual",
  };
  saveToHistory(data);
  showVehicleCard(data);
});

els.btnCopySummary.addEventListener("click", async () => {
  if (!currentVehicle) return;
  const text = `Veículo: ${currentVehicle.model}\nAno: ${currentVehicle.year}\nIdentificação: ${currentVehicle.badge}\nValor de referência: ${currentVehicle.value} (${currentVehicle.refMonth})`;
  try { await navigator.clipboard.writeText(text); els.copyFeedback.classList.remove("hidden"); } catch { alert("Erro ao copiar."); }
});

els.btnClearHistory.addEventListener("click", () => { localStorage.removeItem("vehicle_history"); renderHistory(); });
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
  els.pixStatusArea.innerHTML = `<strong>Cobrança Pix (${PIX_PRICE_LABEL})</strong><br/>Aguardando integração com Supabase/gateway Pix.`;
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
renderQuota();
renderHistory();
