export interface IssueDetails {
  eventName: string;
  paymentInfo: string; // Keeping it as a string because it's JSON; you can parse it into a more specific type if needed
  id: number;
  issueNumber: string;
  orderNumber: string;
  orderDate: string; // ISO date format as string
  publicOrderId: string;
  description: string;
  feedback: string | null;
  status: string;
  createdAt: string; // ISO date format as string
  createdBy: string;
  updatedAt: string | null; // Nullable as it's not always present
  updatedBy: string | null; // Nullable as it's not always present
  resolvedAt: string | null; // Nullable as it's not always present
  resolvedBy: string | null; // Nullable as it's not always present
  isDeleted: boolean;
  isActive: boolean;
}
