import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable, BehaviorSubject } from 'rxjs';
import { HubConnection, HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import { environment } from '../../../../environments/environment';
import { ApplicationConfigService } from '../../../core/application-config.service';
import { CognitoService } from '../../../core/services/cognito.service';
import { 
  ChatConversation, 
  ChatMessage, 
  SendMessageRequest, 
  UpdateIssueStatusRequest 
} from '../../../shared/models/chat.model';

@Injectable({
  providedIn: 'root'
})
export class ChatService {
  private resourceUrl: string = '';
  private hubConnection: HubConnection | null = null;
  private messagesSubject = new BehaviorSubject<ChatMessage[]>([]);
  public messages$ = this.messagesSubject.asObservable();
  private cachedAccessToken: string = '';
  private tokenExpiryTime: number = 0;

  constructor(
    private http: HttpClient,
    private applicationConfigService: ApplicationConfigService,
    private cognitoService: CognitoService
  ) {
    this.resourceUrl = this.applicationConfigService.getUserIssueEndpoint();
    this.initializeSignalRConnection();
  }

  // SignalR Connection Management
  private async getCachedAccessToken(): Promise<string> {
    const now = Date.now();
    // Token valid for 55 minutes (tokens typically expire in 60 minutes, refresh 5 minutes early)
    const TOKEN_CACHE_DURATION = 55 * 60 * 1000;

    if (this.cachedAccessToken && now < this.tokenExpiryTime) {
      return this.cachedAccessToken;
    }

    try {
      this.cachedAccessToken = await this.cognitoService.getAccessToken();
      this.tokenExpiryTime = now + TOKEN_CACHE_DURATION;
      return this.cachedAccessToken;
    } catch (error) {
      console.error('Failed to get access token:', error);
      return '';
    }
  }

  private async initializeSignalRConnection(): Promise<void> {
    // SANDBOX-ONLY: the prototype has no chat hub — see the ChatService override in issues.module.ts.
    if (environment.sandbox) return;
    try {
      // Get token once during initialization
      const token = await this.getCachedAccessToken();

      this.hubConnection = new HubConnectionBuilder()
        .withUrl(`${this.applicationConfigService.getUserIssueEndpointForHub()}/userissue/chathub?access_token=${token}`, {
          skipNegotiation: true,
          transport: 1 // WebSockets transport only
        })
        .configureLogging(LogLevel.Information)
        .build();

      await this.hubConnection.start();
      this.setupSignalRListeners();
    } catch (err) {
      console.error('SignalR connection error: ', err);
    }
  }

  private setupSignalRListeners(): void {
    if (!this.hubConnection) return;

    // Listen for new messages (from hub broadcast)
    this.hubConnection.on('NewMessage', (message: ChatMessage) => {
      const currentMessages = this.messagesSubject.value;
      this.messagesSubject.next([...currentMessages, message]);
    });

    // Listen for new messages (legacy event name)
    this.hubConnection.on('ReceiveMessage', (message: ChatMessage) => {
      const currentMessages = this.messagesSubject.value;
      this.messagesSubject.next([...currentMessages, message]);
    });

    // Listen for message errors
    this.hubConnection.on('MessageError', (error: any) => {
      console.error('Message error from hub:', error);
    });

    // Listen for user joined/left events
    this.hubConnection.on('UserJoined', (userName: string) => {
    });

    this.hubConnection.on('UserLeft', (userName: string) => {
    });

    // Listen for typing indicators
    this.hubConnection.on('UserTyping', (userName: string, userIssueId: string) => {
    });

    this.hubConnection.on('UserStoppedTyping', (userName: string, userIssueId: string) => {
    });
  }


  // Chat Messages
  getMessagesByIssueId(issueId: number, pageOffset: number = 0, pageSize: number = 50): Observable<ChatMessage[]> {
    const params = new HttpParams()
      .set('pageOffset', pageOffset.toString())
      .set('pageSize', pageSize.toString());
    return this.http.get<ChatMessage[]>(`${this.resourceUrl}/user-issue-chat/${issueId}/messages`, { params });
  }

  sendMessage(request: SendMessageRequest): Observable<ChatMessage> {
    return new Observable<ChatMessage>(observer => {
      if (!this.hubConnection || this.hubConnection.state !== 'Connected') {
        // Fallback to HTTP if hub is not connected
        this.sendMessageViaHttp(request).subscribe({
          next: (message) => {
            observer.next(message);
            observer.complete();
          },
          error: (error) => {
            observer.error(error);
          }
        });
        return;
      }

      // Prepare message payload for hub
      const messagePayload = {
        userIssueId: request.userIssueId,
        message: request.message,
        senderType: request.senderType,
        senderId: request.senderId,
        senderName: request.senderName
      };

      // If there's an attachment, send via HTTP (hub doesn't handle file uploads)
      if (request.attachmentFile) {
        this.sendMessageViaHttp(request).subscribe({
          next: (message) => {
            observer.next(message);
            observer.complete();
          },
          error: (error) => {
            observer.error(error);
          }
        });
      } else {
        // Send through SignalR hub first (text messages only)
        this.hubConnection.invoke('SendMessage', messagePayload)
          .then((message: ChatMessage) => {
            observer.next(message);
            observer.complete();
          })
          .catch((error: any) => {
            console.error('Hub SendMessage failed, falling back to HTTP:', error);
            // Fallback to HTTP if hub fails
            this.sendMessageViaHttp(request).subscribe({
              next: (message) => {
                observer.next(message);
                observer.complete();
              },
              error: (err) => {
                observer.error(err);
              }
            });
          });
      }
    });
  }

  private sendMessageViaHttp(request: SendMessageRequest): Observable<ChatMessage> {
    // Always use FormData as backend expects it
    const formData = new FormData();
    formData.append('UserIssueId', request.userIssueId.toString());
    formData.append('Message', request.message);
    formData.append('SenderType', request.senderType);
    if (request.senderId) {
      formData.append('SenderId', request.senderId);
    }
    if (request.senderName) {
      formData.append('SenderName', request.senderName);
    }
    if (request.attachmentFile) {
      formData.append('AttachmentFile', request.attachmentFile);
    }

    return this.http.post<ChatMessage>(`${this.resourceUrl}/user-issue-chat/send`, formData);
  }

  markMessagesAsRead(issueId: number, receiverType: string = 'ADMIN'): Observable<any> {
    const params = new HttpParams().set('receiverType', receiverType);
    return this.http.post(`${this.resourceUrl}/user-issue-chat/${issueId}/mark-read`, {}, { params });
  }

  getUnreadMessageCount(issueId: number, receiverType: string = 'ADMIN'): Observable<number> {
    return this.http.get<number>(`${this.resourceUrl}/user-issue-chat/${issueId}/unread-count?receiverType=${receiverType}`);
  }

  getRecentMessages(issueId: number, count: number = 10): Observable<ChatMessage[]> {
    return this.http.get<ChatMessage[]>(`${this.resourceUrl}/user-issue-chat/${issueId}/recent?count=${count}`);
  }

  getLastMessage(issueId: number): Observable<ChatMessage> {
    return this.http.get<ChatMessage>(`${this.resourceUrl}/user-issue-chat/${issueId}/last`);
  }

  // Issue Status Management
  updateIssueStatus(request: UpdateIssueStatusRequest): Observable<any> {
    return this.http.put(`${this.resourceUrl}/user-issue/${request.issueId}`, {
      Status: request.status,
      Feedback: request.adminNote || ''
    });
  }

  // SignalR Methods
  joinIssueGroup(issueId: number): void {
    if (this.hubConnection) {
      this.hubConnection.invoke('JoinUserIssueChat', issueId.toString());
    }
  }

  leaveIssueGroup(issueId: number): void {
    if (this.hubConnection) {
      this.hubConnection.invoke('LeaveUserIssueChat', issueId.toString());
    }
  }

  sendTypingIndicator(issueId: number, isTyping: boolean): void {
    if (this.hubConnection) {
      if (isTyping) {
        this.hubConnection.invoke('SendTypingIndicator', issueId.toString());
      } else {
        this.hubConnection.invoke('StopTyping', issueId.toString());
      }
    }
  }

  // File Operations
  downloadAttachment(messageId: number): Observable<Blob> {
    return this.http.get(`${this.resourceUrl}/user-issue-chat/message/${messageId}/attachment/download`, { responseType: 'blob' });
  }

  // Connection Management
  disconnect(): void {
    if (this.hubConnection) {
      this.hubConnection.stop();
    }
  }

  // Helper Methods
  isConnected(): boolean {
    return this.hubConnection?.state === 'Connected';
  }

  getCurrentMessages(): ChatMessage[] {
    return this.messagesSubject.value;
  }

  // Update local message state
  updateMessages(messages: ChatMessage[]): void {
    this.messagesSubject.next(messages);
  }
}