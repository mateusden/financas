/** Juros compostos mensais, aporte no fim de cada mês. Valores em centavos, taxa anual em %. */
export function simulate(initial: number, monthly: number, annualRate: number, months: number) {
  const r = Math.pow(1 + annualRate / 100, 1 / 12) - 1;
  let total = initial;
  const points = [{ month: 0, total: initial, contributed: initial }];
  for (let m = 1; m <= months; m++) {
    total = total * (1 + r) + monthly;
    points.push({ month: m, total: Math.round(total), contributed: initial + monthly * m });
  }
  const contributed = initial + monthly * months;
  const final = Math.round(total);
  return { final, contributed, earnings: final - contributed, points };
}

/** Taxa anual efetiva de X% do CDI, capitalizado em 252 dias úteis. */
export function cdiRate(cdiAnnual: number, percentOfCdi: number) {
  const daily = Math.pow(1 + cdiAnnual / 100, 1 / 252) - 1;
  return (Math.pow(1 + daily * (percentOfCdi / 100), 252) - 1) * 100;
}
