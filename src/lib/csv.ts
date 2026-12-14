/**
 * Cloudflare Workers-compatible CSV export utility
 * Replaces ExcelJS with simple CSV generation
 */

export type CSVCell = string | number | Date | null | undefined;

export interface CSVRow {
  [key: string]: CSVCell;
}

export interface CSVOptions {
  headers?: string[];
  delimiter?: string;
  includeHeader?: boolean;
}

/**
 * Escape a CSV value
 */
function escapeCSV(value: CSVCell): string {
  if (value === null || value === undefined) return "";
  
  let str: string;
  if (value instanceof Date) {
    str = value.toISOString();
  } else if (typeof value === "number") {
    str = value.toString();
  } else {
    str = String(value);
  }
  
  // Escape quotes and wrap in quotes if contains delimiter, quote, or newline
  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Generate CSV string from array of objects
 */
export function generateCSV<T extends CSVRow>(
  data: T[],
  options: CSVOptions = {}
): string {
  const { headers, delimiter = ",", includeHeader = true } = options;
  
  // Handle noUncheckedIndexedAccess: data[0] could be undefined
  const firstRow = data[0];
  const keys = headers || (data.length > 0 && firstRow ? Object.keys(firstRow) : []);
  const lines: string[] = [];
  
  if (includeHeader) {
    lines.push(keys.map(k => escapeCSV(k)).join(delimiter));
  }
  
  for (const row of data) {
    const values = keys.map(key => escapeCSV(row[key]));
    lines.push(values.join(delimiter));
  }
  
  return lines.join("\r\n");
}

/**
 * Convert CSV to Uint8Array for download
 */
export function csvToBytes(csv: string): Uint8Array {
  const encoder = new TextEncoder();
  return encoder.encode(csv);
}

/**
 * Generate CSV filename with timestamp
 */
export function generateCSVFileName(prefix = "export"): string {
  const now = new Date();
  const isoString = now.toISOString().replace(/[-:]/g, "");
  const timestamp = isoString.split(".")[0] ?? isoString;
  return `${prefix}-${timestamp.replace("T", "-")}.csv`;
}

/**
 * Generate Excel-compatible CSV with BOM for proper UTF-8 encoding in Excel
 */
export function generateExcelCompatibleCSV<T extends CSVRow>(
  data: T[],
  options: CSVOptions = {}
): Uint8Array {
  const csv = generateCSV(data, options);
  // Add UTF-8 BOM for Excel compatibility
  const bom = new Uint8Array([0xEF, 0xBB, 0xBF]);
  const csvBytes = new TextEncoder().encode(csv);
  const result = new Uint8Array(bom.length + csvBytes.length);
  result.set(bom);
  result.set(csvBytes, bom.length);
  return result;
}