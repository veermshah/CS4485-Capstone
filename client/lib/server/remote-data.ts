import { readFile } from "node:fs/promises";
import path from "node:path";

function getResolvedDataBaseUrl(): string {
  const raw =
    process.env.FIRELENS_DATA_BASE_URL || process.env.NEXT_PUBLIC_FIRELENS_DATA_BASE_URL || "";
  return raw.replace(/\/+$/, "");
}

function quoteRegexChar(ch: string): string {
  return /[.*+?^${}()|[\]\\]/.test(ch) ? `\\${ch}` : ch;
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];

    if (ch === '"') {
      const next = line[i + 1];
      if (inQuotes && next === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (ch === "," && !inQuotes) {
      cells.push(current);
      current = "";
      continue;
    }

    current += ch;
  }

  cells.push(current);
  return cells;
}

function parseCsv(text: string): Array<Record<string, string>> {
  const rows = text
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter((line) => line.length > 0);

  if (!rows.length) return [];

  const headers = splitCsvLine(rows[0]);
  const out: Array<Record<string, string>> = [];

  for (const rowLine of rows.slice(1)) {
    const values = splitCsvLine(rowLine);
    const row: Record<string, string> = {};

    headers.forEach((header, idx) => {
      row[header] = values[idx] ?? "";
    });

    out.push(row);
  }

  return out;
}

function toDigitsOnlyTileId(rawTileId: string | undefined): string | null {
  if (!rawTileId) return null;
  const match = rawTileId.match(/(\d+)$/);
  return match ? match[1] : null;
}

function ensureDataBaseUrl() {
  const dataBaseUrl = getResolvedDataBaseUrl();
  if (!dataBaseUrl) {
    throw new Error(
      "Missing FIRELENS_DATA_BASE_URL (or NEXT_PUBLIC_FIRELENS_DATA_BASE_URL). Set it to your bucket base URL.",
    );
  }

  return dataBaseUrl;
}

export function getDataBaseUrl(): string {
  return ensureDataBaseUrl();
}

export function buildDataObjectUrl(objectPath: string): string {
  const dataBaseUrl = ensureDataBaseUrl();
  const cleanPath = objectPath.replace(/^\/+/, "");
  return `${dataBaseUrl}/${cleanPath}`;
}

export async function fetchDataJson<T>(objectPath: string): Promise<T> {
  const url = buildDataObjectUrl(objectPath);
  const response = await fetch(url, { cache: "force-cache" });
  if (!response.ok) {
    throw new Error(`Failed to fetch ${objectPath}: HTTP ${response.status}`);
  }
  return (await response.json()) as T;
}

let datasetRowsPromise: Promise<Array<Record<string, string>>> | null = null;

export function getDatasetRows(): Promise<Array<Record<string, string>>> {
  if (!datasetRowsPromise) {
    datasetRowsPromise = (async () => {
      const url = buildDataObjectUrl("dataset_records.csv");
      const response = await fetch(url, { cache: "force-cache" });
      if (!response.ok) {
        throw new Error(`Failed to fetch dataset_records.csv: HTTP ${response.status}`);
      }
      const csvText = await response.text();
      return parseCsv(csvText);
    })().catch((err) => {
      datasetRowsPromise = null;
      throw err;
    });
  }

  return datasetRowsPromise;
}

let evaluationRowsPromise: Promise<Array<Record<string, string>>> | null = null;

export function getEvaluationRows(): Promise<Array<Record<string, string>>> {
  if (!evaluationRowsPromise) {
    evaluationRowsPromise = (async () => {
      try {
        const url = buildDataObjectUrl("evaluation_results.csv");
        const response = await fetch(url, { cache: "force-cache" });
        if (!response.ok) {
          throw new Error(`Failed to fetch evaluation_results.csv: HTTP ${response.status}`);
        }
        return parseCsv(await response.text());
      } catch (err) {
        // The bucket can be offline. The results are final, so fall back to the copy that ships with the app.
        console.warn("Using bundled evaluation results:", err);
        return parseCsv(await readFile(path.join(process.cwd(), "data", "evaluation_results.csv"), "utf8"));
      }
    })().catch((err) => {
      evaluationRowsPromise = null;
      throw err;
    });
  }

  return evaluationRowsPromise;
}

let tileIdsPromise: Promise<string[]> | null = null;

export function getTileIdsFromDataset(): Promise<string[]> {
  if (!tileIdsPromise) {
    tileIdsPromise = (async () => {
      const rows = await getDatasetRows();
      const ids = new Set<string>();

      for (const row of rows) {
        const normalized = toDigitsOnlyTileId(row.tile_id);
        if (normalized) ids.add(normalized);
      }

      return Array.from(ids);
    })().catch((err) => {
      tileIdsPromise = null;
      throw err;
    });
  }

  return tileIdsPromise;
}

export function normalizeTileIdFromFilename(name: string): string | null {
  const escaped = "santa-rosa-wildfire_"
    .split("")
    .map((ch) => quoteRegexChar(ch))
    .join("");
  const match = name.match(new RegExp(`^${escaped}(\\d+)_`));
  return match ? match[1] : null;
}
