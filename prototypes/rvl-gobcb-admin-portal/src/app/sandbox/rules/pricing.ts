// GOBCB sandbox — price, VAT and service charge arithmetic.
// SANDBOX-ONLY file. No Angular, no DOM: safe to lift into real code.

export interface ChargeSettings {
  vat: number;
  isVatPercentage: boolean;
  serviceCharge: number;
  isServiceChargePercentage: boolean;
  /** True when the listed price already includes VAT. */
  isVatInclusive: boolean | null;
}

export interface PriceBreakdown {
  /** Listed price × quantity. */
  gross: number;
  discount: number;
  vat: number;
  serviceCharge: number;
  /** Amount the customer pays. */
  payable: number;
}

export const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

/** VAT part of an amount; either extracted from an inclusive price or added on top. */
export function vatAmount(amount: number, settings: ChargeSettings): number {
  if (!amount) return 0;
  const rate = settings.isVatPercentage ? settings.vat / 100 : 0;
  if (settings.isVatInclusive) return round2(amount - amount / (1 + rate));
  if (settings.isVatPercentage) return round2(amount * rate);
  return round2(settings.vat);
}

export function serviceChargeAmount(amount: number, settings: ChargeSettings): number {
  if (!amount) return 0;
  return settings.isServiceChargePercentage ? round2(amount * (settings.serviceCharge / 100)) : round2(settings.serviceCharge);
}

/** Total for `quantity` seats at `unitPrice` after an optional discount. */
export function priceBreakdown(unitPrice: number, quantity: number, settings: ChargeSettings, discount = 0): PriceBreakdown {
  const gross = round2(unitPrice * quantity);
  const net = round2(gross - discount);
  const vat = vatAmount(net, settings);
  const serviceCharge = serviceChargeAmount(net, settings);
  return {
    gross,
    discount: round2(discount),
    vat,
    serviceCharge,
    payable: round2(net + (settings.isVatInclusive ? 0 : vat) + serviceCharge),
  };
}

export interface DiscountRule {
  /** 1 = Percentage, 2 = FixedAmount. */
  discountType: number;
  value: number;
}

export function discountFor(rule: DiscountRule, amount: number): number {
  if (!rule) return 0;
  const value = Number(rule.value) || 0;
  const discount = rule.discountType === 1 ? (amount * value) / 100 : value;
  return round2(Math.min(discount, amount));
}
