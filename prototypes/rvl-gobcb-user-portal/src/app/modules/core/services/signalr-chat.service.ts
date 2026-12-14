// SANDBOX-ONLY replacement for the SignalR chat hub: same public API, and support answers by script.
import { Injectable } from '@angular/core';
import { HubConnectionState } from '@microsoft/signalr';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { ChatMessage } from '@modules/featured/Issues/models/chat-message';
import { adminReply, addMessage } from '../../../sandbox/api';
import { load, save } from '../../../sandbox/db';

type Typing = { userName: string; userIssueId: string };

@Injectable({
  providedIn: 'root'
})
export class SignalRChatService {
  private readonly connectionState = new BehaviorSubject<HubConnectionState>(HubConnectionState.Disconnected);
  private readonly messageReceived = new Subject<ChatMessage>();
  private readonly userTyping = new Subject<Typing>();
  private reply: ReturnType<typeof setTimeout> | undefined;

  get connectionState$(): Observable<HubConnectionState> {
    return this.connectionState.asObservable();
  }

  get messageReceived$(): Observable<ChatMessage> {
    return this.messageReceived.asObservable();
  }

  get userJoined$(): Observable<string> {
    return new Subject<string>();
  }

  get userLeft$(): Observable<string> {
    return new Subject<string>();
  }

  get userTyping$(): Observable<Typing> {
    return this.userTyping.asObservable();
  }

  get userStoppedTyping$(): Observable<Typing> {
    return new Subject<Typing>();
  }

  get isConnected(): boolean {
    return this.connectionState.value === HubConnectionState.Connected;
  }

  async startConnection(_issueId: number): Promise<void> {
    this.connectionState.next(HubConnectionState.Connected);
  }

  async stopConnection(): Promise<void> {
    clearTimeout(this.reply);
    this.connectionState.next(HubConnectionState.Disconnected);
  }

  async sendTypingIndicator(_userIssueId: number): Promise<void> {}

  async stopTyping(_userIssueId: number): Promise<void> {}

  async sendMessage(hub: any): Promise<any> {
    const state = load();
    const saved = addMessage(state, {
      userIssueId: hub.UserIssueId, message: hub.Message, senderType: hub.SenderType, senderId: hub.SenderId, senderName: hub.SenderName,
    });
    save(state);
    this.answerLater(hub.UserIssueId);
    return saved;
  }

  /** Messages with attachments are saved over HTTP first; show them and answer. */
  async broadcastNewMessage(message: ChatMessage, _userIssueId: string): Promise<void> {
    this.messageReceived.next(message);
    this.answerLater(message.userIssueId);
  }

  private answerLater(issueId: number): void {
    clearTimeout(this.reply);
    this.reply = setTimeout(() => this.messageReceived.next(adminReply(issueId)), 2500);
  }
}
