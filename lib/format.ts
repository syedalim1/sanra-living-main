const indianNumber = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 0,
});

export function formatINR(value: number): string {
  return indianNumber.format(Math.round(value));
}

const indianCurrency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatINRExact(value: number): string {
  return indianCurrency.format(value);
}

export function formatDimension(value: number): string {
  return Number(value.toFixed(1)).toString();
}
