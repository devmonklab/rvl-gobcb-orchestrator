import { Component, inject, OnInit, OnDestroy, ChangeDetectorRef, ViewChild, ElementRef } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { BookingApiService } from '@modules/core/services/api/booking-api.service';
import { IssueDetails } from '../../models/issue-details';
import { IdentityStoreService } from '@modules/core/modules/identity/store/identity-store.service';
import { UserProfile } from '@modules/core/models/user-profile';
import { ChatMessage, CreateChatMessage } from '../../models/chat-message';
import { SignalRChatService } from '@modules/core/services/signalr-chat.service';
import { Subscription } from 'rxjs';
import { timeout, catchError, of } from 'rxjs';

@Component({
  selector: 'app-report-issue-details',
  templateUrl: './report-issue-details.component.html',
  styleUrls: ['./report-issue-details.component.scss'],
  standalone: false,
})
export class ReportIssueDetailsComponent implements OnInit, OnDestroy {
  private readonly route: ActivatedRoute = inject(ActivatedRoute);
  private readonly bookingApiService: BookingApiService = inject(BookingApiService);
  private readonly identity: IdentityStoreService = inject(IdentityStoreService);
  private readonly cdr: ChangeDetectorRef = inject(ChangeDetectorRef);
  private readonly signalRService: SignalRChatService = inject(SignalRChatService);
  bookingId: string;
  loading: boolean = false;
  issueDetails: IssueDetails;
  userProfile: UserProfile;
  messages: ChatMessage[] = [];
  newMessage: string = '';
  messageText: string = '';
  loadingMessages: boolean = false;
  sendingMessage: boolean = false;
  selectedFile: File | null = null;
  canSendMessage: boolean = true;
  consecutiveUserMessages: number = 0;
  showLimitMessage: boolean = false;
  private shouldAutoScroll: boolean = true;
  private messageCount: number = 0;
  
  // SignalR subscriptions
  private signalRSubscriptions: Subscription[] = [];
  isSignalRConnected: boolean = false;
  private signalRInitialized: boolean = false;
  private isInitialConnection: boolean = true;
  
  @ViewChild('messageInput') messageInput!: ElementRef<HTMLTextAreaElement>;
  
  constructor() {}

  ngOnInit() {

    // Initialize loading state
    this.loadingMessages = false;
    
    this.route.paramMap.subscribe((params) => {
      this.bookingId = params.get('id');
    });
    
    this.identity.getUserProfile().subscribe(userProfile => {
      this.userProfile = userProfile;
    });
    
    this.fetchBookingData();
    this.setupScrollListener();
    
    // Safeguard: Force clear loading state after 15 seconds if stuck
    setTimeout(() => {
      if (this.loadingMessages) {
        this.loadingMessages = false;
        this.cdr.detectChanges();
      }
    }, 15000);
  }

  loadMessages() {
    if (!this.issueDetails?.id) {
      return;
    }

    if (this.loadingMessages) {
      return;
    }
    this.loadingMessages = true;
    
    this.bookingApiService.getChatMessages(this.issueDetails.id)
      .pipe(
        timeout(10000), // 10 second timeout
        catchError((error) => {
          return of(null); // Return null to handle gracefully
        })
      )
      .subscribe({
        next: (response) => {
          if (response && response.items) {
            const isInitialLoad = this.messages.length === 0;
            const previousCount = this.messageCount || this.messages.length;
            const newMessages = response.items;
            const hasNewMessages = newMessages.length > previousCount;
            
            this.messages = newMessages;
            this.messageCount = this.messages.length;
            
            this.checkConsecutiveUserMessages();
            
            // Only auto-scroll on initial load or when new messages are detected
            if (isInitialLoad || hasNewMessages) {
              this.scrollToBottomForNewMessage();
            }
          }
          
          this.loadingMessages = false;
          this.cdr.detectChanges();
        },
        error: (error) => {
          this.loadingMessages = false;
          this.cdr.detectChanges();
        }
      });
  }


onFileSelected(event: any) {
  const input = event.target as HTMLInputElement;
  if (input.files?.length) {
    const file = input.files[0];
    const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf'];
    const maxSize = 5 * 1024 * 1024; // 5MB

    if (!allowedTypes.includes(file.type)) {
      input.value = ''; 
      return;
    }

    if (file.size > maxSize) {
      input.value = '';
      return;
    }

    this.selectedFile = file;
  }
}

clearFile() {
  this.selectedFile = null;
}

async sendMessage() {
  if ((!this.messageText?.trim() && !this.selectedFile) || this.sendingMessage) return;
  if (!this.issueDetails?.id || !this.userProfile) return;

  // Check if user can send message
  if (!this.canSendMessage) {
    this.showLimitMessage = true;
    setTimeout(() => {
      this.showLimitMessage = false;
    }, 5000);
    return;
  }

  const createMessage: CreateChatMessage = {
    userIssueId: this.issueDetails.id,
    message: this.messageText?.trim() || undefined,
    senderType: 'USER',
    senderId: this.userProfile.user_data.user_id,
    senderName: this.userProfile.user_data.name,
    attachmentFile: this.selectedFile || undefined
  };

  this.sendingMessage = true;

  try {
    // If message has attachment, must send via API (files need multipart/form-data)
    // Otherwise, send through SignalR hub for real-time communication
    if (this.selectedFile) {
      // Send via API for file uploads
      this.bookingApiService.sendChatMessage(createMessage).subscribe({
        next: async (response) => {
          if (response) {
            // Clear variables
            this.messageText = '';
            this.newMessage = '';
            this.selectedFile = null;

            // Broadcast the saved message via SignalR if connected
            if (this.isSignalRConnected) {
              await this.signalRService.broadcastNewMessage(response.data, this.issueDetails.id.toString());
            } else {
              // If SignalR is not connected, add message directly
              this.messages.push(response.data);
              this.messageCount = this.messages.length;
              this.checkConsecutiveUserMessages();
              this.scrollToBottomForNewMessage();
            }
          }
          this.sendingMessage = false;
        },
        error: (error) => {
          this.sendingMessage = false;
        }
      });
    } else if (this.isSignalRConnected) {
      // Send text-only message through SignalR hub (hub will call API and broadcast)
      // Note: Using PascalCase for C# backend compatibility
      const messageForHub = {
        UserIssueId: createMessage.userIssueId,
        Message: createMessage.message,
        SenderType: createMessage.senderType,
        SenderId: createMessage.senderId,
        SenderName: createMessage.senderName
      };

      const savedMessage = await this.signalRService.sendMessage(messageForHub);

      // Fix userIssueId if backend returns 0
      if (savedMessage && savedMessage.userIssueId === 0) {
        savedMessage.userIssueId = createMessage.userIssueId;
      }

      // Add the saved message to the UI immediately (avoid duplicates)
      if (savedMessage) {
        const messageExists = this.messages.some(m => m.id === savedMessage.id);
        if (!messageExists) {
          this.messages.push(savedMessage);
          this.messageCount = this.messages.length;
          this.checkConsecutiveUserMessages();
          this.cdr.detectChanges();
          this.scrollToBottomForNewMessage();
        }
      }

      // Clear variables after successful send
      this.messageText = '';
      this.newMessage = '';
      this.sendingMessage = false;
    } else {
      // Fallback: If SignalR is not connected, send directly via API
      this.bookingApiService.sendChatMessage(createMessage).subscribe({
        next: (response) => {
          if (response) {
            // Clear variables
            this.messageText = '';
            this.newMessage = '';
            this.selectedFile = null;

            // Add message directly since SignalR is not available
            this.messages.push(response.data);
            this.messageCount = this.messages.length;
            this.checkConsecutiveUserMessages();
            this.scrollToBottomForNewMessage();
          }
          this.sendingMessage = false;
        },
        error: (error) => {
          this.sendingMessage = false;
        }
      });
    }
  } catch (error) {
    // Fallback to API if hub fails
    this.bookingApiService.sendChatMessage(createMessage).subscribe({
      next: (response) => {
        if (response) {
          this.messageText = '';
          this.newMessage = '';
          this.selectedFile = null;

          this.messages.push(response.data);
          this.messageCount = this.messages.length;
          this.checkConsecutiveUserMessages();
          this.scrollToBottomForNewMessage();
        }
        this.sendingMessage = false;
      },
      error: (error) => {
        this.sendingMessage = false;
      }
    });
  }
}
  fetchBookingData() {
    this.loading = true;
    this.bookingApiService.getUserDetailbyBookingId(this.bookingId).subscribe({
      next: (issue) => {
        if (issue) {
          this.issueDetails = issue;
          this.issueDetails.status = this.updateStatus(issue.status);
          this.loadMessages(); // Load messages after issue details are loaded
          this.initializeSignalR(); // Initialize SignalR connection
        }
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
      },
    });
  }

  copySuccess = false; // Tracks whether the copy operation was successful

  copyToClipboard(value: string | undefined): void {
    if (value) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard
          .writeText(value.toString())
          .then(() => {
            this.showCopyFeedback();
          })
          .catch((err) => {});
      } else {
        // Fallback for older browsers
        this.fallbackCopyTextToClipboard(value.toString());
      }
    }
  }

  private fallbackCopyTextToClipboard(value: string): void {
    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.style.position = 'fixed'; // Prevent scrolling to bottom
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
      this.showCopyFeedback();
    } catch (err) {
    } finally {
      document.body.removeChild(textarea);
    }
  }

  private updateStatus(status: string): string
  {
    switch (status) {
      case 'Resolved':
        return 'Resolved';
      default:
        return 'Open';
    }
  }

  private showCopyFeedback(): void {
    this.copySuccess = true;
    setTimeout(() => {
      this.copySuccess = false;
    }, 2000); // Feedback lasts for 2 seconds
  }

  getStatusColor(status: string): string {
    switch (status) {
      case 'Pending':
        return 'bg-[#FDA71229] font-inter font-bold text-orange-700 px-3 py-1 rounded-lg min-w-[120px] text-center';
      case 'Resolved':
        return 'bg-[#12B76A29] font-inter font-bold text-green-800 px-3 py-1 rounded-lg min-w-[120px] text-center';
      default:
        return 'bg-gray-300 text-gray-700 px-3 py-1 rounded-lg min-w-[120px] text-center';
    }
  }

  downloadAttachment(messageId: number, fileName: string): void {
    if (!messageId) return;
    
    this.bookingApiService.downloadChatAttachment(messageId).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName || 'attachment';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
      },
      error: (error) => {
      }
    });
  }

  checkConsecutiveUserMessages(): void {
    this.consecutiveUserMessages = 0;
    
    // Count consecutive user messages from the end
    for (let i = this.messages.length - 1; i >= 0; i--) {
      if (this.messages[i].senderType === 'USER') {
        this.consecutiveUserMessages++;
      } else {
        break; // Stop at first non-user message
      }
    }
    
    // Update canSendMessage based on consecutive count
    this.canSendMessage = this.consecutiveUserMessages < 2;
  }

  scrollToBottom(): void {
    setTimeout(() => {
      const chatContainer = document.getElementById('chat-messages');
      if (chatContainer) {
        chatContainer.scrollTop = chatContainer.scrollHeight;
      }
    }, 100);
  }

  scrollToBottomForNewMessage(): void {
    setTimeout(() => {
      const chatContainer = document.getElementById('chat-messages');
      if (chatContainer) {
        const isScrolledToBottom = chatContainer.scrollHeight - chatContainer.scrollTop === chatContainer.clientHeight;
        const isNearBottom = chatContainer.scrollHeight - chatContainer.scrollTop - chatContainer.clientHeight < 100;
        
        // Only auto-scroll if user was already at bottom or very close to bottom
        if (isScrolledToBottom || isNearBottom || this.shouldAutoScroll) {
          chatContainer.scrollTop = chatContainer.scrollHeight;
        }
      }
    }, 100);
  }

  setupScrollListener(): void {
    setTimeout(() => {
      const chatContainer = document.getElementById('chat-messages');
      if (chatContainer) {
        chatContainer.addEventListener('scroll', () => {
          const isScrolledToBottom = chatContainer.scrollHeight - chatContainer.scrollTop === chatContainer.clientHeight;
          const isNearBottom = chatContainer.scrollHeight - chatContainer.scrollTop - chatContainer.clientHeight < 50;
          
          // Update auto-scroll preference based on user's scroll position
          this.shouldAutoScroll = isScrolledToBottom || isNearBottom;
        });
      }
    }, 500); // Delay to ensure the DOM is ready
  }

  initializeSignalR(): void {
    if (!this.issueDetails?.id) {
      return;
    }

    this.signalRInitialized = true;

    // Subscribe to incoming messages first
    const messageSubscription = this.signalRService.messageReceived$.subscribe(message => {
      // Check if message already exists to avoid duplicates
      const messageExists = this.messages.some(m => m.id === message.id);
      if (!messageExists) {
        this.messages.push(message);
        this.messageCount = this.messages.length;
        this.checkConsecutiveUserMessages();
        this.cdr.detectChanges();
        this.scrollToBottomForNewMessage();
      }
    });

    this.signalRSubscriptions.push(messageSubscription);

    // Subscribe to connection state changes
    const connectionSubscription = this.signalRService.connectionState$.subscribe(state => {
      const wasConnected = this.isSignalRConnected;
      this.isSignalRConnected = this.signalRService.isConnected;

      if (this.signalRInitialized) {
        if (this.isSignalRConnected && !wasConnected) {
          this.stopMessageRefreshFallback();
          // Only refresh messages on reconnect, not on initial connection
          // (initial load already called loadMessages())
          if (!this.isInitialConnection) {
            this.loadMessages();
          }
          this.isInitialConnection = false;
        } else if (!this.isSignalRConnected && wasConnected) {
          this.startMessageRefreshFallback();
        }
      }

      this.cdr.detectChanges();
    });

    this.signalRSubscriptions.push(connectionSubscription);

    // Start SignalR connection
    this.signalRService.startConnection(this.issueDetails.id)
      .then(() => {
        this.stopMessageRefreshFallback();
      })
      .catch(error => {
        // SignalR failed - app will work without real-time updates
        this.startMessageRefreshFallback();
      });
  }

  startMessageRefreshFallback(): void {
    // Remove automatic polling - messages should only load when needed
    // SignalR handles real-time updates, no need for interval polling
  }

  stopMessageRefreshFallback(): void {
    // No interval to stop since we removed polling
  }

  autoResize(event: any): void {
    const textarea = event.target;
    textarea.style.height = 'auto';
    textarea.style.height = textarea.scrollHeight + 'px';
  }

  onMessageKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  ngOnDestroy(): void {
    // Clean up subscriptions
    this.signalRSubscriptions.forEach(sub => sub.unsubscribe());

    // Reset SignalR state
    this.signalRInitialized = false;
    this.isSignalRConnected = false;
    this.isInitialConnection = true;

    // Stop SignalR connection
    this.signalRService.stopConnection();
  }
}
//   issueDetails = {
//     issueId: '#459867459',
//     status: 'Resolved',
//     created: '25 Sep, 2025',
//     lastActivity: '29 Sep, 2025',
//     comments: [
//       {
//         userName: 'User Name',
//         date: '24 Jan 2025 7:25',
//         comment: `One of the most frustrating issues for users is completing payment successfully but not receiving the ticket. This issue can arise from a glitch in the payment gateway or a delay in the ticket generation process. Users are left in uncertainty, unsure if the transaction was processed or if the ticket was lost.

// This often results in a poor customer experience, as users must reach out to customer support, which can be time-consuming and inconvenient. In many cases, the absence of real-time status updates or a confirmation message makes the situation worse, leading users to believe their purchase failed. Providing a clear solution, such as automatic refunds or a reissue of tickets, is essential to mitigate the impact of this issue.`,
//       },
//       {
//         userName: 'ETP Admin',
//         date: '25 Jan 2025 7:25',
//         comment: `One of the most frustrating issues for users is completing payment successfully but not receiving the ticket. This issue can arise from a glitch in the payment gateway or a delay in the ticket generation process. Users are left in uncertainty, unsure if the transaction was processed or if the ticket was lost.

// This often results in a poor customer experience, as users must reach out to customer support, which can be time-consuming and inconvenient. In many cases, the absence of real-time status updates or a confirmation message makes the situation worse, leading users to believe their purchase failed. Providing a clear solution, such as automatic refunds or a reissue of tickets, is essential to mitigate the impact of this issue.`,
//       },
//     ],
//   };
// }
