export interface CreateReportIssue {
  publicOrderId: string; // Unique identifier for the order
  programId: number; // Program identifier
  description: string; // Description of the issue
}

export interface ReportIssue {
  id: number; // Unique identifier for the report
  orderNumber: string; // Order number associated with the report
  orderDate: string; // Date of the order
  publicOrderId: string; // Public identifier for the order
  description: string; // Description of the issue
  feedback: string; // Feedback provided
  status: string; // Current status of the issue (e.g., "New", "Pending")
  createdAt: string; // Date and time when the issue was created
  createdBy: string; // Identifier of the user who created the issue
  updatedAt: string; // Date and time when the issue was last updated
  updatedBy: string; // Identifier of the user who last updated the issue
  resolvedAt: string | null; // Date and time when the issue was resolved (nullable)
  resolvedBy: string | null; // Identifier of the user who resolved the issue (nullable)
  isDeleted: boolean; // Indicates if the issue is deleted
  isActive: boolean; // Indicates if the issue is activen
  issueNumber: string; // Unique issue number
}
