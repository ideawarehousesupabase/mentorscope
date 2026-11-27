/**
 * Lightweight RFC-4180 CSV parser and generator for MentorScope MVP imports/exports.
 */

export interface ParsedCsv {
  headers: string[];
  rows: Record<string, string>[];
}

export function normalizeHeader(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

export function parseCsvText(rawText: string): ParsedCsv {
  const text = rawText.replace(/^\uFEFF/, "").trim();
  if (!text) {
    return { headers: [], rows: [] };
  }

  const matrix: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        currentRow.push(currentField.trim());
        currentField = "";
      } else if (ch === "\r" && next === "\n") {
        currentRow.push(currentField.trim());
        matrix.push(currentRow);
        currentRow = [];
        currentField = "";
        i++;
      } else if (ch === "\n" || ch === "\r") {
        currentRow.push(currentField.trim());
        matrix.push(currentRow);
        currentRow = [];
        currentField = "";
      } else {
        currentField += ch;
      }
    }
  }

  currentRow.push(currentField.trim());
  if (currentRow.some((cell) => cell.length > 0)) {
    matrix.push(currentRow);
  }

  if (matrix.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = matrix[0].map(normalizeHeader);
  const rows: Record<string, string>[] = [];

  for (let r = 1; r < matrix.length; r++) {
    const line = matrix[r];
    if (line.every((c) => c === "")) continue;
    const record: Record<string, string> = {};
    headers.forEach((h, idx) => {
      record[h] = line[idx] ?? "";
    });
    rows.push(record);
  }

  return { headers, rows };
}

export function escapeCsvCell(value: string | number | boolean | undefined): string {
  const str = value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvContent(
  headers: string[],
  rows: Array<Array<string | number | boolean | undefined>>
): string {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  return lines.join("\r\n");
}

export function downloadCsvFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const PANEL_CSV_TEMPLATE = buildCsvContent(
  [
    "coach_name",
    "coach_email",
    "specialty",
    "external_tool",
    "mentee_pseudonym",
    "cohort",
    "is_under_18",
    "started_at",
    "status",
  ],
  [
    [
      "Dr. Hannah Patel",
      "h.patel@example.ac.uk",
      "Graduate Careers",
      "Own Notes",
      "M-101",
      "2026/27 Cohort",
      "false",
      "2026-10-01",
      "active",
    ],
    [
      "David Okafor",
      "d.okafor@example.ac.uk",
      "Leadership & Tech",
      "CoachAccountable",
      "M-102",
      "2026/27 Cohort",
      "false",
      "2026-10-05",
      "active",
    ],
  ]
);

export const SESSION_CSV_TEMPLATE = buildCsvContent(
  [
    "coach_email",
    "mentee_pseudonym",
    "session_date",
    "duration_minutes",
    "goals_discussed",
    "progress_note",
    "outcome_confidence",
    "satisfaction_proxy",
  ],
  [
    [
      "h.patel@example.ac.uk",
      "M-101",
      "2026-11-01",
      "45",
      "Career Readiness; Interview Confidence",
      "Reviewed CV structure and mapped two graduate roles.",
      "4",
      "4",
    ],
  ]
);
