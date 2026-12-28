const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const money = (cents: number) => brl.format(cents / 100);

/** "1.234,56", "1234.56", "R$ 10" -> centavos. null se inválido. */
export function parseMoney(input: string, allowNegative = false): number | null {
  let s = input.replace(/R\$|\s/g, "");
  if (s.includes(",")) {
    if (!/^-?(\d+|\d{1,3}(\.\d{3})+),\d{0,2}$/.test(s)) return null;
    s = s.replace(/\./g, "").replace(",", ".");
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  if (!/^-?\d+(\.\d{1,2})?$/.test(s)) return null;
  const cents = Math.round(Number(s) * 100);
  if (Math.abs(cents) > 100_000_000_000 || (!allowNegative && cents < 0)) return null;
  return cents;
}
export const toInput = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");
export const parseNumber = (s: string) => {
  const t = s.trim().replace(",", ".");
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null;
};
