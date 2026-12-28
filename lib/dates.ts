// Datas como texto AAAA-MM-DD e meses como AAAA-MM: sem surpresas de fuso.
const pad = (n: number) => String(n).padStart(2, "0");
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const addMonths = (month: string, n: number) => {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
};
export const monthEnd = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return `${month}-${pad(new Date(Date.UTC(y, m, 0)).getUTCDate())}`;
};
export const formatDate = (iso: string) => iso.split("-").reverse().join("/");
const names = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
export const monthLabel = (month: string) => `${names[Number(month.slice(5)) - 1]} de ${month.slice(0, 4)}`;
export const monthShort = (month: string) => `${names[Number(month.slice(5)) - 1].slice(0, 3)}/${month.slice(2, 4)}`;
