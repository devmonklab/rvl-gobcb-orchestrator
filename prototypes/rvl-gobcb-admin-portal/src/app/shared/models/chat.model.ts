export interface ChatMessage {
  id: number;
  userIssueId: number;
  reportedIssueId?: number;
  senderId: string;
  senderName: string;
  senderType: 'ADMIN' | 'USER';
  message: string;
  attachmentFileName?: string;
  attachmentFilePath?: string;
  attachmentContentType?: string;
  attachmentFileSize?: number;
  createdAt: Date;
  updatedAt?: Date;
  isRead?: boolean;
}

export interface ChatConversation {
  id: number;
  issueId: number;
  issue: {
    id: number;
    eventName: string;
    orderNumber: string;
    orderDate: Date;
    reportDate: Date;
    status: 'Open' | 'Resolved';
    description: string;
    user: {
      name: string;
      email: string;
      phone: string;
      verification_type: string;
      verification_id: string;
    };
    paymentInfo?: any;
  };
  messages: ChatMessage[];
  lastMessageAt: Date;
  unreadCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface SendMessageRequest {
  userIssueId: number;
  message: string;
  senderType: 'ADMIN' | 'USER';
  senderId?: string;
  senderName?: string;
  attachmentFile?: File;
}

export interface UpdateIssueStatusRequest {
  issueId: number;
  status: 'Open' | 'Resolved';
  adminNote?: string;
}