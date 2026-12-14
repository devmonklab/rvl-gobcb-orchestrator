import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from 'environments/environment';
import { catchError, firstValueFrom, Observable, of, tap, throwError, share } from 'rxjs';
import {
  BookedTickets,
  TicketHolderInfo,
} from '@modules/featured/tickets/models/booked-tickets';
import { TicketPurchase } from '@modules/featured/tickets/models/ticket-purchase';
import {
  CreateReportIssue,
  ReportIssue,
} from '@modules/featured/Issues/models/report-issue';
import {
  ChatMessage,
  CreateChatMessage,
  ChatMessageResponse,
  ChatMessagesListResponse,
} from '@modules/featured/Issues/models/chat-message';

@Injectable({
  providedIn: 'root',
})
export class BookingApiService {
  private readonly bookingBaseUrl = `${environment.services.bookings}/booking/api/v1`;
  private readonly ticketBaseUrl = `${environment.services.tickets}/ticketing/api/v1`;
  private readonly adminBaseUrl = `${environment.services.tickets}/admin/api/v1`;
  private readonly userIssueBaseUrl = `${environment.services.userissue}/userissue/api/v1/user-issue`;
  private readonly httpClient: HttpClient = inject(HttpClient);

  private chatMessagesRequests = new Map<number, Observable<ChatMessagesListResponse>>();

  ticketPurchase(ticketPurchase: TicketPurchase): Observable<any> {
    return this.httpClient.post<any>(
      `${this.bookingBaseUrl}/user-booking-order`,
      ticketPurchase
    );
  }

  getAllbookings(
    page: number,
    pageSize: number,
    sortOrder: string
  ): Observable<any> {
    return this.httpClient.get<any>(
      `${this.bookingBaseUrl}/user-booking-order/list?page=${page}&pageSize=${pageSize}&sortOrder=${sortOrder}`
    );
  }

  checkGeneratedStatus(bookingId: string): Observable<boolean> {
    return this.httpClient.get<boolean>(
      `${this.bookingBaseUrl}/user-booking-order/check-generated-status?id=${bookingId}`
    );
  }

  getBookedTicketsById(id: string): Observable<BookedTickets> {
    //return this.httpClient.get<BookedTickets>(`${this.bookingBaseUrl}/user-booking-order/${id}`);
    return this.httpClient.get<BookedTickets>(
      `${this.ticketBaseUrl}/booking-order-ticket/details?publicId=${id}`
    );
  }

  applyPromoCode(promoCode: string, programId: number, eventId: string, galleryId: number): Observable<any> {
    const url = `${this.bookingBaseUrl}/user-booking-order/apply-promo-code`;
    const payload = {
      promoCode,
      programId,
      eventId,
      galleryId
    };

    return this.httpClient.post<any>(url, payload).pipe();
  }

  getDiscount(programId: number, eventId: string, galleryId: number): Observable<any> {
    const url = `${this.adminBaseUrl}/discount/program/${programId}/${eventId}/${galleryId}`;
    return this.httpClient.get<any>(url).pipe(
      catchError((error: HttpErrorResponse) => {
        return throwError(() => new Error('Failed to fetch discount'));
      })
    );
  }

  updateTicketHoldersInfo(
    ticketHolder: TicketHolderInfo
  ): Observable<TicketHolderInfo> {
    return this.httpClient.patch<TicketHolderInfo>(
      `${this.ticketBaseUrl}/booking-order-ticket`,
      ticketHolder
    );
  }

  requestTicketsById(id: string): Observable<BookedTickets> {
    return this.httpClient.patch<BookedTickets>(
      `${this.ticketBaseUrl}/booking-order-ticket/generate-request/${id}`,
      null
    );
  }

  downloadTicketByTicketNumber(ticketNumber: string): Observable<any> {
    return this.httpClient.get<any>(
      `${this.ticketBaseUrl}/booking-order-ticket/download?ticketNumber=${ticketNumber}`, {
      responseType: 'blob' as 'json'
    });
  }

  downloadAllTicketsByBookingId(bookingId: string): Observable<any> {
    return this.httpClient.get<any>(`${this.ticketBaseUrl}/booking-order-ticket/download-all/${bookingId}`,{
      responseType: 'blob' as 'json'
    })
  }

  // shareTicketByTicketNumber(ticketNumber: string): Observable<any> {
  //   debugger
  //   let data =  this.httpClient.get<any>(
  //     `${this.ticketBaseUrl}/booking-order-ticket/share?ticketNumber=${ticketNumber}`).pipe(
  //       tap(res =>
  //         {
  //           {
  //             debugger
  //           }
  //         }
  //       )
  //     );
  //     return data;

  // }

  shareTicketByTicketNumber(ticketNumber: string): Observable<any> {

    return this.httpClient.get<any>(
      `${this.ticketBaseUrl}/booking-order-ticket/share?ticketNumber=${ticketNumber}`, {
      responseType: 'text' as 'json'
    });
  }

  getGalleryInformation(eventId: number, levelId: number): Observable<any> {
    return this.httpClient.get<any>(
      `${this.adminBaseUrl}/eventsVenueDetails/get-level/${eventId}/${levelId}`
    );
  }

  createReportIssue(reportIssue: CreateReportIssue): Observable<any> {
    return this.httpClient.post<any>(
      this.userIssueBaseUrl,
      reportIssue
    );
  }

  getReportIssueByUserId(userId: string): Observable<ReportIssue[]> {
    return this.httpClient.get<ReportIssue[]>(
      `${this.userIssueBaseUrl}/user/${userId}`
    );
  }

  getUserBookingOrderId(bookingId: string): Observable<any> {
    //return this.httpClient.get<BookedTickets>(`${this.bookingBaseUrl}/user-booking-order/${id}`);
    return this.httpClient.get<any>(
      `${this.bookingBaseUrl}/user-booking-order/${bookingId}`
    );
  }

  getUserDetailbyBookingId(bookingId: string): Observable<any> {
    return this.httpClient.get<any>(
      `${this.userIssueBaseUrl}/user-detail/${bookingId}`
    );
  }

  downloadInvoice(publicId: string): Observable<any> {
    return this.httpClient.get<any>(
      `${this.ticketBaseUrl}/booking-order-ticket/download-invoice/${publicId}`, {
      responseType: 'blob' as 'json'
    });
  }

  getAvailableSeats(eventId: string, galleryId: number, blockId: number, levelId: number): Observable<any> {
    const url = `${this.bookingBaseUrl}/capacity/level-user-portal-seats?eventId=${eventId}&galleryId=${galleryId}&blockId=${blockId}&levelId=${levelId}`;
    return this.httpClient.get<any>(url).pipe(
      catchError((error: HttpErrorResponse) => {
        return throwError(() => new Error('Failed to fetch available seats'));
      })
    );
  }

  // Chat message endpoints
  getChatMessages(issueId: number, forceRefresh: boolean = false): Observable<ChatMessagesListResponse> {
    // If there's already an ongoing request for this issue and no force refresh, return it
    if (!forceRefresh && this.chatMessagesRequests.has(issueId)) {
      return this.chatMessagesRequests.get(issueId)!;
    }

    const request$ = this.httpClient.get<ChatMessagesListResponse>(
      `${this.userIssueBaseUrl}-chat/${issueId}/messages`
    ).pipe(
      tap({
        next: () => {
          // Remove from active requests when completed
          this.chatMessagesRequests.delete(issueId);
        },
        error: () => {
          // Remove from active requests on error
          this.chatMessagesRequests.delete(issueId);
        }
      }),
      share()
    );

    // Store the request while it's active
    this.chatMessagesRequests.set(issueId, request$);
    return request$;
  }

  sendChatMessage(createMessage: CreateChatMessage): Observable<ChatMessageResponse> {
    const formData = new FormData();
    formData.append('UserIssueId', createMessage.userIssueId.toString());
    formData.append('SenderType', createMessage.senderType);
    
    if (createMessage.message) {
      formData.append('Message', createMessage.message);
    }
    
    if (createMessage.senderId) {
      formData.append('SenderId', createMessage.senderId);
    }
    
    if (createMessage.senderName) {
      formData.append('SenderName', createMessage.senderName);
    }
    
    if (createMessage.attachmentFile) {
      formData.append('AttachmentFile', createMessage.attachmentFile);
    }

    return this.httpClient.post<ChatMessageResponse>(
      `${this.userIssueBaseUrl}-chat/send`,
      formData
    ).pipe(
      tap(() => {
        // Clear any ongoing request for this issue to force refresh on next call
        this.chatMessagesRequests.delete(createMessage.userIssueId);
      })
    );
  }

  downloadChatAttachment(messageId: number): Observable<Blob> {
    return this.httpClient.get(
      `${this.userIssueBaseUrl}-chat/message/${messageId}/attachment/download`,
      {
        responseType: 'blob'
      }
    );
  }

  syncOrderToOneId(orderId: string): Observable<any> {
    return this.httpClient.post<any>(
      `${this.ticketBaseUrl}/booking-order-ticket/sync-order-to-oneid/${orderId}`,
      null
    );
  }

  clearChatMessagesCache(issueId?: number): void {
    if (issueId) {
      this.chatMessagesRequests.delete(issueId);
    } else {
      this.chatMessagesRequests.clear();
    }
  }
  
}
