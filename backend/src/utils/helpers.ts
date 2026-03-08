export function calcLineTotal(quantity: number, unitPrice: number, taxRate: number, discount: number): { subtotal: number; tax: number; total: number } {
  const rawAmount = quantity * unitPrice;
  const discountAmount = rawAmount * (discount / 100);
  const subtotal = rawAmount - discountAmount;
  const tax = subtotal * (taxRate / 100);
  const total = subtotal + tax;
  return {
    subtotal: Math.round(subtotal * 100) / 100,
    tax: Math.round(tax * 100) / 100,
    total: Math.round(total * 100) / 100,
  };
}

export function calcDocumentTotals(
  items: Array<{ quantity: number; unitPrice: number; taxRate: number; discount: number }>,
  globalDiscount: number,
  discountType: 'percentage' | 'fixed'
): { subtotal: number; taxAmount: number; discount: number; total: number } {
  let subtotal = 0;
  let taxAmount = 0;

  for (const item of items) {
    const line = calcLineTotal(item.quantity, item.unitPrice, item.taxRate, item.discount);
    subtotal += line.subtotal;
    taxAmount += line.tax;
  }

  let discountValue = 0;
  if (discountType === 'percentage') {
    discountValue = (subtotal + taxAmount) * (globalDiscount / 100);
  } else {
    discountValue = globalDiscount;
  }

  const total = subtotal + taxAmount - discountValue;

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    taxAmount: Math.round(taxAmount * 100) / 100,
    discount: Math.round(discountValue * 100) / 100,
    total: Math.round(total * 100) / 100,
  };
}

export function generateNumber(prefix: string, counter: number): string {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const num = String(counter).padStart(5, '0');
  return `${prefix}-${year}${month}-${num}`;
}
