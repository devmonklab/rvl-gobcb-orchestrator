export interface ChatMessage {
  id?: number;
  userIssueId: number;
  senderId: string;
  senderName: string;
  senderType: 'USER' | 'ADMIN';
  message?: string;
  isRead: boolean;
  attachmentContentType?: string;
  attachmentFileName?: string;
  attachmentFileSize?: number;
  attachmentFilePath?: string;
  createdAt: string;
  updatedAt?: string;
  isDeleted: boolean;
}

export interface CreateChatMessage {
  userIssueId: number;
  message?: string;
  senderType: string;
  senderId?: string;
  senderName?: string;
  attachmentFile?: File;
}

export interface ChatMessageResponse {
  success: boolean;
  message: string;
  data: ChatMessage;
}

export interface ChatMessagesListResponse {
  totalCount: number;
  items: ChatMessage[];
  message: string;
}