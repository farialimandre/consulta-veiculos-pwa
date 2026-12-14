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
  const key = `quota_${getMonthKey()}`;
  return Number(localStorage.getItem(key) || "0");
}

function incrementQuotaUsed() {
  const key = `quota_${getMonthKey()}`;
  const next = getQuotaUsed() + 1;
  localStorage.setItem(key, String(next));
  renderQuota();
}

function renderQuota() {
  els.quotaCounter.textContent = `${getQuotaUsed()} / ${MONTHLY_QUOTA}`;
}

function normalizePlate(raw) {
  return raw.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
}

function isValidPlate(plate) {
  const oldPattern = /^[A-Z]{3}[0-9]{4}$/;
  const mercosulPattern = /^[A-Z]{3}[0-9][A-Z][0-9]{2}$/;
  return oldPattern.test(plate) || mercosulPattern.test(plate);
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
        <div>
          <strong>${item.badge}</strong> • ${item.model} (${item.year})
        </div>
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

async function lookupByPlate(plate) {
  return {
    key: `placa_${plate}`,
    badge: plate,
    category: "Carros",
    model: "Exemplo: Fiat Argo Drive 1.0",
    year: "2022",
    value: "R$ 63.450,00",
    refMonth: "Dezembro/2026",
  };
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
    els.plateError.textContent = "Informe uma placa válida no padrão antigo (ABC1234) ou Mercosul (ABC1D23).";
    els.plateError.classList.remove("hidden");
    return;
  }

  if (getQuotaUsed() >= MONTHLY_QUOTA) {
    els.plateError.textContent = `Limite mensal de ${MONTHLY_QUOTA} consultas atingido. Use o Modo Manual sem gastar cota.`;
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
  } catch {
    els.plateError.textContent = "Não foi possível consultar a placa agora. Tente novamente.";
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

  if (!model) {
    alert("Preencha ao menos o modelo do veículo.");
    return;
  }

  const fullName = brand ? `${brand} ${model}` : model;
  const data = {
    key: `manual_${fullName}_${year}`.toLowerCase(),
    badge: `MANUAL • ${category.toUpperCase()}`,
    category,
    model: fullName,
    year,
    value,
    refMonth: "Consulta manual",
  };

  saveToHistory(data);
  showVehicleCard(data);
});

els.btnCopySummary.addEventListener("click", async () => {
  if (!currentVehicle) return;
  const text = [
    `Veículo: ${currentVehicle.model}`,
    `Ano: ${currentVehicle.year}`,
    `Identificação: ${currentVehicle.badge}`,
    `Valor de referência: ${currentVehicle.value} (${currentVehicle.refMonth})`,
  ].join("\n");

  try {
    await navigator.clipboard.writeText(text);
    els.copyFeedback.classList.remove("hidden");
  } catch {
    alert("Não foi possível copiar automaticamente.");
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
  els.pixStatusArea.textContent = "";
  els.debtModal.classList.remove("hidden");
});

els.btnCloseModal.addEventListener("click", () => {
  els.debtModal.classList.add("hidden");
});

els.btnGeneratePix.addEventListener("click", () => {
  els.pixStatusArea.classList.remove("hidden");
  els.pixStatusArea.innerHTML = `
    <strong>Cobrança Pix preparada (${PIX_PRICE_LABEL})</strong><br/>
    Próximo passo: conectar a Supabase Edge Function do gateway Pix e o webhook que libera a consulta de débitos após o pagamento.
  `;
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

renderQuota();
renderHistory();
