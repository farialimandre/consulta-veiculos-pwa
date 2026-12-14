exports.handler = async (event) => {
  const plate = (event.queryStringParameters?.placa || "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase();

  if (!/^[A-Z]{3}[0-9]{4}$/.test(plate) && !/^[A-Z]{3}[0-9][A-Z][0-9]{2}$/.test(plate)) {
    return { statusCode: 400, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ error: "Placa inválida." }) };
  }

  const apiUrl = process.env.PLATE_API_URL;
  const apiToken = process.env.PLATE_API_TOKEN;
  if (!apiUrl || !apiToken) {
    return { statusCode: 503, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ error: "Configure PLATE_API_URL e PLATE_API_TOKEN no Netlify." }) };
  }

  try {
    const endpoint = apiUrl.includes("{placa}")
      ? apiUrl.replace("{placa}", encodeURIComponent(plate))
      : `${apiUrl.replace(/\/$/, "")}/${encodeURIComponent(plate)}`;

    const headers = { Accept: "application/json", Authorization: `Bearer ${apiToken}` };
    if (process.env.PLATE_DEVICE_TOKEN) headers.DeviceToken = process.env.PLATE_DEVICE_TOKEN;

    const response = await fetch(endpoint, { headers });
    const raw = await response.json();

    if (!response.ok) {
      return { statusCode: response.status, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ error: raw?.message || "Erro na API externa.", raw }) };
    }

    const d = raw?.data || raw;
    const brand = d?.marca || d?.brand || d?.MARCA || "";
    const model = d?.modelo || d?.model || d?.MODELO || "";
    const year = String(d?.anoModelo || d?.ano || d?.modelYear || d?.ANO_MODELO || "----");
    const value = d?.valorFipe || d?.fipe || d?.price || d?.VALOR_FIPE || "A consultar";
    const refMonth = d?.mesReferencia || d?.referenceMonth || d?.MES_REFERENCIA || "Atual";
    const category = d?.segmento || d?.tipo || d?.SEGMENTO || "Veículos";

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        key: `placa_${plate}`,
        badge: plate,
        category,
        model: [brand, model].filter(Boolean).join(" ") || JSON.stringify(d).slice(0, 140),
        year,
        value,
        refMonth,
      }),
    };
  } catch (err) {
    return { statusCode: 502, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ error: "Falha de rede ao chamar a API de placa." }) };
  }
};
