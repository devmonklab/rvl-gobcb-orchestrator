import { Injectable, NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { UIComponentModule } from '../../shared/uicomponent/uicomponent.module';
import { IssueListComponent } from './pages/issue-list/issue-list.component';
import { IssueRoutingModule } from './issue-routing.module';
import { StatusTagPipe } from '../../shared/pipes/status-tag.pipe';
import { TruncatePipe } from '../../shared/pipes/truncate.pipe';
import { IssueDetailsComponent } from './pages/issue-details/issue-details.component';
import { AvatarModule } from 'primeng/avatar';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { TooltipModule } from 'primeng/tooltip';
import { ReconciliationComponent } from './pages/reconciliation/reconciliation.component';
import { ChatService } from './services/chat.service';
import { ApplicationConfigService } from '../../core/application-config.service';
import { CognitoService } from '../../core/services/cognito.service';
import { ChatMessage, SendMessageRequest } from '../../shared/models/chat.model';
import { Observable } from 'rxjs';

// SANDBOX-ONLY (functional prototype): the real ChatService streams messages through a
// SignalR hub (environment.services.userissuehub) that does not exist in the sandbox.
// This provider override keeps ChatService's public API untouched — issue-details works
// unchanged — and simulates the customer side: a message sent by support is stored at once
// through the same HTTP endpoint, and an open issue gets 1–2 scripted customer replies,
// 2–5 seconds apart, after which the thread goes quiet. No network leaves the app.
@Injectable()
class SandboxChatService extends ChatService {
  private readonly sandboxHttp: HttpClient;
  private readonly sandboxEndpoint: string;
  /** issueId → scripted replies still owed to the customer. */
  private readonly repliesLeft = new Map<number, number>();

  constructor(http: HttpClient, applicationConfigService: ApplicationConfigService, cognitoService: CognitoService) {
    super(http, applicationConfigService, cognitoService);
    this.sandboxHttp = http;
    this.sandboxEndpoint = applicationConfigService.getUserIssueEndpoint();
  }

  /** The hub "connection" is always fine here; the interceptor answers instead. */
  override isConnected(): boolean {
    return true;
  }

  override sendMessage(request: SendMessageRequest): Observable<ChatMessage> {
    return new Observable<ChatMessage>(observer => {
      this.postMessage(request).subscribe({
        next: message => {
          observer.next(message);
          observer.complete();
          if (request.senderType === 'ADMIN') {
            this.scheduleCustomerReply(request.userIssueId);
          }
        },
        error: error => observer.error(error),
      });
    });
  }

  /** The same multipart endpoint the real service falls back to. */
  private postMessage(request: SendMessageRequest): Observable<ChatMessage> {
    const formData = new FormData();
    formData.append('UserIssueId', request.userIssueId.toString());
    formData.append('Message', request.message);
    formData.append('SenderType', request.senderType);
    if (request.senderId) formData.append('SenderId', request.senderId);
    if (request.senderName) formData.append('SenderName', request.senderName);
    if (request.attachmentFile) formData.append('AttachmentFile', request.attachmentFile);
    return this.sandboxHttp.post<ChatMessage>(`${this.sandboxEndpoint}/user-issue-chat/send`, formData);
  }

  private scheduleCustomerReply(issueId: number): void {
    let left = this.repliesLeft.get(issueId);
    const firstReply = left === undefined;
    if (firstReply) left = 1 + Math.floor(Math.random() * 2); // 1–2 replies per issue, then stops
    if ((left ?? 0) <= 0) return;
    this.repliesLeft.set(issueId, left! - 1);

    const lastCustomer = [...this.getCurrentMessages()]
      .filter(message => message.senderType === 'USER')
      .pop();
    const lines = firstReply
      ? ['Thanks for the quick response, let me check on my side.', 'Okay, I will wait for your update.', 'Thank you, please confirm once it is done.']
      : ['That works for me, thanks a lot!', 'Great, I can see it now. Thank you!', 'Understood, closing this from my side.'];
    const reply: SendMessageRequest = {
      userIssueId: issueId,
      message: lines[Math.floor(Math.random() * lines.length)],
      senderType: 'USER',
      senderId: 'customer',
      senderName: lastCustomer?.senderName || 'Customer',
    };

    setTimeout(() => {
      this.postMessage(reply).subscribe({
        next: message => this.updateMessages([...this.getCurrentMessages(), message]),
        error: () => this.repliesLeft.set(issueId, (this.repliesLeft.get(issueId) ?? 0) + 1), // try again on the next message
      });
    }, 2000 + Math.floor(Math.random() * 3000)); // 2–5 s
  }
}

@NgModule({
  declarations: [
    IssueListComponent,
    IssueDetailsComponent,
    ReconciliationComponent
  ],
  imports: [
    CommonModule,
    UIComponentModule,
    IssueRoutingModule,
    AvatarModule,
    ProgressSpinnerModule,
    TooltipModule
  ],
  providers: [
    // SANDBOX-ONLY: simulated customer conversation (see the class comment above).
    { provide: ChatService, useClass: SandboxChatService }
  ]
})
export class IssuesModule { }
