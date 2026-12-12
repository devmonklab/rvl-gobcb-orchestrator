import { Component, OnInit, OnDestroy, ElementRef, ViewChild, AfterViewChecked } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { IssueService } from '../../services/issue.service';
import { ChatService } from '../../services/chat.service';
import { CognitoService } from '../../../../core/services/cognito.service';
import { MessageService } from 'primeng/api';
import { Subject, takeUntil } from 'rxjs';
import { ChatMessage, SendMessageRequest, UpdateIssueStatusRequest } from '../../../../shared/models/chat.model';

@Component({
  selector: 'app-issue-details',
  standalone: false,
  templateUrl: './issue-details.component.html',
  styleUrl: './issue-details.component.scss'
})
export class IssueDetailsComponent implements OnInit, OnDestroy, AfterViewChecked {
  @ViewChild('messagesContainer') private messagesContainer!: ElementRef;
  
  issueDetails: any;
  paymentInfo: any;
  newMessage: string = '';
  selectedFile: File | null = null;
  messages: ChatMessage[] = [];
  isLoading: boolean = false;
  isTyping: boolean = false;
  issueId: number = 0;
  
  private destroy$ = new Subject<void>();
  private shouldScrollToBottom = false;

  constructor(
    private readonly issueService: IssueService,
    private readonly chatService: ChatService,
    private readonly cognitoService: CognitoService,
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly messageService: MessageService
  ) {}

  ngOnInit(): void {
    this.issueId = Number(this.route.snapshot.params['id']);
    this.loadIssueDetails();
    this.loadChatMessages();
    this.setupRealTimeUpdates();
    this.joinIssueGroup();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.chatService.leaveIssueGroup(this.issueId);
  }

  ngAfterViewChecked(): void {
    if (this.shouldScrollToBottom) {
      this.scrollToBottom();
      this.shouldScrollToBottom = false;
    }
  }

  private loadIssueDetails(): void {
    this.issueService.getIssueById(this.issueId).subscribe({
      next: (res: any) => {
        this.issueDetails = res;
        this.paymentInfo = res?.paymentInfo ? JSON.parse(res.paymentInfo)?.data : '';
      },
      error: (error) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load issue details'
        });
      }
    });
  }

  private loadChatMessages(): void {
    this.isLoading = true;
    this.chatService.getMessagesByIssueId(this.issueId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: any) => {
          this.messages = response?.items || [];
          this.isLoading = false;
          this.shouldScrollToBottom = true;
          this.markMessagesAsRead();
        },
        error: (error) => {
          this.isLoading = false;
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to load chat messages'
          });
        }
      });
  }

  private setupRealTimeUpdates(): void {
    this.chatService.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(messages => {
        const issueMessages = messages.filter(m =>
          m.userIssueId === this.issueId || m.reportedIssueId === this.issueId
        );
        const newMessages = issueMessages.filter(
          incomingMsg => !this.messages.some(existingMsg => existingMsg.id === incomingMsg.id)
        );

        if (newMessages.length > 0) {
          this.messages = [...this.messages, ...newMessages];
          this.shouldScrollToBottom = true;
          this.markMessagesAsRead();
        }
      });
  }

  private joinIssueGroup(): void {
    // Wait for SignalR connection to be established before joining group
    setTimeout(() => {
      if (this.chatService.isConnected()) {
        this.chatService.joinIssueGroup(this.issueId);
      } else {
        // Retry after another delay if not connected
        setTimeout(() => {
          if (this.chatService.isConnected()) {
            this.chatService.joinIssueGroup(this.issueId);
          }
        }, 2000);
      }
    }, 1000);
  }

  private markMessagesAsRead(): void {
    this.chatService.markMessagesAsRead(this.issueId).subscribe();
  }

  private scrollToBottom(): void {
    try {
      if (this.messagesContainer) {
        this.messagesContainer.nativeElement.scrollTop = this.messagesContainer.nativeElement.scrollHeight;
      }
    } catch (err) {
    }
  }

  statusOptions = [
    { label: 'Open', value: 'Open', bgClass: 'bg-blue-100', textClass: 'text-blue-800' },
    { label: 'Resolved', value: 'Resolved', bgClass: 'bg-green-100', textClass: 'text-green-800' }
  ];

  onStatusChange(newStatus: string): void {
    const request: UpdateIssueStatusRequest = {
      issueId: this.issueId,
      status: newStatus as 'Open' | 'Resolved',
      adminNote: `Status changed to ${newStatus} by admin`
    };

    this.chatService.updateIssueStatus(request).subscribe({
      next: () => {
        this.issueDetails.status = newStatus;
        this.messageService.add({ 
          severity: 'success', 
          summary: 'Status Updated',
          detail: `Issue status changed to ${newStatus}` 
        });
      },
      error: (error) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to update status'
        });
      }
    });
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files?.length) {
      const file = input.files[0];
      const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf'];
      const maxSize = 5 * 1024 * 1024; // 5MB
      
      if (!allowedTypes.includes(file.type)) {
        this.messageService.add({
          severity: 'warn',
          summary: 'Invalid File Type',
          detail: 'Only JPG, PNG, and PDF files are allowed'
        });
        return;
      }
      
      if (file.size > maxSize) {
        this.messageService.add({
          severity: 'warn',
          summary: 'File Too Large',
          detail: 'File size must be less than 5MB'
        });
        return;
      }
      
      this.selectedFile = file;
    }
  }

  clearFile(): void {
    this.selectedFile = null;
  }

  sendMessage(): void {
    if ((!this.newMessage?.trim() && !this.selectedFile) || this.isLoading) return;

    this.isLoading = true;
    
    this.cognitoService.getUser().then((user: any) => {
      const request: SendMessageRequest = {
        userIssueId: this.issueId,
        message: this.newMessage.trim(),
        senderType: 'ADMIN',
        senderId: user.username || user.sub,
        senderName: user.name || user.email || 'Customer Support',
        attachmentFile: this.selectedFile || undefined
      };

      this.chatService.sendMessage(request)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (message) => {
            if (!this.messages.some(m => m.id === message.id)) {
              this.messages = [...this.messages, message];
            }
            this.shouldScrollToBottom = true;
            this.newMessage = '';
            this.selectedFile = null;
            this.isLoading = false;

            this.messageService.add({
              severity: 'success',
              summary: 'Message Sent',
              detail: 'Your message has been sent successfully'
            });
          },
          error: (error) => {
            this.isLoading = false;
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to send message'
            });
          }
        });
    }).catch((error) => {
      this.isLoading = false;
      this.messageService.add({
        severity: 'error',
        summary: 'Authentication Error',
        detail: 'Unable to get user information'
      });
    });
  }

  private sendSystemMessage(message: string): void {
    this.cognitoService.getUser().then((user: any) => {
      const systemMessage: SendMessageRequest = {
        userIssueId: this.issueId,
        message: message,
        senderType: 'ADMIN',
        senderId: user.username || user.sub,
        senderName: user.name || user.email || 'System'
      };

      this.chatService.sendMessage(systemMessage).subscribe();
    }).catch((error) => {
    });
  }

  onTyping(): void {
    if (!this.isTyping) {
      this.isTyping = true;
      this.chatService.sendTypingIndicator(this.issueId, true);
      
      setTimeout(() => {
        this.isTyping = false;
        this.chatService.sendTypingIndicator(this.issueId, false);
      }, 3000);
    }
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  downloadAttachment(messageId: number, fileName: string): void {
    this.chatService.downloadAttachment(messageId).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Download Failed',
          detail: 'Unable to download attachment'
        });
      }
    });
  }

  isImageFile(fileName: string): boolean {
    const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp'];
    return imageExtensions.some(ext => fileName.toLowerCase().endsWith(ext));
  }

  isPdfFile(fileName: string): boolean {
    return fileName.toLowerCase().endsWith('.pdf');
  }

  getFileIcon(fileName: string): string {
    if (this.isImageFile(fileName)) return 'pi-image';
    if (this.isPdfFile(fileName)) return 'pi-file-pdf';
    return 'pi-file';
  }

  getOrderStatusSeverity(status: string): 'success' | 'info' | 'warning' | 'danger' | 'secondary' {
    const statusLower = status?.toLowerCase();
    switch (statusLower) {
      case 'completed':
      case 'generated':
        return 'success';
      case 'delivered':
        return 'success';
      case 'processing':
      case 'pending':
      case 'in progress':
        return 'warning';
      case 'failed':
      case 'cancelled':
        return 'danger';
      case 'rejected':
        return 'danger';
      case 'confirmed':
        return 'info';
      case 'requested':
        return 'info';
      default:
        return 'secondary';
    }
  }

}
