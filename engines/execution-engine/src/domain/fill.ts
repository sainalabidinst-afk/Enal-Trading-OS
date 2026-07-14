export function getTotalFillQuantity(fills: { quantity: number }[]): number {
  return fills.reduce((sum, fill) => sum + fill.quantity, 0);
}

export function getAverageFillPrice(fills: { quantity: number; price: number }[]): number {
  const totalQuantity = getTotalFillQuantity(fills);
  if (totalQuantity === 0) return 0;
  const totalValue = fills.reduce((sum, fill) => sum + fill.quantity * fill.price, 0);
  return totalValue / totalQuantity;
}
