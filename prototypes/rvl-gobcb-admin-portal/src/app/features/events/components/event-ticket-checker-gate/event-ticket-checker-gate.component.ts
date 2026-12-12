import { Component, Input, OnInit, QueryList, ViewChildren } from '@angular/core';
import { TicketCheckerGateService } from '../../services/ticket-checker-gate.service';
import { NgForOf, NgStyle } from '@angular/common';
import { UIComponentModule } from '../../../../shared/uicomponent/uicomponent.module';
import { FormArray, FormBuilder, FormGroup } from '@angular/forms';
import { AutoCompleteModule, AutoCompleteSelectEvent, AutoCompleteUnselectEvent } from 'primeng/autocomplete';
import { MessageService } from 'primeng/api';
import { ConfirmationService } from 'primeng/api';

@Component({
  selector: 'app-event-ticket-checker-gate',
  standalone: true,
  imports: [NgForOf, UIComponentModule, AutoCompleteModule, NgStyle],
  templateUrl: './event-ticket-checker-gate.component.html',
  styleUrl: './event-ticket-checker-gate.component.scss',
})
export class EventTicketCheckerGateComponent implements OnInit {
  @Input() eventId: number = 0;
  gateList: any = [];
  eventsForm: FormGroup;
  showInstructions: boolean = false;
  copySuccess: boolean[] = [];
  isPasting: boolean[] = [];

  constructor(
    private readonly ticketCheckerGateService: TicketCheckerGateService,
    private readonly fb: FormBuilder,
    private readonly messageService: MessageService,
    private readonly confirmationService: ConfirmationService
  ) {
    this.eventsForm = this.fb.group({
      events: this.fb.array([]),
    });
  }

  ngOnInit(): void {
    this.loadGate();
  }

  loadGate() {
    let count = 0;
    this.ticketCheckerGateService.getAllGates(this.eventId).subscribe({
      next: (data: any) => {
        this.gateList = data;
        const eventGroups = data.map((gate: { id: any; eventId: any; entryGateName: any; entryGateId: any; galleryNames: any; ticketCheckerGateUsers: any }) => {

          if (gate?.ticketCheckerGateUsers?.length > 0) {
            count++;
          }

          return this.fb.group({
            id: [gate.id],
            eventId: [gate.eventId],
            entryGateName: [gate.entryGateName],
            entryGateId: [gate.entryGateId],
            galleryNames: [gate.galleryNames],
            isEnabled: [false],
            ticketCheckerGateUsers: [gate.ticketCheckerGateUsers || []],
            suggestions: [[]],
            searchQuery: [''],
            canSave: [false],
            initialTicketCheckerUsers: [
              Array.isArray(gate.ticketCheckerGateUsers)
                ? gate.ticketCheckerGateUsers.map((user: any) => ({ ...user }))
                : []
            ]
          })
        });

        this.eventsForm?.setControl('events', this.fb.array(eventGroups));

        this.eventsFormArray.controls.forEach((control, index) => {
          const selectedUsers = control.get('ticketCheckerGateUsers')?.value || [];
          const userIds = selectedUsers.map((user: any) => user.userSubId);
          this.updateUserSuggestions(index, userIds, selectedUsers);
        });

        if(count){
          this.showInstructions = false;
        }
        else{
          this.showInstructions = true;
        }
      },
      error: (err) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
      }
    });
  }

  updateUserSuggestions(index: number, userIds: any[], selectedUsers: any[]): void {
    const searchQueryControl = this.eventsFormArray.at(index).get('searchQuery');
    searchQueryControl?.setValue(selectedUsers);
  }

  get eventsFormArray(): FormArray {
    return this.eventsForm?.get('events') as FormArray;
  }

  getSegment(index: number) {
    return this.eventsFormArray.at(index) as FormGroup;
  }

  searchUsers(index: number, event: any) {
    if (this.isPasting[index]) {
      //this.isPasting[index] = false;
      return;
    }

    const suggestionsControl = this.eventsFormArray.at(index).get('suggestions');
    this.ticketCheckerGateService.searchTicketChecker(event.query).subscribe((allUsers: any) => {
      const allSelectedUsers: any[] = this.eventsFormArray.controls.map((control) => control.get('ticketCheckerGateUsers')?.value || []).flat();

      const filteredUsers = allUsers.filter(
        (user: any) => user.isActive && !allSelectedUsers.some((selected: any) => selected.userId === user.userId)
      );

      suggestionsControl?.setValue(filteredUsers);
    });
  }

  saveEventUsers(index: number) {
    const gateControl = this.eventsFormArray.at(index);
    const payload = {
      eventId: gateControl.get('eventId')?.value,
      entryGateName: gateControl.get('entryGateName')?.value,
      entryGateId: gateControl.get('entryGateId')?.value,
      isEnabled: gateControl.get('isEnabled')?.value,
      ticketCheckerUsers: (gateControl.get('searchQuery')?.value || []).map((user: any) => ({
        userId: user.userId,
        name: user.name,
        isEnabled: user.isDownloadEnable,
        phone: user.phone
      })),
    };
    this.ticketCheckerGateService.assignTicketCheckerGate(payload).subscribe({
      next: (response: any) => {
        gateControl.get('canSave')?.setValue(false);
        this.loadGate();
      },
      error: (err) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.title,
        });
      }

    });
  }

  normalizeName(name: string): string {
    if (!name) return '';
    let n = String(name).trim().toLowerCase();

    // Remove trailing phone-like fragment with a leading dash, e.g. " - +8801..." or " - 880..."
    n = n.replace(/\s*-\s*\+?\d[\d\s\-\(\)]*$/, '');

    // Remove trailing "-2", "-3" etc
    n = n.replace(/-\d+$/, '');

    // Remove " - 2" with spaces
    n = n.replace(/\s*-\s*\d+$/, '');

    // Remove parentheses containing only digits at the end, e.g. " (2)"
    n = n.replace(/\(\d+\)$/, '');

    // Remove other punctuation characters (keep a-z0-9 and spaces)
    n = n.replace(/[^a-z0-9\s]/g, '');

    // Collapse multi spaces and trim
    n = n.replace(/\s+/g, ' ').trim();

    return n;
  }

  onSelectUser(index: number, $event: AutoCompleteSelectEvent) {
    const gateControl = this.eventsFormArray.at(index);

    const user = {
      isDownloadEnable: false,
      name: $event.value.name,
      userId: $event.value.userId,
      phone: $event.value.phone
    };

    // Check if user already exists in searchQuery to prevent duplicates
    const existingSearchQuery = gateControl.get('searchQuery')?.value ?? [];
    const userExistsInSearchQuery = existingSearchQuery.some((existingUser: any) => existingUser.userId === user.userId);
    
    // Check if user already exists in ticketCheckerGateUsers to prevent duplicates
    const existingUsers = gateControl.get('ticketCheckerGateUsers')?.value ?? [];
    const userExistsInTicketCheckers = existingUsers.some((existingUser: any) => existingUser.userId === user.userId);
    
    if (!userExistsInSearchQuery && !userExistsInTicketCheckers) {
      // Manually update searchQuery to include the new user (PrimeNG will have already added it, but we ensure no duplicates)
      const updatedSearchQuery = [...existingSearchQuery.filter((u: any) => u.userId !== user.userId), user];
      gateControl.get('searchQuery')?.setValue(updatedSearchQuery);
      
      // Add to ticketCheckerGateUsers
      gateControl.get('ticketCheckerGateUsers')?.setValue([...existingUsers, user]);
      gateControl.get('canSave')?.setValue(this.isSegmentChange(index));
    } else {
      // If user already exists, remove the duplicate that PrimeNG might have added
      const cleanedSearchQuery = existingSearchQuery.filter((u: any, idx: number, arr: any[]) => 
        arr.findIndex((item: any) => item.userId === u.userId) === idx
      );
      gateControl.get('searchQuery')?.setValue(cleanedSearchQuery);
    }
  }


  onUserRemove(index: any, $event: AutoCompleteUnselectEvent) {
    const gateControl = this.eventsFormArray.at(index);
    gateControl
      .get('ticketCheckerGateUsers')
      ?.setValue([...(gateControl.get('ticketCheckerGateUsers')?.value?.filter((user: any) => $event.value.userId != user.userId) ?? [])]);

    gateControl.get('canSave')?.setValue(this.isSegmentChange(index));
  }

  isSegmentChange(index: number): boolean {
    const ticketCheckers = this.getSegment(index).get('initialTicketCheckerUsers')?.value || [];
    const searchTicketCheckers = this.getSegment(index).get('searchQuery')?.value || [];

    if (ticketCheckers.length !== searchTicketCheckers.length) {
      return true;
    }

    const sortedTicketCheckers = [...ticketCheckers].sort((a, b) => a.userId.localeCompare(b.userId));
    const sortedSearchTicketCheckers = [...searchTicketCheckers].sort((a, b) =>
      a.userId.localeCompare(b.userId)
    );

    for (let i = 0; i < sortedTicketCheckers.length; i++) {
      const checker = sortedTicketCheckers[i];
      const gateUser = sortedSearchTicketCheckers[i];

      if (
        checker.userId !== gateUser.userId ||
        checker.name !== gateUser.name ||
        checker.isDownloadEnable !== gateUser.isDownloadEnable
      ) {
        return true;
      }
    }

    return false;
  }


  onToggleCheckbox(index: number, event: Event): void {
    const gateControl = this.eventsFormArray.at(index);
    gateControl.get('canSave')?.setValue(this.isSegmentChange(index));
  }

  toggleDownloadEnable(index: number, item: any, event: Event) {
    const gateControl = this.eventsFormArray.at(index);
    item.isDownloadEnable = (event.target as HTMLInputElement).checked;

    this.setCheck(index, item, item.isDownloadEnable);
    gateControl.get('canSave')?.setValue(this.isSegmentChange(index));
  }

  setCheck(index: number, item: any, flag: boolean) {
    const gateControl = this.eventsFormArray.at(index);
    const selectedItems = gateControl.get('searchQuery')?.value || [];
    const updatedItems = selectedItems.map((selectedItem: any) =>
      selectedItem.userId === item.userId ? { ...selectedItem, isDownloadEnable: flag } : selectedItem
    );

    gateControl.get('searchQuery')?.setValue(updatedItems);
  }

  @ViewChildren('autoComp') autoCompletes!: QueryList<any>;

  // ngAfterViewInit() {
  //   this.autoCompletes.changes.subscribe(() => {
  //     this.autoCompletes.forEach((ac, index) => {
  //       setTimeout(() => {
  //         const inputEl: HTMLInputElement = ac.el.nativeElement.querySelector('input');
  //         if (inputEl) {
  //           inputEl.addEventListener('paste', (e: ClipboardEvent) => this.handlePaste(e, index));
  //         }
  //       }, 0);
  //     });
  //   });
  // }

  onUserIdsPaste(event: ClipboardEvent, index: number): void {
    event.preventDefault();
    this.isPasting[index] = true;
    const pastedText = event.clipboardData?.getData('text') || '';
    const userIds = pastedText
      .split(/[,;\n\r]/)
      .map(p => p.trim())
      .filter(p => !!p);

    if (userIds.length === 0) return;
    const control = this.getSegment(index);
    const current = control.get('searchQuery')?.value || [];

    const alreadySelectedUserIds = current.map((u: any) => u.userId);

    // Fetch user details for pasted IDs
    this.ticketCheckerGateService.searchTicketCheckerByUserIds(userIds.join(',')).subscribe((allUsers: any[]) => {
      const allSelectedUsers: any[] = this.eventsFormArray.controls
        .map(c => c.get('ticketCheckerGateUsers')?.value || [])
        .flat();

      const filtered = allUsers.filter(user =>
        user.isActive &&
        userIds.includes(user.userId) &&
        !allSelectedUsers.some((selected: any) => selected.userId === user.userId)
      );

      const newUsers = filtered.filter(user => !alreadySelectedUserIds.includes(user.userId));
      const merged = [...current, ...newUsers];

      if (newUsers.length > 0) {
        control.get('searchQuery')?.setValue(merged);
        control.get('ticketCheckerGateUsers')?.setValue(merged.map(u => ({
          userId: u.userId,
          name: u.name,
          isDownloadEnable: false,
        })));
        control.get('canSave')?.setValue(this.isSegmentChange(index));
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: `${newUsers.length} user(s) added successfully.`,
        });
      } else {
        this.messageService.add({
          severity: 'info',
          summary: 'Info',
          detail: 'No new users were added. They might already exist in the gate.',
        });
      }

      setTimeout(() => {
        this.isPasting[index] = false;
      }, 300);
    });
  }


  copySelectedUserIds(index: number) {
    const selectedUsers = this.getSegment(index).get('searchQuery')?.value || [];
    const users = selectedUsers
      .map((user: any) => user.userId)
      .filter((userId: string) => !!userId?.trim())
      .join(', ');

    if (users) {
      navigator.clipboard.writeText(users).then(() => {
        this.copySuccess[index] = true;
        setTimeout(() => {
          this.copySuccess[index] = false;
        }, 3000);
      }).catch(err => console.error('Copy failed:', err));
    } else {
      console.warn('No valid phone numbers to copy.');
    }
  }


  /**
   * Triggers EnableAll logic for all gates, using the full form data and eventId.
   */
  onEnableAllAllGatesClick() {
    this.confirmationService.confirm({
      message: 'Are you sure you want to enable download access for all ticket checkers across all gates?',
      header: 'Enable All Confirmation',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        const allGates = this.eventsFormArray.controls.map((gateControl) => {
          const group = gateControl as FormGroup;
          return {
            eventId: group.get('eventId')?.value,
            entryGateName: group.get('entryGateName')?.value,
            entryGateId: group.get('entryGateId')?.value,
            isEnabled: group.get('isEnabled')?.value,
            ticketCheckerUsers: (group.get('searchQuery')?.value || []).map((user: any) => ({
              userId: user.userId,
              name: user.name,
              isEnabled: user.isDownloadEnable,
            })),
          };
        });
        this.ticketCheckerGateService.fourceAssignTicketCheckerGate(allGates).subscribe({
          next: (response: any) => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'All gates enabled successfully.'
            });
            this.loadGate();
          },
          error: (err) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err?.error?.title,
            });
          }
        });
      }
    });
  }

  /**
   * Triggers DisableAll logic for all gates, using the full form data and eventId.
   */
  onDisableAllAllGatesClick() {
    this.confirmationService.confirm({
      message: 'Are you sure you want to disable download access for all ticket checkers across all gates?',
      header: 'Disable All Confirmation',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        const allGates = this.eventsFormArray.controls.map((gateControl) => {
          const group = gateControl as FormGroup;
          return {
            eventId: group.get('eventId')?.value,
            entryGateName: group.get('entryGateName')?.value,
            entryGateId: group.get('entryGateId')?.value,
            isEnabled: group.get('isEnabled')?.value,
            ticketCheckerUsers: (group.get('searchQuery')?.value || []).map((user: any) => ({
              userId: user.userId,
              name: user.name,
              isEnabled: false, // Disable all
            })),
          };
        });
        this.ticketCheckerGateService.fourceUnassignTicketCheckerGate(allGates).subscribe({
          next: (response: any) => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'All gates disabled successfully.'
            });
            this.loadGate();
          },
          error: (err) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err?.error?.title,
            });
          }
        });
      }
    });
  }

}
