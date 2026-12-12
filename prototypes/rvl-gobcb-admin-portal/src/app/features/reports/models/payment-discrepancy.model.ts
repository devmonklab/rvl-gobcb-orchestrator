export interface PaymentDiscrepancyData {
  eventName: string;
  eventStartDateTime: Date;
  userId: string;
  orderNumber: string;
  numberOfSeats: number;
  orderTime: Date;
  etpTxnId: string;
  status: string;
  etpChargeAmount: number;
  paymentGateway: string;
  gatewayChargedAmount: number;
  overBilling: number;
  underBilling: number;
  paymentMethod: string;
  gatewayMessage: string;
  gatewayCallbackData: string;
}
