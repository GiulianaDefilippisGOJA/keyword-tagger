const KEYWORD_DATA_ENDPOINT =
  import.meta.env.VITE_KEYWORD_DATA_ENDPOINT || "/api/keywords/latest";
const PRD_REFRESH_ENDPOINT =
  import.meta.env.VITE_PRD_REFRESH_ENDPOINT || "/api/prd/refresh";

const jsonHeaders = {
  "Content-Type": "application/json",
};

async function parseJsonSafe(response) {
  try {
    return await response.json();
  } catch (_) {
    return null;
  }
}

function pickRows(payload) {
  if (Array.isArray(payload)) {
    return payload;
  }
  if (!payload || typeof payload !== "object") {
    return [];
  }
  if (Array.isArray(payload.items)) {
    return payload.items;
  }
  if (Array.isArray(payload.data)) {
    return payload.data;
  }
  if (Array.isArray(payload.rows)) {
    return payload.rows;
  }
  return [];
}

export async function fetchLatestKeywordRows() {
  const response = await fetch(KEYWORD_DATA_ENDPOINT, {
    method: "GET",
    headers: {
      Accept: "application/json",
    },
  });

  const payload = await parseJsonSafe(response);

  if (!response.ok) {
    const detail = payload?.message || payload?.error || response.statusText;
    throw new Error(`Failed to load keyword rows: ${detail}`);
  }

  return pickRows(payload);
}

export async function sendPrdDocument({ fileName, fileBytesBase64 }) {
  const response = await fetch(PRD_REFRESH_ENDPOINT, {
    method: "POST",
    headers: jsonHeaders,
    body: JSON.stringify({
      fileName,
      fileBytesBase64,
    }),
  });

  const payload = await parseJsonSafe(response);

  if (!response.ok) {
    const detail = payload?.message || payload?.error || response.statusText;
    throw new Error(`Failed to upload PRD: ${detail}`);
  }

  return payload;
}
