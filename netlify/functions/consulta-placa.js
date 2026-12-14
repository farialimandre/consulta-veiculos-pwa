exports.handler = async (event) => {
  const plate = (event.queryStringParameters?.placa || "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase();

  const validOld = /^[A-Z]{3}[0-9]{4}$/.test(plate);
  const validMercosul = /^[A-Z]{3}[0-9][A-Z][0-9]{2}$/.test(plate);

  if (!validOld && !validMercosul) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Placa inválida." }),
    };
  }

  const apiUrl = process.env.PLATE_API_URL;
  const apiToken = process.env.PLATE_API_TOKEN;

  if (!apiUrl || !apiToken) {
    return {
      statusCode: 503,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        error: "API de placa ainda não configurada no Netlify (PLATE_API_URL / PLATE_API_TOKEN).",
      }),
    };
  }

  try {
    const endpoint = apiUrl.includes("{placa}")
      ? apiUrl.replace("{placa}", encodeURIComponent(plate))
      : `${apiUrl.replace(/\/$/, "")}/${encodeURIComponent(plate)}`;

    const headers = {
      Accept: "application/json",
      Authorization: `Bearer ${apiToken}`,
    };

    if (process.env.PLATE_DEVICE_TOKEN) {
      headers.DeviceToken = process.env.PLATE_DEVICE_TOKEN;
    }

    const response = await fetch(endpoint, { headers });
    const raw = await response.json();

    if (!response.ok) {
      return {
        statusCode: response.status,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: raw?.message || "Falha ao consultar placa na API." }),
      };
    }

    const data = raw?.data || raw;
    const brand = data?.marca || data?.brand || data?.MARCA || "";
    const model = data?.modelo || data?.model || data?.MODELO || "";
    const year = String(
      data?.anoModelo || data?.ano || data?.modelYear || data?.ANO_MODELO || "----"
    );
    const value =
      data?.valorFipe || data?.fipe || data?.price || data?.VALOR_FIPE || "A consultar";
    const refMonth =
      data?.mesReferencia || data?.referenceMonth || data?.MES_REFERENCIA || "Atual";
    const category =
      data?.segmento || data?.tipo || data?.SEGMENTO || "Veículos";

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        key: `placa_${plate}`,
        badge: plate,
        category,
        model: [brand, model].filter(Boolean).join(" ") || "Veículo não mapeado",
        year,
        value,
        refMonth,
      }),
    };
  } catch (err) {
    return {
      statusCode: 502,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Erro de comunicação com a API de placa." }),
    };
  }
};
