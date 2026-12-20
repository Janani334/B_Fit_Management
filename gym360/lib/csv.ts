type Cell = string | number | null | undefined;

function esc(v: Cell) {
  if (v === null || v === undefined) return "";
  let s = String(v);
  // Stop Excel from treating text as a formula
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

/** CSV text that opens correctly in Excel (including ₹ and Tamil letters) */
export function toCsv(header: string[], rows: Cell[][]) {
  return "\uFEFF" + [header, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
}