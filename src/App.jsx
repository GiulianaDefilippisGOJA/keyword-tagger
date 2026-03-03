import { useEffect, useMemo, useState } from "react";
import { fetchLatestKeywordRows, sendPrdDocument } from "./api";
import asinTiers from "../data/asin_tiers.json";

const FILTER_MODES = {
  ALL_ASINS: "ALL_ASINS",
  PER_ASIN: "PER_ASIN",
};

const COLOR_CLASSES = {
  Gold: "chip-gold",
  Blue: "chip-blue",
  Red: "chip-red",
  Grey: "chip-grey",
};

function toNumber(value, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function valueFromAliases(raw, aliases, fallback = "") {
  for (const key of aliases) {
    if (raw[key] !== undefined && raw[key] !== null) {
      return raw[key];
    }
  }
  return fallback;
}

function normalizeKeywordRow(raw, idx) {
  const asin = String(
    valueFromAliases(raw, ["ASIN", "asin", "product_asin"], "N/A"),
  );
  const keywordText = String(
    valueFromAliases(raw, ["Keyword text", "keywordText", "keyword_text"], ""),
  );
  const assignedColor = String(
    valueFromAliases(raw, ["Assigned color", "assignedColor", "assigned_color"], "Grey"),
  );
  const confidenceLevel = toNumber(
    valueFromAliases(raw, ["Confidence level", "confidenceLevel", "confidence_level"], 0),
  );
  const searchVolume = toNumber(
    valueFromAliases(raw, ["Search Volume", "searchVolume", "search_volume"], 0),
  );
  const sqScore = toNumber(valueFromAliases(raw, ["SQ Score", "sqScore", "sq_score"], 0));
  const purchaseShare = toNumber(
    valueFromAliases(raw, ["Purchase Share %", "purchaseSharePct", "purchase_share_pct"], 0),
  );
  const clickShare = toNumber(
    valueFromAliases(raw, ["Click Share %", "clickSharePct", "click_share_pct"], 0),
  );
  const asinPurchases = toNumber(
    valueFromAliases(raw, ["ASIN Purchases", "asinPurchases", "asin_purchases"], 0),
  );
  const asinSalesShare = toNumber(
    valueFromAliases(
      raw,
      [
        "% of total ASIN sales this keyword represents",
        "asinSalesSharePct",
        "asin_sales_share_pct",
      ],
      0,
    ),
  );
  const reason = String(
    valueFromAliases(
      raw,
      ["Reason for classification", "reasonForClassification", "classification_reason"],
      "",
    ),
  );

  return {
    id: `${asin}:${keywordText || idx}:${idx}`,
    asin,
    keywordText,
    assignedColor,
    confidenceLevel,
    searchVolume,
    sqScore,
    purchaseShare,
    clickShare,
    asinPurchases,
    asinSalesShare,
    reason,
  };
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const marker = "base64,";
      const markerIdx = result.indexOf(marker);
      if (markerIdx === -1) {
        reject(new Error("Could not encode file to Base64."));
        return;
      }
      resolve(result.slice(markerIdx + marker.length));
    };
    reader.onerror = () => reject(new Error("Failed to read file."));
    reader.readAsDataURL(file);
  });
}

function formatInt(value) {
  return Math.round(value).toLocaleString("en-US");
}

function formatPct(value) {
  return `${toNumber(value).toFixed(2)}%`;
}

function confidenceStatus(value) {
  return value >= 75 ? "Auto-Approved" : "Review Queue";
}

function csvEscape(value) {
  const raw = String(value ?? "");
  if (raw.includes('"') || raw.includes(",") || raw.includes("\n")) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

function buildCsv(rows) {
  const header = [
    "ASIN",
    "Keyword text",
    "Assigned color",
    "Confidence level",
    "Search Volume",
    "SQ Score",
    "Purchase Share %",
    "Click Share %",
    "ASIN Purchases",
    "% of total ASIN sales this keyword represents",
    "Reason for classification",
  ];
  const lines = [header.map(csvEscape).join(",")];
  rows.forEach((row) => {
    lines.push(
      [
        row.asin,
        row.keywordText,
        row.assignedColor,
        row.confidenceLevel,
        row.searchVolume,
        row.sqScore,
        row.purchaseShare,
        row.clickShare,
        row.asinPurchases,
        row.asinSalesShare,
        row.reason,
      ]
        .map(csvEscape)
        .join(","),
    );
  });
  return lines.join("\n");
}

function downloadCsv(csvText, fileName) {
  const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function App() {
  const [rows, setRows] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState("");
  const [uploadMessage, setUploadMessage] = useState("");
  const [filterMode, setFilterMode] = useState(FILTER_MODES.ALL_ASINS);
  const [selectedAsin, setSelectedAsin] = useState("");
  const [file, setFile] = useState(null);

  const loadRows = async () => {
    setError("");
    setUploadMessage("");
    setIsLoading(true);
    try {
      const rawRows = await fetchLatestKeywordRows();
      const normalized = rawRows.map(normalizeKeywordRow);
      setRows(normalized);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error loading rows.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadRows();
  }, []);

  const asinOptions = useMemo(() => {
    const allowedTiers = new Set(["HERO", "CORE"]);
    const list = Array.isArray(asinTiers?.asins) ? asinTiers.asins : [];
    const uniq = new Set(
      list
        .filter((item) => allowedTiers.has(String(item?.tier || "").toUpperCase()))
        .map((item) => String(item?.asin || "").trim())
        .filter(Boolean),
    );
    return Array.from(uniq).sort();
  }, []);

  useEffect(() => {
    if (filterMode !== FILTER_MODES.PER_ASIN) {
      return;
    }
    if (!selectedAsin && asinOptions.length > 0) {
      setSelectedAsin(asinOptions[0]);
      return;
    }
    if (selectedAsin && !asinOptions.includes(selectedAsin)) {
      setSelectedAsin(asinOptions[0] || "");
    }
  }, [filterMode, selectedAsin, asinOptions]);

  const filteredRows = useMemo(() => {
    if (filterMode === FILTER_MODES.ALL_ASINS) {
      return rows;
    }
    return rows.filter((row) => row.asin === selectedAsin);
  }, [rows, filterMode, selectedAsin]);

  const onFileChange = (event) => {
    setUploadMessage("");
    setError("");
    const selected = event.target.files?.[0];
    if (!selected) {
      setFile(null);
      return;
    }

    const lower = selected.name.toLowerCase();
    if (!lower.endsWith(".docx")) {
      setFile(null);
      event.target.value = "";
      setError("Only .docx files are allowed.");
      return;
    }
    setFile(selected);
  };

  const onUpload = async () => {
    setError("");
    setUploadMessage("");
    if (!file) {
      setError("Select a .docx file before sending.");
      return;
    }

    setIsUploading(true);
    try {
      const fileBytesBase64 = await fileToBase64(file);
      await sendPrdDocument({
        fileName: file.name,
        fileBytesBase64,
      });
      setUploadMessage("PRD sent successfully. Reloading latest keyword data.");
      await loadRows();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send PRD.");
    } finally {
      setIsUploading(false);
    }
  };

  const onExportCsv = () => {
    const csvText = buildCsv(filteredRows);
    const suffix =
      filterMode === FILTER_MODES.PER_ASIN && selectedAsin
        ? `asin-${selectedAsin}`
        : "all-asins";
    const fileName = `keyword-classification-${suffix}.csv`;
    downloadCsv(csvText, fileName);
  };

  return (
    <div className="app-shell">
      <div className="background-blur background-blur-a" />
      <div className="background-blur background-blur-b" />
      <main className="layout">
        <header className="top-panel">
          <section className="filter-section card">
            <div className="section-title">Filter</div>
            <div className="mode-toggle" role="group" aria-label="ASIN filter mode">
              <button
                type="button"
                className={filterMode === FILTER_MODES.PER_ASIN ? "active" : ""}
                onClick={() => setFilterMode(FILTER_MODES.PER_ASIN)}
              >
                PER ASIN
              </button>
              <button
                type="button"
                className={filterMode === FILTER_MODES.ALL_ASINS ? "active" : ""}
                onClick={() => setFilterMode(FILTER_MODES.ALL_ASINS)}
              >
                ALL ASINS
              </button>
            </div>
            {filterMode === FILTER_MODES.PER_ASIN && (
              <label className="asin-select">
                <span>ASIN</span>
                <select
                  value={selectedAsin}
                  onChange={(event) => setSelectedAsin(event.target.value)}
                  disabled={asinOptions.length === 0}
                >
                  {asinOptions.length === 0 ? (
                    <option value="">No ASINs found</option>
                  ) : (
                    asinOptions.map((asin) => (
                      <option key={asin} value={asin}>
                        {asin}
                      </option>
                    ))
                  )}
                </select>
              </label>
            )}
          </section>

          <section className="upload-section card">
            <div className="section-title">PRD (Product Requirements Document)</div>
            <div className="upload-controls">
              <label className="file-picker">
                <input type="file" accept=".docx" onChange={onFileChange} />
                <span>{file ? file.name : "Upload .docx file"}</span>
              </label>
              <button type="button" onClick={onUpload} disabled={!file || isUploading}>
                {isUploading ? "Sending..." : "Send New PRD"}
              </button>
            </div>
          </section>
        </header>

        {error && <div className="notice notice-error">{error}</div>}
        {uploadMessage && <div className="notice notice-success">{uploadMessage}</div>}

        <section className="table-card card">
          <div className="table-title-row">
            <h1>Keyword Classification Table</h1>
            <button type="button" className="refresh-btn" onClick={loadRows} disabled={isLoading}>
              {isLoading ? "Loading..." : "Reload Data"}
            </button>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ASIN</th>
                  <th>Keyword Text</th>
                  <th>Assigned Color</th>
                  <th>Confidence Level</th>
                  <th>Search Volume</th>
                  <th>SQ Score</th>
                  <th>Purchase Share %</th>
                  <th>Click Share %</th>
                  <th>ASIN Purchases</th>
                  <th>% of Total ASIN Sales</th>
                  <th>Reason for Classification</th>
                </tr>
              </thead>
              <tbody>
                {!isLoading && filteredRows.length === 0 && (
                  <tr>
                    <td colSpan={11} className="empty-state">
                      No rows found for this filter.
                    </td>
                  </tr>
                )}
                {filteredRows.map((row) => (
                  <tr key={row.id}>
                    <td className="mono">{row.asin}</td>
                    <td>{row.keywordText || "-"}</td>
                    <td>
                      <span className={`chip ${COLOR_CLASSES[row.assignedColor] || "chip-grey"}`}>
                        {row.assignedColor}
                      </span>
                    </td>
                    <td>
                      <div className="confidence-cell">
                        <span>{Math.round(row.confidenceLevel)}</span>
                        <small>{confidenceStatus(row.confidenceLevel)}</small>
                      </div>
                    </td>
                    <td>{formatInt(row.searchVolume)}</td>
                    <td>{formatInt(row.sqScore)}</td>
                    <td>{formatPct(row.purchaseShare)}</td>
                    <td>{formatPct(row.clickShare)}</td>
                    <td>{formatInt(row.asinPurchases)}</td>
                    <td>{formatPct(row.asinSalesShare)}</td>
                    <td className="reason">{row.reason || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="table-actions">
            <button
              type="button"
              className="export-btn"
              onClick={onExportCsv}
              disabled={filteredRows.length === 0}
            >
              Export .CSV
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
