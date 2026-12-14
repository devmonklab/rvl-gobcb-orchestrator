import { ChangeDetectorRef, Component, inject, TemplateRef, ViewChild } from '@angular/core';
import { SafeHtml } from '@angular/platform-browser';
import { SvgRenderService } from '@modules/shared/services/svg-render.service';

import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import {
  BlockLevel,
  GalleryBlock,
  VenueDetails,
  VenueGallery,
} from '../../models/venue-details';
import { CompletePaymentModalComponent } from '../../components/complete-payment-modal/complete-payment-modal.component';
import { TicketPurchase } from '../../models/ticket-purchase';
import { AvailableTicketTypeEnum, EventDiscountType, PromoAppliedToType, PromoDiscountType } from '@modules/core/enums/Enums';
import { UserProfile } from '@modules/core/models/user-profile';
import { IdentityStoreService } from '@modules/core/modules/identity/store/identity-store.service';
import { BookingApiService } from '@modules/core/services/api/booking-api.service';
import { HttpErrorResponse } from '@angular/common/http';
import { TranslateService } from '@ngx-translate/core';

@Component({
  selector: 'app-stadium-seat-page',
  templateUrl: './stadium-seat-page.component.html',
  styleUrls: ['./stadium-seat-page.component.scss'],
  standalone: false,
})
export class StadiumSeatPageComponent {
  promoCode: string = '';
  promoDiscountAmount: number = 0;
  promoAmount: number = 0;
  promoDiscountType: string = '';
  promoDiscountAppliedTo: string = '';
  promoApplied: boolean = false;
  promoDiscountTypeEnum = PromoDiscountType;

  eventDiscountAmount: number = 0;
  eventDiscountType: string = '';
  eventDiscountTypeEnum = EventDiscountType;
  @ViewChild('seatSelectionDialog') seatSelectionDialog!: TemplateRef<any>;
  selectedSeats: string[] = [];
  selectedGallery: VenueGallery;
  selectedBlock: GalleryBlock;
  selectedLevel: BlockLevel;
  bookedUserDetails: Array<{ userName: string; phoneNumber: string }> = [];
  ticketHolderNames: string[] = [];
  ticketHolderPhones: string[] = [];
  promoCodeSuggestions: string[] = [];
  venueDetails!: VenueDetails;
  userProfile: UserProfile;
  errorMessage: string = '';
  isVatInclusive: boolean = false;
  pricePerSeat: number = 0;
  isSeatMapped: boolean = false;
  availableSeats: Array<{ name: string; available: boolean; selected: boolean }> = [];
  seatSelectionWarningMessage: string = '';
  dialogRef!: MatDialogRef<any>;
  initialSelectedSeats: string[] = [];
  private eventsSubscription: Subscription | undefined;

  private readonly svgRender: SvgRenderService = inject(SvgRenderService);
  private readonly route: ActivatedRoute = inject(ActivatedRoute);
  private readonly dialog: MatDialog = inject(MatDialog);
  private readonly identity: IdentityStoreService = inject(IdentityStoreService);
  private readonly cdr: ChangeDetectorRef = inject(ChangeDetectorRef);
  private readonly bookingService: BookingApiService = inject(BookingApiService);
  private readonly translateService: TranslateService = inject(TranslateService);

  programId: number;
  eventId: string;
  eventLongId: string;
  vat: number = 0;
  availableTicketType = AvailableTicketTypeEnum;
  visible: boolean = false;

  ngOnInit() {
    this.route.data.subscribe(data => {
      const details: VenueDetails | null = data['venueDetails'];
      if (details) {
        this.venueDetails = details;
        this.programId = (details as any).programId;
        this.eventId = this.venueDetails.eventId || ''
        this.eventLongId = this.venueDetails.id ? String(this.venueDetails.id) : '';
        this.visible = true;
        this.isVatInclusive = this.venueDetails.eventSettings?.isVatInclusive;
        this.loadSvg(this.venueDetails.venue.svgFile);
      }
    });

    this.identity.getUserProfile().subscribe(user => this.userProfile = user)

  }

  fetchAvailableSeats(): void {
  const { eventLongId, selectedGallery, selectedBlock, selectedLevel } = this;
  if (!eventLongId || !selectedGallery || !selectedBlock || !selectedLevel) {
    return;
  }
  this.bookingService.getAvailableSeats(this.eventLongId, selectedGallery.id, selectedBlock.id, selectedLevel.id)
    .subscribe({
      next: (response: any) => {
      const totalSeats = this.sortSeats(
        response.total.split(',').filter((s:string) => s.trim() !== '')
      );
      const availableSeatNumbers = new Set(this.sortSeats(
        response.available.split(',').filter((s:string) => s.trim() !== '')
      ));

      this.availableSeats = totalSeats.map((seat:any) => ({
        name: seat,
        available: availableSeatNumbers.has(seat),
        selected: false
      }));
      if (this.selectedNumber > 0) {
          this.assignRandomSeats();
        }
      },
      error: (error: HttpErrorResponse) => {
      }
    });
  }

   sortSeats(seats: string[]): string[] {
    return seats.sort((a, b) => {
      // Extract letter part (can be one or more letters)
      const letterA = a.match(/^[A-Za-z]+/)?.[0] || '';
      const letterB = b.match(/^[A-Za-z]+/)?.[0] || '';
      
      // Compare letters first
      const letterCompare = letterA.localeCompare(letterB);
      if (letterCompare !== 0) return letterCompare;
      
      // If letters are same, compare numbers
      const numA = parseInt(a.substring(letterA.length), 10) || 0;
      const numB = parseInt(b.substring(letterB.length), 10) || 0;
      return numA - numB;
    });
  }
  openSeatSelectionDialog(): void {
    this.availableSeats.forEach(seat => {
      seat.selected = this.selectedSeats.includes(seat.name);
    });
    this.initialSelectedSeats = [...this.selectedSeats];

    this.dialogRef = this.dialog.open(this.seatSelectionDialog, {
      maxWidth: '90vw',
      width: '60vw',
      maxHeight: '90vh',
      panelClass: 'seat-selection-dialog',
    });

    this.dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.selectedSeats = result;
      } else {
        this.restoreInitialSelection();
      }
      this.updateSelectedSeatsDisplay();
    });
  }

  toggleSeatSelection(seat: any): void {
    if (seat.available) {
      const currentlySelectedSeats = this.availableSeats.filter(s => s.selected).length;

      if (seat.selected || currentlySelectedSeats < this.selectedNumber) {
        seat.selected = !seat.selected;
        this.seatSelectionWarningMessage = '';
      } else {
          this.seatSelectionWarningMessage = `You cannot select more than ${this.selectedNumber} seats.`;
          setTimeout(() => {
            this.seatSelectionWarningMessage = '';
          }, 3000);
      }
    }
  }

  restoreInitialSelection(): void {
    this.availableSeats.forEach(seat => {
      seat.selected = this.initialSelectedSeats.includes(seat.name);
    });
    this.selectedSeats = [...this.initialSelectedSeats];
  }

  updateSelectedSeatsDisplay(): void {
  this.availableSeats.forEach(seat => {
    seat.selected = this.selectedSeats.includes(seat.name);
  });
}

  onCancel(): void {
    const selectedSeatsCount = this.availableSeats.filter(seat => seat.selected).length;

    if (selectedSeatsCount < this.selectedNumber) {
      this.seatSelectionWarningMessage = `Please select at least ${this.selectedNumber} seats before closing.`;
          setTimeout(() => {
            this.seatSelectionWarningMessage = '';
          }, 3000);
      // alert(`Please select at least ${this.selectedNumber} seats before closing.`);
      return;
    }
    this.dialogRef.close();
  }

  onConfirm(): void {
   const selectedSeats = this.availableSeats.filter(seat => seat.selected).map(seat => seat.name);

  if (selectedSeats.length < this.selectedNumber) {
    this.seatSelectionWarningMessage = `Please select at least ${this.selectedNumber}  seats.`;
      setTimeout(() => {
        this.seatSelectionWarningMessage = '';
      }, 3000);
    return;
   }
   this.dialogRef.close(selectedSeats);
  }

  assignRandomSeats(): void {
    const available = this.availableSeats.filter(seat => seat.available);
    this.selectedSeats = available.slice(0, this.selectedNumber).map(seat => seat.name);

    this.availableSeats.forEach(seat => {
      seat.selected = this.selectedSeats.includes(seat.name);
    });
  }

  unselectSeat(seat: any): void {
  seat.selected = false;
  this.selectedSeats = this.selectedSeats.filter(selectedSeat => selectedSeat !== seat.name);
}

  loading: boolean;

  get galleries(): VenueGallery[] {
    return this.venueDetails.venue.venueGalleries || [];
  }

  get blocks(): GalleryBlock[] {
    return this.selectedGallery ? this.selectedGallery.galleryBlocks : [];
  }

  get levels(): BlockLevel[] {
    return this.selectedBlock ? this.selectedBlock.blockLevels : [];
  }

  get seatOptions(): number[] {
    if (this.selectedLevel && this.selectedLevel.availableCapacity !== null) {
      return Array.from({ length: this.selectedLevel.availableCapacity }, (_, i) => i + 1);
    }
    return [];
  }

  selectedNumber: number | undefined = 0;
  numberError: string = '';

  validateNumber(): void {
    if (!this.selectedNumber) {
      this.numberError = 'Please select a number.';
    } else {
      this.numberError = '';
      this.assignRandomSeats();
    }

    this.fetchDiscount();
  }

  // Update view when any selection changes

  autoSelectBlockAndLevel() {
    if (this.selectedGallery?.galleryBlocks?.length > 0 && this.selectedGallery?.isSeatMapped) {
      const firstBlock = this.selectedGallery?.galleryBlocks.find(block => block.isSeatMapped);
      if (firstBlock && firstBlock.isSeatMapped) {
        this.selectedBlock = firstBlock;
        this.loadSvg(this.venueDetails.venue.svgFile, firstBlock.svgKey);
        if (this.selectedBlock?.blockLevels?.length > 0) {
          const firstLevel = firstBlock?.blockLevels.find(level => level.isSeatMapped);
          if (firstLevel) {
            this.selectedLevel = firstLevel;
            this.selectedNumber = 1;
            this.pricePerSeat = this.selectedLevel.pricePerSeat;
            // if(this.isVatInclusive) {
            //   this.pricePerSeat = this.selectedLevel.pricePerSeat;
            // }
            // else {
            //   this.pricePerSeat = this.selectedLevel.pricePerSeat + this.calculateVAT(this.selectedLevel.pricePerSeat, this.venueDetails?.eventSettings?.vat, this.venueDetails?.eventSettings?.isVatPercentage)
            // }
            this.loadSvg(this.venueDetails.venue.svgFile, firstLevel.svgKey);
            this.fetchAvailableSeats();
          }
        }
      }
    }
  }

  autoSelectLevel() {
    if (this.selectedBlock?.isSeatMapped) {
      // Find the first level within the currently selected block
      if (this.selectedBlock?.blockLevels?.length > 0) {
        const firstLevel = this.selectedBlock?.blockLevels.find(level => level.isSeatMapped);

        if (firstLevel) {
          this.selectedLevel = firstLevel; // Ensure a new reference for two-way binding
          this.selectedNumber = 1;
          this.pricePerSeat = this.selectedLevel.pricePerSeat;
          // if (this.isVatInclusive) {
          //   this.pricePerSeat = this.selectedLevel.pricePerSeat;
          // }
          // else {
          //   this.pricePerSeat = this.selectedLevel.pricePerSeat + this.calculateVAT(this.selectedLevel.pricePerSeat, this.venueDetails?.eventSettings?.vat, this.venueDetails?.eventSettings?.isVatPercentage)
          // }
          // this.cdr.detectChanges(); // Update the dropdown to reflect the change

          // Update the view with the first level's svgKey
          this.updateView(firstLevel.svgKey);
        }
      }
    }
    this.fetchAvailableSeats();
  }

  onGallerySelectionChange(key: string) {
    this.selectedBlock = null;
    this.selectedLevel = null;

    this.eventDiscountAmount = 0;
    this.eventDiscountType = '';
    this.promoDiscountAmount = 0;
    this.promoApplied = false;
    this.errorMessage = '';
    this.promoAmount = 0;

    // Reload the SVG
    if (this.venueDetails?.venue?.svgFile) {
      this.loadSvg(this.venueDetails.venue.svgFile, key);
      setTimeout(() => this.autoSelectBlockAndLevel(), 0); // Delay to ensure dropdown updates
    }
    this.fetchDiscount();
    this.calculateTotal();
  }

  onBlockSelectionChange(key: string) {
    this.selectedLevel = null;

    const block = this.blocks.find((b) => b.svgKey === key);
    this.selectedBlock = block;
    this.resetPromoAndDiscount();

    this.cdr.detectChanges(); // Ensure block dropdown reflects selection

    // Auto-select first level if available
    this.autoSelectLevel();

    this.updateView(key);
  }

  onLevelSelectionChange(svgKey: string) {
    this.selectedNumber = 1;
    this.selectedLevel = this.levels.find((l) => l.svgKey === svgKey) || null;
    this.resetPromoAndDiscount();
    this.updateView(svgKey);
    this.pricePerSeat = this.selectedLevel.pricePerSeat;

    //if (this.isVatInclusive) {
      //this.pricePerSeat = this.selectedLevel.pricePerSeat - this.calculateVAT(this.selectedLevel.pricePerSeat, this.venueDetails?.eventSettings?.vat, this.venueDetails?.eventSettings?.isVatPercentage)
    //}
    //else {
      //this.pricePerSeat = this.selectedLevel.pricePerSeat;
    //}
    this.fetchAvailableSeats();
  }

  get levelLabel(): string {
    if(!this.selectedLevel){
      return 'Pick a Level/Row'
    }
    return this.selectedLevel?.hasSeats ? 'Pick a Row' : 'Pick a Level';
  }

  svgContent: string | null = null;
  safeSvgContent: SafeHtml;

  private loadSvg(svg: string, key?: string) {
    this.svgRender.svgRender(svg).subscribe({
      next: (safeHtml) => {
        this.safeSvgContent = safeHtml;
      },
      error: (error) => { },
      complete: () => {
        this.cdr.detectChanges();
        if (key) {
          this.updateView(key); // Update view with new key after loading SVG
        }
      },
    });
  }

  private resetPromoAndDiscount() {
    this.promoCode = '';
    this.promoDiscountAmount = 0;
    this.promoApplied = false;
    this.eventDiscountAmount = 0;
    this.errorMessage = '';
    this.promoAmount = 0;   
    // Recalculate total
    this.fetchDiscount();
    this.calculateTotal();
  }

  preventSpace(event: KeyboardEvent) {
    if (event.code === 'Space' || event.key === ' ') {
      event.preventDefault();
    }
  }

  updateView(key: string) {
    // Split the key by underscore to get parts
    const parts = key.split('_');

    // Ensure parts length is between 1 and 3
    if (parts.length < 1 || parts.length > 3) {
      return;
    }

    // Iterate and process based on the number of parts
    parts.forEach((part, index) => {
      let prefix = parts.slice(0, index + 1).join('_');
      let color = '';

      switch (parts.length) {
        case 1:
          // Only one part in the key
          color = '#00A464'; // Color for the full key
          break;
        case 2:
          // Two parts in the key
          if (index === 0) {
            color = '#B4D6C2'; // Base color for the first segment
          } else {
            color = '#00A464'; // Specific color for the second segment
          }
          break;
        case 3:
          // Three parts in the key
          if (index === 0) {
            color = '#B4D6C2'; // Base color for the first segment
          } else if (index === 1) {
            color = '#B4D6C2'; // Specific color for the second segment
          } else {
            color = '#00A464'; // Specific color for the third segment
          }
          break;
      }

      this.setColorByPrefix(prefix, color);
    });
  }

  setColorByPrefix(prefix: string, color: string) {
    const elements = document.querySelectorAll(`[id^="${prefix}"]`);
    elements.forEach((element) => {
      element.setAttribute('fill', color);
    });
  }

  isNameValid(): boolean {
  const namePattern = /^[a-zA-Z ]*$/;
  return this.ticketHolderNames.every(name => name === '' || (name.length <= 17 && namePattern.test(name)));
  }

  isPhoneNumberValid(): boolean {
    return this.ticketHolderPhones.every(phone => phone === '' || /^[0-9]{11}$/.test(phone));
  }

  openCompletePaymentModal(): void {
    this.errorMessage = '';
    this.bookedUserDetails = Array.from({ length: this.selectedNumber }, (_, index) => ({
      userName: this.ticketHolderNames[index] || '',
      phoneNumber: this.ticketHolderPhones[index] || ''
    }));
    const ticketPurchase: TicketPurchase = {
      eventId: this.eventId,
      galleryId: this.selectedGallery.id,
      blockId: this.selectedBlock.id,
      levelId: this.selectedLevel.id,
      numberOfSeats: this.selectedNumber,
      pricePerSeat: this.pricePerSeat,
      hasSeats: this.selectedSeats.length > 0,
      seats: this.selectedSeats.join(',') ||'',
      promoCode: this.promoApplied ? this.promoCode : '', 
      totalCharge: this.pricePerSeat * this.selectedNumber,
      vat: this.vat,
      bookedUserDetails: this.bookedUserDetails
    };
    
    const dialogRef = this.dialog.open(CompletePaymentModalComponent, {
      width: '420px',
      panelClass: 'complete-payment-modal',
      disableClose: false,
      data: { ticketPurchase: ticketPurchase, venueDetails: this.venueDetails, userProfile: this.userProfile },
    });

    dialogRef.afterClosed().subscribe((result) => { });
  }

  fetchDiscount() {
    this.bookingService.getDiscount(this.programId, this.eventId, this.selectedGallery.id).subscribe({
      next: (response: any) => {
        if (response && response.discountValue) {
          this.eventDiscountAmount = response.discountValue;
          this.eventDiscountType = response.discountType;
        }
      },
      error: (error: HttpErrorResponse) => {
      }
    });
  }

  applyPromoCode() {
    this.errorMessage = '';
    if (!this.promoCode || this.promoCode.trim() === '') {
      this.translateService.get('MESSAGES.INVALID_PROMO_CODE').subscribe((translated: string) => {
        this.errorMessage = translated;
      });
      return;
    }

    this.bookingService.applyPromoCode(this.promoCode, this.programId, this.eventId, this.selectedGallery.id)
      .subscribe({
        next: (response: any) => {
          if (response.isSuccess) {
            this.promoDiscountAmount = response.discountValue;
            this.promoDiscountType = response.discountType;
            this.promoApplied = true;
            this.errorMessage = '';
            this.promoDiscountAppliedTo = response.discountAppliedTo;

            this.calculateTotal();

          } else {
            this.promoApplied = false;
            this.promoDiscountAmount = 0;
            this.translateService.get('MESSAGES.INVALID_PROMO_CODE').subscribe((translated: string) => {
              this.errorMessage = translated;
            });
          }
        },
        error: (error: HttpErrorResponse) => {
          this.promoApplied = false;
          this.promoDiscountAmount = 0;
          const errorTitle = error?.error?.title || '';

          let translationKey = 'MESSAGES.INVALID_PROMO_CODE';

          if (errorTitle.toLowerCase().includes('not active')) {
            translationKey = 'MESSAGES.INVALID_PROMO_CODE';
          } else if (errorTitle.toLowerCase().includes('expired')) {
            translationKey = 'MESSAGES.PROMO_CODE_EXPIRED';
          }

          this.translateService.get(translationKey).subscribe((translated: string) => {
            this.errorMessage = translated;
          });
        }
      });
  }

  removePromoCode() {
    this.promoCode = '';
    this.promoDiscountAmount = 0;
    this.promoApplied = false;
    this.errorMessage = '';
    this.calculateTotal();
  }

  calculateServiceChargePrice(
    subTotal: number,
    serviceCharge: number,
    isPercentage: boolean
  ): number {
    let result = 0;
    if (isPercentage) {
      result = (subTotal * serviceCharge) / 100;
    } else {
      result = serviceCharge * this.selectedNumber;
    }
    return Math.round((result + Number.EPSILON) * 100) / 100;
  }

  calculatePricePerSeat(): number {
    let pricePerSeat = 0;
    if (this.selectedNumber > 0) {
      if(!this.isVatInclusive)
      {
     //   const vat = this.calculateVAT((this.selectedLevel.pricePerSeat * (this.selectedNumber ?? 0)), this.venueDetails?.eventSettings?.vat, this.venueDetails?.eventSettings?.isVatPercentage);
     //   pricePerSeat = +this.pricePerSeat - ( vat / this.selectedNumber );
        pricePerSeat = +this.selectedLevel.pricePerSeat
      }
      else
      {
        const vat = this.calculateInclusiveVAT((this.selectedLevel.pricePerSeat), this.venueDetails?.eventSettings?.vat, this.venueDetails?.eventSettings?.isVatPercentage);
        pricePerSeat = +this.selectedLevel.pricePerSeat - ( vat / this.selectedNumber );
      }
    }
    return pricePerSeat;
  }

  calculateSubtotal(): number {
    let subTotal = 0;
    if (this.selectedNumber > 0) {
      subTotal = this.calculatePricePerSeat() * (this.selectedNumber ?? 0);
    }
    return subTotal;
  }

  calculateServiceCharge(): number {
    let serviceCharge = 0;
    if(this.venueDetails?.eventSettings?.serviceCharge > 0)
    {
      serviceCharge = this.calculateServiceChargePrice(
                          (this.calculateSubtotal() - this.calculateSystemDiscount() - this.calculatePromoDiscount()),
                          this.venueDetails?.eventSettings?.serviceCharge,
                          this.venueDetails?.eventSettings?.isServiceChargePercentage
                        )
    }
    return serviceCharge;
  }

  calculateSystemDiscount(): number {
    let discount = 0;
      if(this.eventDiscountType == this.eventDiscountTypeEnum?.FixedAmount) {
        discount = this.calculateDiscountedPrice(this.calculateSubtotal(), this.eventDiscountAmount, false)
      }
      else if (this.eventDiscountType == this.eventDiscountTypeEnum?.Percentage) {
        discount = this.calculateDiscountedPrice(this.calculateSubtotal(), this.eventDiscountAmount, true)
      }
      return discount                
  }

  calculatePromoDiscount(): number {
    let promoDiscountedPrice = 0;
    if (this.promoDiscountAmount > 0) {
        var isPromoDiscountPercentage = this.promoDiscountType === this.promoDiscountTypeEnum.Percentage ? true : false;

        if (this.promoDiscountAppliedTo == PromoAppliedToType.DiscountedPrice) {
          promoDiscountedPrice = this.calculatePromoDiscountedPrice((this.calculateSubtotal() - this.calculateSystemDiscount()), this.promoDiscountAmount, isPromoDiscountPercentage);
          this.promoAmount = promoDiscountedPrice;
        }
        // else calculate for base price
        else {
          promoDiscountedPrice = this.calculatePromoDiscountedPrice(this.calculateSubtotal(), this.promoDiscountAmount, isPromoDiscountPercentage);
          this.promoAmount = promoDiscountedPrice;
        }
      }
      return promoDiscountedPrice;
  }

  calculateTotal(): number {
    let total = 0;

    total = this.calculateSubtotal() + this.calculatePreviewVat() + this.calculateServiceCharge() - this.calculateSystemDiscount() - this.calculatePromoDiscount();

    // let eventDiscountedPrice = 0;
    // let promoDiscountedPrice = 0;

    // if (this.selectedNumber > 0) {
    //   const subTotal = +this.selectedLevel.pricePerSeat * (this.selectedNumber ?? 0);

    //   const vat = this.calculateVAT((this.selectedLevel.pricePerSeat * (this.selectedNumber ?? 0)), this.venueDetails?.eventSettings?.vat, this.venueDetails?.eventSettings?.isVatPercentage);
    //   const serviceCharge = this.calculateServiceChargePrice(subTotal, this.venueDetails?.eventSettings?.serviceCharge, this.venueDetails?.eventSettings?.isServiceChargePercentage);

    //   total = subTotal + serviceCharge

    //   var isDiscountPercentage = false;
    //   if (this.eventDiscountType === this.eventDiscountTypeEnum.Percentage) {
    //     isDiscountPercentage = true;
    //   }

    //   if (this.eventDiscountAmount > 0) {
    //     eventDiscountedPrice = this.calculateDiscountedPrice(subTotal, this.eventDiscountAmount, isDiscountPercentage);

    //     total = subTotal + serviceCharge - eventDiscountedPrice;
    //   }

    //   if (this.promoDiscountAmount > 0) {
    //     var isPromoDiscountPercentage = this.promoDiscountType === this.promoDiscountTypeEnum.Percentage ? true : false;

    //     if (this.promoDiscountAppliedTo == PromoAppliedToType.BasePrice) {
    //       promoDiscountedPrice = this.calculatePromoDiscountedPrice(this.calculatePricePerSeat(), this.promoDiscountAmount, isPromoDiscountPercentage);
    //       this.promoAmount = promoDiscountedPrice;
    //       total = subTotal + serviceCharge - eventDiscountedPrice - promoDiscountedPrice;
    //     }
    //     else if (this.promoDiscountAppliedTo == PromoAppliedToType.DiscountedPrice) {
    //       promoDiscountedPrice = this.calculatePromoDiscountedPrice(this.calculateSystemDiscount(), this.promoDiscountAmount, isPromoDiscountPercentage);
    //       this.promoAmount = promoDiscountedPrice;
    //       total = subTotal + serviceCharge - eventDiscountedPrice - promoDiscountedPrice;
    //     }

    //   }

    //   if(this.isVatInclusive != true)
    //   {
    //     total = total + vat
    //   }

    // }
    //return total;
    return Math.round((total + Number.EPSILON) * 100) / 100;
  }

  calculatePreviewVat(): number {

    let vat = 0;
    if(this.venueDetails?.eventSettings?.vat > 0)
    {
     vat = this.calculateVAT(
                          (this.calculateSubtotal() + this.calculateServiceCharge() - this.calculatePromoDiscount() - this.calculateSystemDiscount()),
                          this.venueDetails?.eventSettings?.vat,
                          this.venueDetails?.eventSettings?.isVatPercentage
                        )
    }
    return vat;
  }
    // Function to calculate VAT
  calculateVAT(subTotal: number, vat: number, isPercentage: boolean): number {
    if (isPercentage) return (subTotal * vat) / 100;
    else return vat*(this.selectedNumber);
  }

  calculateInclusiveVAT(subTotal: number, vat: number, isPercentage: boolean): number {
  if (isPercentage && vat > 0) {
    const basePrice = (100 * subTotal) / (100 + vat);
    return parseFloat(((subTotal - basePrice) * this.selectedNumber).toFixed(4));
  } else {
    return vat * this.selectedNumber;
  }
}


  calculateDiscountedPrice(subTotal: number, discountAmount: number, isPercentage: boolean): number {
    if (isPercentage) return (subTotal * discountAmount) / 100;
    else{
      const amount= discountAmount * this.selectedNumber;
      return amount;
    }
  }

  calculatePromoDiscountedPrice(subTotal: number, discountAmount: number, isPercentage: boolean): number {
    if (isPercentage) return (subTotal * discountAmount) / 100;
    // else return discountAmount;
    else{
      const amount= discountAmount * this.selectedNumber;
      return amount;
    }
  }

  ngOnDestroy() {
    if (this.eventsSubscription) {
      this.eventsSubscription.unsubscribe();
    }
  }
}
