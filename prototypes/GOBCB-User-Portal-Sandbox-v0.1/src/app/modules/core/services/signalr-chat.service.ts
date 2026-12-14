import { Injectable, inject } from '@angular/core';
import { HubConnection, HubConnectionBuilder, HubConnectionState, HttpTransportType } from '@microsoft/signalr';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { environment } from 'environments/environment';
import { ChatMessage } from '@modules/featured/Issues/models/chat-message';
import { CognitoService } from '@modules/shared/services/cognito.service';

@Injectable({
  providedIn: 'root'
})
export class SignalRChatService {
  private readonly cognitoService: CognitoService = inject(CognitoService);
  private hubConnection: HubConnection | null = null;
  private connectionState = new BehaviorSubject<HubConnectionState>(HubConnectionState.Disconnected);
  private messageReceived = new Subject<ChatMessage>();
  private userJoined = new Subject<string>();
  private userLeft = new Subject<string>();
  private userTyping = new Subject<{userName: string, userIssueId: string}>();
  private userStoppedTyping = new Subject<{userName: string, userIssueId: string}>();
  private currentIssueId: number | null = null;

  constructor() {}

  // Observable for connection state
  get connectionState$(): Observable<HubConnectionState> {
    return this.connectionState.asObservable();
  }

  // Observable for received messages
  get messageReceived$(): Observable<ChatMessage> {
    return this.messageReceived.asObservable();
  }

  // Observable for user join events
  get userJoined$(): Observable<string> {
    return this.userJoined.asObservable();
  }

  // Observable for user left events
  get userLeft$(): Observable<string> {
    return this.userLeft.asObservable();
  }

  // Observable for typing events
  get userTyping$(): Observable<{userName: string, userIssueId: string}> {
    return this.userTyping.asObservable();
  }

  // Observable for stopped typing events
  get userStoppedTyping$(): Observable<{userName: string, userIssueId: string}> {
    return this.userStoppedTyping.asObservable();
  }

  // Check if connected
  get isConnected(): boolean {
    return this.hubConnection?.state === HubConnectionState.Connected;
  }

  async startConnection(issueId: number): Promise<void> {
    if (this.hubConnection && this.isConnected && this.currentIssueId === issueId) {
      return; // Already connected to this issue
    }

    // Disconnect existing connection if connected to different issue
    if (this.hubConnection && this.currentIssueId !== issueId) {
      await this.stopConnection();
    }

    this.currentIssueId = issueId;

    try {
      // Build SignalR connection to hub - using WebSocket protocol directly
      const hubUrl = `${environment.services.userissuehub}/userissue/chathub`.replace('https://', 'wss://').replace('http://', 'ws://');

      // Get token first to ensure it's available
      const token = await this.cognitoService.getAccessToken();

      this.hubConnection = new HubConnectionBuilder()
        .withUrl(hubUrl, {
          accessTokenFactory: async () => {
            try {
              const refreshedToken = await this.cognitoService.getAccessToken();
              return refreshedToken;
            } catch (error) {
              return '';
            }
          },
          skipNegotiation: true,
          transport: HttpTransportType.WebSockets
        })
        .withAutomaticReconnect([0, 2000, 10000, 30000])
        .build();

      // Set up event handlers
      this.setupEventHandlers();

      // Start connection
      await this.hubConnection.start();

      // Join the specific user issue chat room
      await this.hubConnection.invoke('JoinUserIssueChat', issueId.toString());

      this.connectionState.next(this.hubConnection.state);
    } catch (error) {
      console.warn('SignalR connection failed, chat will work in basic mode:', error);
      this.connectionState.next(HubConnectionState.Disconnected);
      // Don't throw error - let the app continue without SignalR
    }
  }

  async stopConnection(): Promise<void> {
    if (this.hubConnection) {
      try {
        // Leave the user issue chat if connected
        if (this.currentIssueId && this.isConnected) {
          await this.hubConnection.invoke('LeaveUserIssueChat', this.currentIssueId.toString());
        }
        
        await this.hubConnection.stop();
      } catch (error) {
      } finally {
        this.hubConnection = null;
        this.currentIssueId = null;
        this.connectionState.next(HubConnectionState.Disconnected);
      }
    }
  }

  private setupEventHandlers(): void {
    if (!this.hubConnection) return;

    // Handle incoming messages from the backend broadcast
    this.hubConnection.on('NewMessage', (message: ChatMessage) => {
      this.messageReceived.next(message);
    });

    // Handle user joined event
    this.hubConnection.on('UserJoined', (userName: string) => {
      this.userJoined.next(userName);
    });

    // Handle user left event  
    this.hubConnection.on('UserLeft', (userName: string) => {
      this.userLeft.next(userName);
    });

    // Handle typing indicator
    this.hubConnection.on('UserTyping', (userName: string, userIssueId: string) => {
      this.userTyping.next({ userName, userIssueId });
    });

    // Handle stopped typing
    this.hubConnection.on('UserStoppedTyping', (userName: string, userIssueId: string) => {
      this.userStoppedTyping.next({ userName, userIssueId });
    });

    // Handle connection state changes
    this.hubConnection.onreconnecting(() => {
      this.connectionState.next(HubConnectionState.Reconnecting);
    });

    this.hubConnection.onreconnected(async () => {
      if (this.currentIssueId) {
        await this.hubConnection!.invoke('JoinUserIssueChat', this.currentIssueId.toString());
      }
      this.connectionState.next(HubConnectionState.Connected);
    });

    this.hubConnection.onclose(() => {
      this.connectionState.next(HubConnectionState.Disconnected);
    });
  }

  // Send typing indicator
  async sendTypingIndicator(userIssueId: number): Promise<void> {
    if (this.hubConnection && this.isConnected) {
      try {
        await this.hubConnection.invoke('SendTypingIndicator', userIssueId.toString());
      } catch (error) {
      }
    }
  }

  // Stop typing indicator
  async stopTyping(userIssueId: number): Promise<void> {
    if (this.hubConnection && this.isConnected) {
      try {
        await this.hubConnection.invoke('StopTyping', userIssueId.toString());
      } catch (error) {
      }
    }
  }

  // Send new message through hub which will then call the API
  async sendMessage(message: any): Promise<any> {
    if (this.hubConnection && this.isConnected) {
      const result = await this.hubConnection.invoke('SendMessage', message);
      return result;
    } else {
      throw new Error('SignalR is not connected');
    }
  }

  // Broadcast new message to all connected users in the issue group
  async broadcastNewMessage(message: ChatMessage, userIssueId: string): Promise<void> {
    if (this.hubConnection && this.isConnected) {
      await this.hubConnection.invoke('BroadcastNewMessage', message, userIssueId);
    }
  }
}