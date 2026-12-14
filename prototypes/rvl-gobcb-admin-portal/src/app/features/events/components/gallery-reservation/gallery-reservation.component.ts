import { ChangeDetectorRef, Component, input, Input, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MessageService, TreeNode } from 'primeng/api';
import { EventService } from '../../services/event.service';
import { saveAs } from 'file-saver';
import { AbstractControl, FormBuilder, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { HttpEventType, HttpHeaders } from '@angular/common/http';
import JSZip from 'jszip';

import { LoaderService } from '../../../../core/services/loader.service';
import { environment } from '../../../../../environments/environment';
import { ProgramService } from '../../../../core/services/program.service';
import { CognitoService } from '../../../../core/services/cognito.service';
import { ReservationCategory } from '../../models/event.model';
import { TicketLayoutService } from '../../../ticket-layout-management/services/ticket-layout.service';

@Component({
  selector: 'app-gallery-reservation',
  standalone: false,
  templateUrl: './gallery-reservation.component.html',
  styleUrl: './gallery-reservation.component.scss',
})
export class GalleryReservationComponent {
  private readonly destroyRef = inject(DestroyRef);
  @Input() eventId: number = 0;
  @Input() eventName: any = null;
  @Input() eventStringId: string = '';
  levelId: number = 0;
  galleryData!: TreeNode[];
  isTicketListVisible: boolean = false;
  isTicketSendVisible: boolean = false;
  isReservationListVisible: boolean = false;
  ticketSendForm: FormGroup;
  ticketIdList: any = [];
  ticketIdDownloadList: any = [];
  filteredTicketIdList: any = [];
  galleryDescription: any;
  isloading: boolean = true;
  selectedTicketNumbers: string[] = [];
  distinctActions: any;
  selectedActions: any = [];
  storeData: any;
  ticketRequested: number[] = [];
  validationErrors: string[] = [];
  selectedTicketType: string[] = [];
  enteredSeatsForGeneration: string[] = [];
  reservationList: any;
  generatePayload: any;
  reservationDropdownList: any;
  selectedRef: string = '';
  selectedTickets: any;
  ticketGeneratedCount: number = 0;
  ticketRequestedCount: number = 0;
  isMergeTicketDialogVisible: boolean = false;
  generateToken: string = '';
  reservationId: string = '';
  isDownloading: boolean = false;
  isDownloadingMerge: boolean = false;
  isDownloadingIndividual: boolean = false;
  isDownloadingZip: boolean = false;
  isDownloadingInView: boolean = false;
  isDownloadingBackPage: boolean = false;
  downloadProgress = 0;
  lastProgressMessage: any;
  selectedProgramId: number = 0;
  isTicketOperator: boolean = false;
  progress = 0;
  numberOfFile = 0;
  // Download state management properties
  public activeZipDownload: { id: string; timestamp: number } | null = null;
  private downloadAbortController: AbortController | null = null;
  public activeMergedDownload: { id: string; timestamp: number } | null = null;
  private mergedDownloadAbortController: AbortController | null = null;
  reservationType = ReservationCategory;
  ticketType = [
    { label: 'Complimentary', value: 'Complimentary' },
    { label: 'Partner Sale', value: 'Partner' }
  ]
  reservationCategories = [
    { label: 'Digital Print', value: 'DigitalPrint' },
    { label: 'Printing', value: 'Printing' },
    { label: 'Reserved Only', value: 'ReservedOnly' }
  ];
  constructor(
    private readonly eventService: EventService,
    public readonly messageService: MessageService,
    private readonly fb: FormBuilder,
    private readonly cdr: ChangeDetectorRef,
    private readonly loaderService: LoaderService,
    private readonly programService: ProgramService,
    private readonly cognitoService: CognitoService,
    private readonly ticketLayoutService: TicketLayoutService
  ) {
    this.ticketSendForm = this.fb.group({
      recipient: ['', [Validators.required, this.emailValidator]],
      subject: ['', [Validators.required]],
      body: ['', [Validators.required, this.noWhitespaceValidator, Validators.maxLength(600)]],
    });
  }

  ngOnInit() {
    this.programService.programId$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((id: number) => {
      this.selectedProgramId = id;
    });
    this.cognitoService.getCurrentUserRoles().then((roles: string) => {
      this.isTicketOperator = roles.includes('ticket_operator');
    });
    this.getGalleryData(this.eventId);
    for (let i = 0; i < 10; i++) {
      const id = 'id-' + Math.random().toString(36).substring(2, 9);
      this.ticketIdList.push(id);
    }
  }

  getReservationCategoryLabel(value: string): string {
    const match = this.reservationCategories.find(c => c.value === value);
    return match ? match.label : '-'; // fallback to value if not found
  }
  emailValidator(control: AbstractControl): ValidationErrors | null {
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    const isValid = emailRegex.test(control.value);
    return isValid ? null : { email: true };
  }

  noWhitespaceValidator(control: AbstractControl): ValidationErrors | null {
    const isWhitespace = (control.value || '').trim().length === 0;
    const isValid = !isWhitespace;
    return isValid ? null : { whitespace: true };
  }

  getReservationCategoryValue(value: string): string {
    return ReservationCategory[value as keyof typeof ReservationCategory] ?? '';
  }
  // Calculate rowspan for a gallery
  getGalleryRowSpan(gallery: any): number {
    if (!gallery.children) return 1; // If no children, rowspan is 1
    return gallery.children.reduce((rowSpan: number, block: any) => {
      return rowSpan + (block ? this.getBlockRowSpan(block) : 0);
    }, 0);
  }

  // Calculate rowspan for a block
  getBlockRowSpan(block: any): number {
    if (!block || !block.children) return 1; // If no children, rowspan is 1
    return block.children.length || 1; // Default to 1 if children are empty
  }

  getGalleryData(eventId: number) {
    const isForTicket = true;
    this.eventService.getGalleryData(eventId, isForTicket).subscribe({
      next: (res: any) => {
        this.galleryData = res.body;
        this.isloading = false;
      },
      error: (err: any) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
      },
    });
  }
  onSeatsInputChange(rowIndex: number, reserve: any) {
    const seats = (this.enteredSeatsForGeneration[rowIndex] || '')
      .split(',')
      .map((s: string) => s.trim())
      .filter((s: string) => s);

    const remainingSeats = this.getRemainingSeats(reserve);
    const invalidSeats = seats.filter(s => !remainingSeats.includes(s));

    if (invalidSeats.length > 0) {
      this.validationErrors[rowIndex] = `Invalid or unavailable seat(s): ${invalidSeats.join(', ')}`;
      this.ticketRequested[rowIndex] = 0;
    } else {
      this.validationErrors[rowIndex] = '';
      this.ticketRequested[rowIndex] = seats.length;
    }
  }

  get hasValidationErrorsForGeneration(): boolean {
    return this.validationErrors.some(e => !!e);
  }

  get filteredReserves() {
    return this.reservationList?.filter((reserve: any) => reserve.netReserved > 0 && reserve.reservationCategory !== this.reservationType.ReservedOnly) || [];
  }
  TestTickets(reserve: any) {
    let payload = [{
      id: reserve.id,
      amount: 0,
      hasSeats: reserve.hasSeats,
      seats: [],
      ticketType: reserve.type,
      isTest: true
    }];

    this.eventService.generateTickets(reserve.eventId, payload, reserve.levelId).subscribe({
      next: (res: any) => {
        this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Blank Ticket Generated Successfully' });
        this.ticketRequested = [];
        this.selectedTicketType = [];
        this.fetchSeatReservations(reserve.eventId, this.storeData);
      },
      error: (err: any) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
      },
    });
  }

  DownloadBlankTicket(reserve: any) {
    const fileName = `${this.eventName}_${reserve?.ref}_test.zip`;
    this.messageService.clear('downloadProgress');
    this.messageService.add({
      severity: 'info',
      summary: 'Downloading',
      detail: 'Download in progress...',
      key: 'downloadProgress',
      sticky: true,
    });
    this.eventService.generateSignedToken().subscribe({
      next: (token: string) => {
        this.eventService.downloadTestBlankTickets(reserve?.blankTicketPreviewUrl, reserve?.ref, token).subscribe({
          next: (response: Blob) => {
            if (response instanceof Blob) {
              const file = new Blob([response], { type: 'application/zip' });
              saveAs(file, fileName);
              this.messageService.clear('downloadProgress');
              this.messageService.add({
                severity: 'success',
                summary: 'Download Completed',
                detail: 'Your file has been downloaded!'
              });
            }
          },
          error: (err: any) => {
            this.messageService.clear('downloadProgress');
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err?.error?.title || 'Download failed'
            });
          }
        });
      },
      error: (err: any) => {
        this.messageService.clear('downloadProgress');
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.title || 'Download failed'
        });
      }
    });

  }

  generateTickets(eventId: any, levelId: any = null) {
    if (this.isTicketGenerationValid()) {
      this.eventService.generateTickets(eventId, this.generatePayload, levelId).subscribe({
        next: (res: any) => {
          this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Ticket Generated Successfully' });
          this.ticketRequested = [];
          this.selectedTicketType = [];
          this.fetchSeatReservations(eventId, this.storeData);
        },
        error: (err: any) => {
          this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
        },
      });
    }
    else {
      this.messageService.add({ severity: 'warn', summary: 'Warn', detail: 'Please select valid data.' });
    }
  }

  fetchSeatReservations(eventId: any, data: any = null) {
    this.storeData = data;
    this.isReservationListVisible = true;
    this.ticketRequested = [];
    this.validationErrors = [];
    this.enteredSeatsForGeneration = [];
    this.eventService.fetchSeatReservations(eventId, data.levelId, this.selectedProgramId).subscribe({
      next: (response: any) => {
        // this.reservationList = response.map((reserve: any) => ({
        //   ...reserve,
        //   isDownloading: false,
        //   isMerging: false
        // }))
        this.reservationList = response
          .filter((reserve: any) => reserve.reservationCategory !== 'ReservedOnly')
          .map((reserve: any) => {
            const reservedSeatsArr = (reserve.reservedSeats || '')
              .split(',')
              .map((s: string) => s.trim())
              .filter((s: string) => s);
            const releasedSeatsArr = (reserve.releasedSeats || '')
              .split(',')
              .map((s: string) => s.trim())
              .filter((s: string) => s);
            const actualReservedSeatsArr = reservedSeatsArr.filter((seat: any) => !releasedSeatsArr.includes(seat));
            return {
              ...reserve,
              hasSeats: reservedSeatsArr.length > 0,
              actualReservedSeats: actualReservedSeatsArr,
              isDownloading: false,
              isDownloadingZip: false,
              isMerging: false
            };
          });
        this.selectedTicketType = this.reservationList.map((reserve: { type?: string }) => reserve.type || '');
      },
      error: (err) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
      }
    });
  }
  updateReserveType(rowIndex: number) {
    this.reservationList[rowIndex].type = this.selectedTicketType[rowIndex];
  }

  getSeatReservationsForMergeTicket(eventId: any, data: any = null) {
    this.storeData = data;
    this.isMergeTicketDialogVisible = true;

    this.eventService.getReservedTickets(this.eventId, data.levelId).subscribe({
      next: (response: any) => {
        this.ticketIdDownloadList = Object.entries(response).flatMap(([key, value]) => {
          if (Array.isArray(value)) {
            return value.map((item: any) => ({
              ...item,
              reservationId: Number(key),
            }));
          }
          return [];
        });
      }
    });

    this.eventService.fetchSeatReservations(eventId, data.levelId, this.selectedProgramId).subscribe({
      next: (response: any) => {
        this.reservationList = response
          .filter((reserve: any) => reserve.reservationCategory !== 'ReservedOnly')
          .map((reserve: any) => {
            const reservedSeatsArr = (reserve.reservedSeats || '')
              .split(',')
              .map((s: string) => s.trim())
              .filter((s: string) => s);
            const releasedSeatsArr = (reserve.releasedSeats || '')
              .split(',')
              .map((s: string) => s.trim())
              .filter((s: string) => s);
            const actualReservedSeatsArr = reservedSeatsArr.filter((seat: string) => !releasedSeatsArr.includes(seat));
            return {
              ...reserve,
              actualReservedSeats: actualReservedSeatsArr,
              actualReservedSeatsString: actualReservedSeatsArr.join(', ')
            };
          });
        if (this.isTicketOperator) {
          this.reservationList = this.reservationList.filter(
            (item: { reservationCategory: string }) =>
              item.reservationCategory === this.reservationType.DigitalPrint
          );
        }
      },
      error: (err) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
      }
    });
  }


  submitMergeRequest(reserve: any) {
    this.eventService.submitMergeRequest(reserve.publicId).subscribe({
      next: (response: any) => {
        this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Ticket merge request submitted successfully.' });
        reserve.mergeStatus = 'Merging';
        this.getSeatReservationsForMergeTicket(reserve.eventId, this.storeData);
      },
      error: () => {
        const errorMessage = 'Ticket merge failed. Please try again later.';
        this.messageService.add({ severity: 'error', summary: 'Error', detail: errorMessage });
      }
    });
  }

  submitZipRequest(reserve: any) {
    this.eventService.submitZipRequest(reserve.publicId).subscribe({
      next: (response: any) => {
        this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Zip request submitted successfully.' });
        reserve.zipStatus = 'Zipping';
        this.getSeatReservationsForMergeTicket(reserve.eventId, this.storeData);
      },
      error: (err) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title || 'Zip request failed. Please try again later.' });
      }
    });
  }

  downloadZippedTickets(reserve: any) {
    const requiredCookies = ['CloudFront-Policy', 'CloudFront-Signature', 'CloudFront-Key-Pair-Id'];
    const hasRequiredCookies = requiredCookies.every(cookie =>
      document.cookie.includes(cookie)
    );

    if (!hasRequiredCookies) {
      this.messageService.add({
        severity: 'error',
        summary: 'Authentication Required',
        detail: 'Your session may have expired. Please refresh or re-authenticate to proceed with download.',
      });
      return;
    }

    // Generate unique timestamp for this download session
    const downloadTimestamp = Date.now();

    // Check if same download is already in progress with same timestamp
    if (this.isDownloadingZip &&
      this.activeZipDownload?.id === reserve.publicId &&
      this.activeZipDownload?.timestamp &&
      (downloadTimestamp - this.activeZipDownload.timestamp) < 500) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Download In Progress',
        detail: 'Please wait for the current download to complete.',
      });
      return;
    }

    // Always reset state for new download attempt
    this.cleanupDownload();

    this.activeZipDownload = { id: reserve.publicId, timestamp: downloadTimestamp };
    this.downloadAbortController = new AbortController();
    this.isDownloadingZip = true;

    this.messageService.clear('downloadProgress');
    this.messageService.add({
      severity: 'info',
      summary: 'Downloading',
      detail: 'Initiating zipped ticket downloads...',
      key: 'downloadProgress',
      sticky: true,
    });

    const eventName = this.sanitize(this.eventName);
    const galleryName = this.sanitize(this.storeData.galleryName);
    const blockName = this.sanitize(this.storeData.blockName);
    const levelName = this.sanitize(this.storeData.levelName);

    this.eventService.getZippedTicketNumber(reserve.publicId).subscribe({
      next: (lastIndex) => {
        try {
          const cloudFrontUrl = environment.cloudFront.cloudFrontUrl;
          let downloadCount = 0;
          const totalFiles = lastIndex + 1;
          const currentDownload = { id: reserve.publicId, timestamp: downloadTimestamp };

          const downloadZippedTicket = (index: number) => {
            // Check if this download was cancelled or replaced
            if (!this.activeZipDownload ||
              this.activeZipDownload.timestamp !== currentDownload.timestamp ||
              this.downloadAbortController?.signal.aborted) {
              console.log(`Download cancelled at index ${index}:`, {
                activeZipDownload: this.activeZipDownload,
                currentDownload,
                aborted: this.downloadAbortController?.signal.aborted
              });
              this.cleanupDownload();
              return;
            }

            if (index > lastIndex) {
              this.messageService.clear('downloadProgress');
              this.messageService.add({
                severity: 'success',
                summary: 'Downloads Completed',
                detail: `Successfully downloaded ${downloadCount} zipped ticket files!`
              });
              // Delay cleanup to ensure all downloads are triggered
              setTimeout(() => {
                this.cleanupDownload();
              }, 500);
              return;
            }

            try {
              const fileName = `${reserve.ref}_Individual_Zipped_${index}.zip`;
              const url = `${cloudFrontUrl}/merged/${reserve.publicId}/${fileName}`;
              const link = document.createElement('a');
              link.href = url;
              link.download = fileName;
              link.style.display = 'none';
              link.setAttribute('rel', 'noopener noreferrer');

              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);

              downloadCount++;

              const progress = Math.round(((index + 1) / totalFiles) * 100);
              this.messageService.clear('downloadProgress');
              this.messageService.add({
                severity: 'info',
                summary: 'Downloading',
                detail: `Downloading zipped tickets... ${downloadCount}/${totalFiles} files (${progress}% completed)`,
                key: 'downloadProgress',
                sticky: true,
              });

              setTimeout(() => {
                downloadZippedTicket(index + 1);
              }, 1000); // 1 second delay between downloads

            } catch (error) {
              console.error(`Failed to download zipped ticket ${index}:`, error);
              setTimeout(() => {
                downloadZippedTicket(index + 1);
              }, 1000); // 1 second delay between downloads
            }
          };

          downloadZippedTicket(0);

        } catch (error) {
          console.error('Error in downloadZippedTickets:', error);
          this.messageService.clear('downloadProgress');
          this.messageService.add({
            severity: 'error',
            summary: 'Download Failed',
            detail: 'Failed to initiate zipped ticket downloads'
          });
          this.cleanupDownload();
        }
      },
      error: (error) => {
        console.error('Error getting zipped ticket number:', error);
        this.messageService.clear('downloadProgress');
        this.messageService.add({
          severity: 'error',
          summary: 'Download Failed',
          detail: 'Failed to get ticket information'
        });
        this.cleanupDownload();
      }
    });
  }


  generateTokenForDownload(reserve: any) {
    if (reserve.isDownloading) return;

    reserve.isDownloading = true;
    this.messageService.clear('downloadProgress');
    this.messageService.add({
      severity: 'info',
      summary: 'Downloading',
      detail: 'Download in progress...',
      key: 'downloadProgress',
      sticky: true,
    });
    this.eventService.generateSignedToken().subscribe({
      next: (token: string) => {
        this.eventService.downloadMergeRequestData(reserve.publicId, token).subscribe({
          next: (event) => {
            if (event.type === HttpEventType.DownloadProgress && event.total) {
              this.messageService.clear('downloadProgress');
              this.messageService.add(this.lastProgressMessage);
            }
            else if (event.type === HttpEventType.Response) {
              const blob = event.body;
              const fileURL = window.URL.createObjectURL(blob);
              const a = document.createElement('a');

              a.href = fileURL;
              a.download = `${this.eventName}.zip`;
              document.body.appendChild(a);
              a.click();

              document.body.removeChild(a);
              window.URL.revokeObjectURL(fileURL);
              this.messageService.clear('downloadProgress');

              this.messageService.add({
                severity: 'success',
                summary: 'Download Completed',
                detail: 'Your file has been downloaded!',
              });
            }
          },
          error: () => {
            this.messageService.add({
              severity: 'error',
              summary: 'Download Failed',
              detail: 'An error occurred while downloading.',
              key: 'downloadProgress',
            });
          },
          complete: () => {
            reserve.isDownloading = false;
          }
        });
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Token Error',
          detail: 'Failed to generate token.',
          key: 'downloadProgress',
        });
        reserve.isDownloading = false;
      }
    });
  }


  downloadIndividualTickets(reserve: any) {
    const requiredCookies = ['CloudFront-Policy', 'CloudFront-Signature', 'CloudFront-Key-Pair-Id'];
    const hasRequiredCookies = requiredCookies.every(cookie =>
      document.cookie.includes(cookie)
    );

    if (!hasRequiredCookies) {
      this.messageService.add({
        severity: 'error',
        summary: 'Authentication Required',
        detail: 'Your session may have expired. Please refresh or re-authenticate to proceed with download.',
      });
      return;
    }

    const matchingTickets = this.ticketIdDownloadList.filter((ticket: any) => ticket.reservationId === reserve.id);

    if (matchingTickets.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'No Tickets Found',
        detail: 'No matching tickets available to download.',
      });
      return;
    }

    if (this.isDownloadingIndividual) return;
    this.isDownloadingIndividual = true;

    this.messageService.clear('downloadProgress');
    this.messageService.add({
      severity: 'info',
      summary: 'Download Started',
      detail: `Starting download of ${matchingTickets.length} tickets...`,
      key: 'downloadProgress',
      sticky: true,
    });

    try {
      const cloudFrontUrl = environment.cloudFront.cloudFrontUrl;
      let downloadCount = 0;

      // Sequential download with delay between each file
      const downloadTicket = (index: number) => {
        if (index >= matchingTickets.length) {
          // All downloads completed
          this.messageService.clear('downloadProgress');
          this.messageService.add({
            severity: 'success',
            summary: 'Downloads Completed',
            detail: `Successfully initiated ${downloadCount} downloads!`
          });
          this.isDownloadingIndividual = false;
          return;
        }

        const ticket = matchingTickets[index];
        const fileName = `${ticket.ticketNumber}-${reserve.type}.pdf`;
        const url = `${cloudFrontUrl}/generated/signed/reserved/System/${reserve.publicId}/${fileName}`;

        // Create and trigger download
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        link.style.display = 'none';
        link.setAttribute('rel', 'noopener noreferrer');

        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        downloadCount++;

        // Update progress message
        this.messageService.clear('downloadProgress');
        this.messageService.add({
          severity: 'info',
          summary: 'Download Progress',
          detail: `Downloaded ${downloadCount} of ${matchingTickets.length} tickets...`,
          key: 'downloadProgress',
          sticky: true,
        });

        // Schedule next download with delay (adjust delay as needed)
        setTimeout(() => {
          downloadTicket(index + 1);
        }, 1000); // 1 second delay between downloads
      };

      // Start the sequential download process
      downloadTicket(0);

    } catch (error) {
      this.messageService.clear('downloadProgress');
      this.messageService.add({
        severity: 'error',
        summary: 'Download Failed',
        detail: 'Failed to initiate downloads'
      });
      this.isDownloadingIndividual = false;
    }
  }

  downloadMergedTickets(reserve: any) {
    const requiredCookies = ['CloudFront-Policy', 'CloudFront-Signature', 'CloudFront-Key-Pair-Id'];
    const hasRequiredCookies = requiredCookies.every(cookie =>
      document.cookie.includes(cookie)
    );

    if (!hasRequiredCookies) {
      this.messageService.add({
        severity: 'error',
        summary: 'Authentication Required',
        detail: 'Your session may have expired. Please refresh or re-authenticate to proceed with download.',
      });
      return;
    }

    // Generate unique timestamp for this download session
    const downloadTimestamp = Date.now();

    // Check if same download is already in progress with same timestamp
    if (this.isDownloadingMerge &&
      this.activeMergedDownload?.id === reserve.publicId &&
      this.activeMergedDownload?.timestamp &&
      (downloadTimestamp - this.activeMergedDownload.timestamp) < 500) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Download In Progress',
        detail: 'Please wait for the current download to complete.',
      });
      return;
    }

    // Always reset state for new download attempt
    this.cleanupMergedDownload();

    this.activeMergedDownload = { id: reserve.publicId, timestamp: downloadTimestamp };
    this.mergedDownloadAbortController = new AbortController();
    this.isDownloadingMerge = true;

    this.messageService.clear('downloadProgress');
    this.messageService.add({
      severity: 'info',
      summary: 'Downloading',
      detail: 'Initiating merged ticket downloads...',
      key: 'downloadProgress',
      sticky: true,
    });

    const eventName = this.sanitize(this.eventName);
    const galleryName = this.sanitize(this.storeData.galleryName);
    const blockName = this.sanitize(this.storeData.blockName);
    const levelName = this.sanitize(this.storeData.levelName);

    this.eventService.getMergeTicketNumber(reserve.publicId).subscribe({
      next: (lastIndex) => {
        try {
          const cloudFrontUrl = environment.cloudFront.cloudFrontUrl;
          let downloadCount = 0;
          const totalFiles = lastIndex + 1;
          const currentDownload = { id: reserve.publicId, timestamp: downloadTimestamp };

          // Sequential download function
          const downloadMergedTicket = (index: number) => {
            // Check if this download was cancelled or replaced
            if (!this.activeMergedDownload ||
              this.activeMergedDownload.timestamp !== currentDownload.timestamp ||
              this.mergedDownloadAbortController?.signal.aborted) {
              console.log(`Merged download cancelled at index ${index}:`, {
                activeMergedDownload: this.activeMergedDownload,
                currentDownload,
                aborted: this.mergedDownloadAbortController?.signal.aborted
              });
              this.cleanupMergedDownload();
              return;
            }

            if (index > lastIndex) {
              // All downloads completed
              this.messageService.clear('downloadProgress');
              this.messageService.add({
                severity: 'success',
                summary: 'Downloads Completed',
                detail: `Successfully downloaded ${downloadCount} merged ticket files!`
              });
              // Delay cleanup to ensure all downloads are triggered
              setTimeout(() => {
                this.cleanupMergedDownload();
              }, 500);
              return;
            }

            try {
              const fileName = `${reserve.ref}_Merged_PDF_${index}.pdf`;
              const url = `${cloudFrontUrl}/merged/${reserve.publicId}/${fileName}`;
              const link = document.createElement('a');
              link.href = url;
              link.download = fileName;
              link.style.display = 'none';
              link.setAttribute('rel', 'noopener noreferrer');

              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);

              downloadCount++;

              // Update progress
              const progress = Math.round(((index + 1) / totalFiles) * 100);
              this.messageService.clear('downloadProgress');
              this.messageService.add({
                severity: 'info',
                summary: 'Downloading',
                detail: `Downloading merged tickets... ${downloadCount}/${totalFiles} files (${progress}% completed)`,
                key: 'downloadProgress',
                sticky: true,
              });

              // Schedule next download with delay
              setTimeout(() => {
                downloadMergedTicket(index + 1);
              }, 1000); // 1 second delay between downloads

            } catch (error) {
              console.error(`Failed to download merged ticket ${index}:`, error);
              // Continue with next file even if one fails
              setTimeout(() => {
                downloadMergedTicket(index + 1);
              }, 1000); // 1 second delay for error retry
            }
          };

          // Start the sequential download process
          downloadMergedTicket(0);

        } catch (error) {
          console.error('Error in downloadMergedTickets:', error);
          this.messageService.clear('downloadProgress');
          this.messageService.add({
            severity: 'error',
            summary: 'Download Failed',
            detail: 'Failed to initiate merged ticket downloads'
          });
          this.cleanupMergedDownload();
        }
      },
      error: (error) => {
        console.error('Error getting merge ticket number:', error);
        this.messageService.clear('downloadProgress');
        this.messageService.add({
          severity: 'error',
          summary: 'Download Failed',
          detail: error?.error?.title || 'Failed to get ticket information'
        });
        this.cleanupMergedDownload();
      }
    });
  }

  downloadTickets(eventId: any, levelId: any = null, data: any = null) {
    if (this.selectedTicketNumbers.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'No tickets selected for download'
      });
      return;
    }

    const requiredCookies = ['CloudFront-Policy', 'CloudFront-Signature', 'CloudFront-Key-Pair-Id'];
    const hasRequiredCookies = requiredCookies.every(cookie =>
      document.cookie.includes(cookie)
    );

    if (!hasRequiredCookies) {
      this.messageService.add({
        severity: 'error',
        summary: 'Authentication Required',
        detail: 'Your session may have expired. Please refresh or re-authenticate to proceed with download.',
      });
      return;
    }

    if (this.isDownloadingInView) return;
    this.isDownloadingInView = true;

    this.messageService.clear('downloadProgress');
    this.messageService.add({
      severity: 'info',
      summary: 'Download Started',
      detail: `Starting download of ${this.selectedTicketNumbers.length} selected tickets...`,
      key: 'downloadProgress',
      sticky: true,
    });

    try {
      const cloudFrontUrl = environment.cloudFront.cloudFrontUrl;
      let downloadCount = 0;
      const totalTickets = this.selectedTicketNumbers.length;

      // Sequential download function for selected tickets
      const downloadSelectedTicket = (index: number) => {
        if (index >= totalTickets) {
          // All downloads completed
          this.messageService.clear('downloadProgress');
          this.messageService.add({
            severity: 'success',
            summary: 'Downloads Completed',
            detail: `Successfully initiated ${downloadCount} ticket downloads!`
          });
          this.isDownloadingInView = false;
          return;
        }

        const ticketNumber = this.selectedTicketNumbers[index];
        const ticketDetails = this.ticketIdList.find((t: any) => t.ticketNumber === ticketNumber);

        if (ticketDetails) {
          const fileName = `${ticketNumber}-${ticketDetails.ticketType}.pdf`;
          const url = `${cloudFrontUrl}/generated/signed/reserved/System/${ticketDetails.bookingOrderPublicId}/${fileName}`;

          // Create and trigger download
          const link = document.createElement('a');
          link.href = url;
          link.download = fileName;
          link.style.display = 'none';
          link.setAttribute('rel', 'noopener noreferrer');

          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);

          downloadCount++;

          // Update progress message
          this.messageService.clear('downloadProgress');
          this.messageService.add({
            severity: 'info',
            summary: 'Download Progress',
            detail: `Downloaded ${downloadCount} of ${totalTickets} selected tickets...`,
            key: 'downloadProgress',
            sticky: true,
          });
        } else {
          console.warn(`Ticket details not found for ticket number: ${ticketNumber}`);
        }

        // Schedule next download with delay
        setTimeout(() => {
          downloadSelectedTicket(index + 1);
        }, 400); // 400ms delay between downloads - good balance for selected tickets
      };

      // Start the sequential download process
      downloadSelectedTicket(0);

    } catch (error) {
      console.error('Error in downloadTickets:', error);
      this.messageService.clear('downloadProgress');
      this.messageService.add({
        severity: 'error',
        summary: 'Download Failed',
        detail: 'Failed to initiate ticket downloads'
      });
      this.isDownloadingInView = false;
    }
  }

  // Method 4: Download Back Page - Pure Browser Download
  downloadBackPageByEventId(eventStringId: string) {
    if (!eventStringId || eventStringId.trim() === '') {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'Event ID cannot be empty.'
      });
      return;
    }

    if (this.isDownloadingBackPage) return;
    this.isDownloadingBackPage = true;

    this.messageService.clear('downloadProgress');
    this.messageService.add({
      severity: 'info',
      summary: 'Download Starting',
      detail: 'Initiating back page download...',
      key: 'downloadProgress',
      sticky: true,
    });

    try {
      // Construct the direct download URL
      const downloadUrl = `${environment.services.admin}/admin/api/v1/ticket-layout/download-backpage/${eventStringId}`;
      const fileName = `BackPage_${this.eventName}.pdf`;

      // Direct download using browser's download manager
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = fileName;
      link.style.display = 'none';
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      this.messageService.clear('downloadProgress');
      this.messageService.add({
        severity: 'success',
        summary: 'Download Started',
        detail: 'Back page PDF download initiated via browser download manager!'
      });

      this.isDownloadingBackPage = false;
    } catch (error) {
      this.messageService.clear('downloadProgress');
      this.messageService.add({
        severity: 'error',
        summary: 'Download Failed',
        detail: 'Failed to initiate download. Please try again.'
      });
      this.isDownloadingBackPage = false;
    }
  }

  downloadTicketBackPage() {
    if (this.isDownloadingBackPage) return;
    this.isDownloadingBackPage = true;

    let venueId: number | null = null;
    if (!venueId) {
      this.eventService.getEventById(this.eventId).subscribe({
        next: (eventDetails: any) => {
          venueId = eventDetails?.venueId;
          if (!venueId) {
            this.messageService.clear('downloadProgress');
            this.messageService.add({
              severity: 'error',
              summary: 'Download Failed',
              detail: 'Venue information not available for this event.'
            });
            this.isDownloadingBackPage = false;
            return;
          }
          this.processTicketLayoutDownload(venueId);
        },
        error: (err: any) => {
          this.messageService.clear('downloadProgress');
          this.messageService.add({
            severity: 'error',
            summary: 'Download Failed',
            detail: 'Failed to get event details.'
          });
          this.isDownloadingBackPage = false;
        }
      });
      return;
    }

    this.processTicketLayoutDownload(venueId);
  }

  private processTicketLayoutDownload(venueId: number) {
    this.ticketLayoutService.getTicketLayoutByVenue(this.selectedProgramId, venueId).subscribe({
      next: (response: any) => {
        if (!response || response.length === 0) {
          this.messageService.clear('downloadProgress');
          this.messageService.add({
            severity: 'error',
            summary: 'Download Failed',
            detail: 'No ticket layout found for this venue.'
          });
          this.isDownloadingBackPage = false;
          return;
        }

        // Check all items in the response to find any available backPageTicketUrl
        let backPageTicketUrl = null;
        for (const item of response) {
          if (item?.backPageTicketUrl) {
            backPageTicketUrl = item.backPageTicketUrl;
            break;
          }
        }

        if (!backPageTicketUrl) {
          this.messageService.clear('downloadProgress');
          this.messageService.add({
            severity: 'error',
            summary: 'Download Failed',
            detail: 'No back page ticket URL available for this venue.'
          });
          this.isDownloadingBackPage = false;
          return;
        }

        try {
          const fileName = `BackPage_${this.eventName}.pdf`;

          const link = document.createElement('a');
          link.href = backPageTicketUrl;
          link.download = fileName;
          link.style.display = 'none';
          link.setAttribute('target', '_blank');
          link.setAttribute('rel', 'noopener noreferrer');

          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);

          this.isDownloadingBackPage = false;
        } catch (error) {
          this.messageService.clear('downloadProgress');
          this.messageService.add({
            severity: 'error',
            summary: 'Download Failed',
            detail: 'Failed to initiate download. Please try again.'
          });
          this.isDownloadingBackPage = false;
        }
      },
      error: (err: any) => {
        this.messageService.clear('downloadProgress');
        this.messageService.add({
          severity: 'error',
          summary: 'Download Failed',
          detail: err?.error?.title || 'Failed to get ticket layout information.'
        });
        this.isDownloadingBackPage = false;
      }
    });
  }

  getFormatedDateTime(): string {
    const now = new Date();

    const year = now.getFullYear();
    const month = (now.getMonth() + 1).toString().padStart(2, '0');
    const day = now.getDate().toString().padStart(2, '0');

    const hours = now.getHours().toString().padStart(2, '0');
    const minutes = now.getMinutes().toString().padStart(2, '0');
    const seconds = now.getSeconds().toString().padStart(2, '0');

    const formattedTime = `${hours}-${minutes}-${seconds}`;
    const formattedDateTime = `${year}-${month}-${day}_${formattedTime}`;

    return formattedDateTime;
  }
  downloadFile(res: any) {
    const blob = new Blob([res], { type: 'application/pdf' });
    const file = new File([blob], `${this.storeData?.galleryName}-${this.storeData?.blockName}-${this.storeData?.levelName}.pdf`, { type: 'application/pdf' });
    saveAs(file);
  }

  isTicketGenerationValid(): boolean {
    let isValid = true;
    this.generatePayload = [];
    for (let i = 0; i < this.reservationList.length; ++i) {
      const reservation = this.reservationList[i];
      const maxAllowedTickets =
        reservation.netReserved -
        (reservation.ticketGeneratedCount + reservation.ticketRequestedCount);
      const reservedSeatsArr = (reservation.reservedSeats || '')
        .split(',')
        .map((s: string) => s.trim())
        .filter((s: string) => s);
      const hasSeats = reservedSeatsArr.length > 0;

      let amount = 0;
      let seats: string[] = [];
      if (hasSeats) {
        seats = (this.enteredSeatsForGeneration[i] || '')
          .split(',')
          .map((s: string) => s.trim())
          .filter((s: string) => s);
        amount = seats.length;
      } else {
        amount = this.ticketRequested[i] || 0;
      }

      if (amount) {
        if (hasSeats) {
          const availableSeats = (reservation.reservedSeats || '')
            .split(',')
            .map((s: string) => s.trim())
            .filter((s: string) => s);
          const invalidSeats = seats.filter(s => !reservedSeatsArr.includes(s));
          if (invalidSeats.length > 0) {
            this.validationErrors[i] = `Invalid or unavailable seat(s): ${invalidSeats.join(', ')}`;
            isValid = false;
            continue;
          }
          if (amount > maxAllowedTickets) {
            this.validationErrors[i] = "You can't generate more tickets than remaining.";
            isValid = false;
            continue;
          }
        } else {
          if (amount > maxAllowedTickets) {
            this.validationErrors[i] = "You can't generate more tickets than remaining.";
            isValid = false;
            continue;
          }
        }

        let payload = {
          id: reservation.id,
          amount: amount,
          hasSeats: hasSeats,
          seats: seats,
          ticketType: this.selectedTicketType[i] ?? '',
          isTest: false
        };
        this.generatePayload.push(payload);
      }

      if (this.ticketRequested[i] > maxAllowedTickets) {
        this.validationErrors[i] = "You can't generate more tickets than remaining.";
        isValid = false;
        continue;
      }
      this.validationErrors[i] = "";
    }
    this.cdr.detectChanges();
    return isValid && this.generatePayload.length > 0;
  }

  getSeatsCount(index: number): number {
    const value = this.enteredSeatsForGeneration?.[index] || '';
    return value
      .split(',')
      .map(s => s.trim())
      .filter(s => s).length;
  }

  getRemainingSeats(reserve: any): string[] {
    //const reserved = (reserve.reservedSeats || '').split(',').map((s: string) => s.trim()).filter((s: string) => s);
    const reserved = (reserve.actualReservedSeats && reserve.actualReservedSeats.length)
      ? reserve.actualReservedSeats
      : (reserve.reservedSeats || '').split(',').map((s: string) => s.trim()).filter((s: string) => s);
    const generated = (reserve.generatedSeats || '').split(',').map((s: string) => s.trim()).filter((s: string) => s);
    const requested = (reserve.requestedSeats || '').split(',').map((s: string) => s.trim()).filter((s: string) => s);

    return reserved.filter((seat: string) => !generated.includes(seat) && !requested.includes(seat));
  }

  openTicketListDialog(data: any) {
    this.storeData = data;
    this.selectedTicketNumbers = [];
    this.selectedActions = [];
    this.selectedRef = '';
    this.selectedTickets = [];
    this.galleryDescription = data?.galleryName + '>' + data?.blockName + '>' + data?.levelName;
    this.ticketGeneratedCount = 0;
    this.ticketRequestedCount = 0;

    this.eventService.getReservedTickets(this.eventId, data.levelId).subscribe({
      next: (response: any) => {
        this.ticketIdList = Object.entries(response).flatMap(([key, value]) => {
          if (Array.isArray(value)) {
            return value.map((item: any) => ({
              ...item,
              reservationId: Number(key),
            }));
          }
          return [];
        });

        this.eventService.fetchSeatReservations(this.eventId, data.levelId, this.selectedProgramId).subscribe({
          next: (response: any) => {
            this.reservationList = response;
            this.reservationDropdownList = this.reservationList.map((item: { ref: string; id: number }) => ({
              label: item.ref,
              value: item.id,
            }));
            this.reservationList.forEach((obj: { ticketGeneratedCount: number; ticketRequestedCount: number; }) => {
              this.ticketGeneratedCount += obj.ticketGeneratedCount || 0;
              this.ticketRequestedCount += obj.ticketRequestedCount || 0;
            });
          },
          error: (err) => {
            this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
          }
        });


        this.filteredTicketIdList = this.ticketIdList;
        this.distinctActions = Array.from(new Set(this.ticketIdList
          .filter((ticket: any) => ticket.action != null)
          .map((ticket: any) => ticket.action)));

        this.distinctActions = this.distinctActions.map((action: any) => ({
          label: this.toTitleCase(action),
          value: action,
        }));

        this.levelId = data.levelId;
        this.isTicketListVisible = true;
      },
      error: (err: any) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
      }
    });
  }

  filterTicketsByAction(action: any) {
    this.selectedTickets = [];
    this.selectedTicketNumbers = [];

    if (this.selectedRef != '' && action.length > 0) {
      this.filteredTicketIdList = this.ticketIdList.filter((ticket: any) => ticket.reservationId == this.selectedRef && this.selectedActions.includes(ticket.action));
    }
    else if (this.selectedRef == '' && action.length > 0) {
      this.filteredTicketIdList = this.ticketIdList.filter((ticket: any) => action.includes(ticket.action));
    }
    else if (this.selectedRef != '' && action.length === 0) {
      this.filteredTicketIdList = this.ticketIdList.filter((ticket: any) => ticket.reservationId == this.selectedRef);
    }
    else {
      this.filteredTicketIdList = this.ticketIdList;
    }
  }

  filterTicketsByReserveId(reserveId: any) {
    this.selectedTickets = [];
    this.selectedTicketNumbers = [];
    this.ticketGeneratedCount = this.reservationList.find((level: any) => level.id === reserveId)?.ticketGeneratedCount ?? 0;
    this.ticketRequestedCount = this.reservationList.find((level: any) => level.id === reserveId)?.ticketRequestedCount ?? 0;

    if (this.selectedActions.length > 0) {
      this.filteredTicketIdList = this.ticketIdList.filter((ticket: any) => ticket.reservationId == reserveId && this.selectedActions.includes(ticket.action));
    }
    else {
      this.filteredTicketIdList = this.ticketIdList.filter((ticket: any) => ticket.reservationId == reserveId);
    }
  }

  openTicketSendView() {
    this.isTicketSendVisible = true;
  }

  sendTicketEmailNotification() {
    if (this.selectedTicketNumbers.length === 0) {
      this.messageService.add({ severity: 'warn', summary: 'Warning', detail: 'No tickets selected for sending' });
      return;
    }

    const recipientEmail = this.ticketSendForm.get('recipient')?.value;
    const subject = this.ticketSendForm.get('subject')?.value;
    const body = this.ticketSendForm.get('body')?.value;

    if (!recipientEmail || !subject || !body) {
      this.messageService.add({ severity: 'warn', summary: 'Warning', detail: 'Please fill in all fields' });
      return;
    }

    this.ticketSendForm.patchValue({ subject: this.ticketSendForm.value.subject?.trim() });
    const payload = {
      ticketNumbers: this.selectedTicketNumbers,
      fileName: `${this.eventName}_${this.selectedTicketNumbers.length}`,
      email: this.ticketSendForm.value
    };

    this.eventService.sendReservedTickets(payload).subscribe({
      next: (res: any) => {
        this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Tickets sent successfully to the recipient' });
        this.resetSelectedTickets();
        this.resetEmailModal();
        this.isTicketListVisible = false;
      },
      error: (err: any) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
      },
    });
  }

  resetEmailModal() {
    this.ticketSendForm.reset();
    this.isTicketSendVisible = false;
  }

  onSelectAll(event: any) {
    this.selectedTicketNumbers = [];
    if (event.checked) {
      this.selectedTicketNumbers = this.filteredTicketIdList.map((ticket: any) => ticket.ticketNumber);
    }
  }
  get isMergeDisabled(): boolean {
    return this.reservationList?.some((reserve: any) =>
      (reserve?.netReserved ?? 0) > (reserve?.ticketGeneratedCount ?? 0)
    ) ?? false;
  }
  get isDownloadDisabled(): boolean {
    return this.reservationList?.some((reserve: any) =>
    (reserve.netReserved > 0 && (((reserve?.netReserved ?? 0) > (reserve?.ticketGeneratedCount ?? 0)) ||
      (reserve?.netReserved ?? 0) === (reserve?.ticketGeneratedCount ?? 0) && reserve.mergeStatus != 'Merged'))
    ) ?? false;
  }
  get isZipDisabled(): boolean {
    return this.reservationList?.some((reserve: any) =>
      (reserve?.netReserved ?? 0) > (reserve?.ticketGeneratedCount ?? 0)
    ) ?? false;
  }
  get isZipDownloadDisabled(): boolean {
    return this.reservationList?.some((reserve: any) =>
    (reserve.netReserved > 0 && (((reserve?.netReserved ?? 0) > (reserve?.ticketGeneratedCount ?? 0)) ||
      (reserve?.netReserved ?? 0) === (reserve?.ticketGeneratedCount ?? 0) && reserve.zipStatus != 'Zipped'))
    ) ?? false;
  }
  onRowSelect(event: any) {
    this.selectedTicketNumbers.push(event?.data?.ticketNumber);
  }

  onRowUnselect(event: any) {
    this.selectedTicketNumbers = this.selectedTicketNumbers.filter(
      (ticketNumber: any) => ticketNumber !== event?.data?.ticketNumber
    );
  }

  resetSelectedTickets(): void {
    this.selectedTicketNumbers = [];
  }

  formatStatus(status: string): string {
    if (!status) return '';

    const emailPattern = /^(Emailed:\s*)(.+@.+\..+)$/i;
    const match = status.match(emailPattern);

    if (match) {
      const prefix = match[1];
      const email = match[2];
      return prefix.charAt(0).toUpperCase() +
        prefix.slice(1).toLowerCase() +
        email.toLowerCase().trim();
    }

    return status.split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ');
  }

  toTitleCase(str: string): string {
    return this.formatStatus(str);
  }

  closeModal() {
    this.isReservationListVisible = false;
    this.ticketRequested = [];
    this.validationErrors = [];
    this.enteredSeatsForGeneration = [];
  }
  sanitize(value: string): string {
    if (!value || !value.trim()) {
      throw new Error("Value cannot be null or whitespace.");
    }
    const result = value.replace(/\s+/g, "-").replace(/,+/g, "-");
    const invalidChars = /[<>:"/\\|?*\x00-\x1F]/g;
    return result.replace(invalidChars, "");
  }

  // Helper method to cancel current download
  private cancelCurrentDownload(): void {
    if (this.downloadAbortController) {
      this.downloadAbortController.abort();
      this.downloadAbortController = null;
    }
  }

  // Helper method to cleanup after download
  private cleanupDownload(): void {
    this.activeZipDownload = null;
    this.downloadAbortController = null;
    this.isDownloadingZip = false;
  }

  // Helper method to cancel current merged download
  private cancelCurrentMergedDownload(): void {
    if (this.mergedDownloadAbortController) {
      this.mergedDownloadAbortController.abort();
      this.mergedDownloadAbortController = null;
    }
  }

  // Helper method to cleanup after merged download
  private cleanupMergedDownload(): void {
    this.activeMergedDownload = null;
    this.mergedDownloadAbortController = null;
    this.isDownloadingMerge = false;
  }

  ngOnDestroy(): void {
    this.cancelCurrentDownload();
    this.cancelCurrentMergedDownload();
  }

}
