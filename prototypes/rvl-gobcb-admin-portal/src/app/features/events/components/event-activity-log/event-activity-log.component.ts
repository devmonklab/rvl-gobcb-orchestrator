import { Component, Input } from '@angular/core';
import { EventService } from '../../services/event.service';
import { LazyLoadMeta, MessageService } from 'primeng/api';
import { QueryModel } from '../../../../shared/models/query.model';
import { CommonService } from '../../../../shared/services/common.service';
import { Subject, throttleTime } from 'rxjs';

@Component({
  selector: 'app-event-activity-log',
  standalone: false,
  templateUrl: './event-activity-log.component.html',
  styleUrl: './event-activity-log.component.scss'
})
export class EventActivityLogComponent {
  @Input() eventId: number = 0;
  queryModel: QueryModel = new QueryModel(0, 10);
  totalSize: number = 0;
  activityLogs: any[] = [];
  first: number = 0;
  searchValueChanged = new Subject<string>();
  hasMore: boolean = true;
  eventGuidId: string = '';

  constructor(
    private readonly eventService: EventService,
    private readonly messageService: MessageService,
    private readonly commonService: CommonService
  ) { }

  ngOnInit() {
    this.searchValueChanged.pipe(throttleTime(300)).subscribe((searchValue) => {
      this.queryModel.search = searchValue?.trim();
      this.queryModel.pageOffset = 0;
      this.fetchActivityLogs();
    });
  }
  fetchEventData() {
    this.eventService.getEventById(this.eventId).subscribe({
      next: (response: any) => {
        this.eventGuidId = response?.eventId || '';
      },
      error: (error) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error Fetching Event Data',
          detail: error?.error?.title || 'There was an error fetching the event data. Please try again later.'
        });
      }
    });
  }
  fetchActivityLogs() {
    this.fetchEventData();
    this.eventService.getActivityLogs(this.eventId, this.queryModel)
      .subscribe({
        next: (response: any) => {
          this.first = this.queryModel.pageOffset * this.queryModel.pageSize;
          const items = response.items || [];
          // Filter out "Added" actions for "EventVenueDetails"
          const filteredItems = items.filter((log: any) => {
            const isEventVenueDetails = log.entityName?.toLowerCase() === 'eventvenuedetails';
            const isAddedAction = log.action?.toLowerCase() === 'added';

            // Filter out EventVenueDetails with Added action
            if (isEventVenueDetails && isAddedAction) {
              return false;
            }

            // If log has EntityContext, check if it belongs to the current event
            if (log.entityContext) {
              try {
                const contextObj = JSON.parse(log.entityContext);
                const ctxEventId = contextObj?.EventId;

                if (ctxEventId) {
                  const ctxIdStr = String(ctxEventId).toLowerCase();
                  const eventIdStr = String(this.eventId).toLowerCase();
                  const eventGuidIdStr = String(this.eventGuidId).toLowerCase();

                  // Match either numeric ID or GUID
                  return ctxIdStr === eventIdStr || ctxIdStr === eventGuidIdStr;
                }
              } catch (error) {
                // If parsing fails, include the log
              }
            }

            return true;
          });

          this.activityLogs = filteredItems.map((log: any) => ({
            operationType: this.formatOperationType(log.action, log.entityName, log.oldValues, log.newValues),
            performedBy: log.userId?.toLowerCase() === 'system' ? 'System' : log.userName,
            timestamp: log.timestamp,
            entityName: log.entityName,
            relatedTo: this.formatEntityContext(log.entityContext),
            description: this.generateDescription(log.oldValues, log.newValues, log.entityName, log.action)
          }));
          this.totalSize = response.totalCount || 0;
        },
        error: (error) => {
          this.messageService.add({
          severity: 'error',
          summary: 'Error Fetching Activity Logs',
          detail: error?.error?.title ||'There was an error fetching the activity logs. Please try again later.'
          })
        }
      });
  }

  loadData(event: LazyLoadMeta) {
    this.queryModel = {
      ...this.commonService.getPaginationQuery(event, this.queryModel),
    };
    this.fetchActivityLogs();
  }

  onSearch() {
    this.queryModel.pageOffset = 0;
    this.searchValueChanged.next(this.queryModel.search);
  }

  formatEntityContext(entityContext: string | null): string {
    if (!entityContext) {
      return 'N/A';
    }

    try {
      const contextObj = JSON.parse(entityContext);
      const values: string[] = [];

      for (const key in contextObj) {
        if (contextObj.hasOwnProperty(key) && !key.toLowerCase().endsWith('id')) {
          const value = contextObj[key];
          if (value !== null && value !== undefined && value !== '') {
            values.push(`${key}: ${value}`);
          }
        }
      }

      return values.length > 0 ? values.join(', ') : 'N/A';
    } catch (error) {
      // If parsing fails, return the raw value or N/A
      return entityContext || 'N/A';
    }
  }

  formatOperationType(action: string, entityName: string, oldValues: string | null, newValues?: string): string {
    // Handle delete operations
    if (action?.toLowerCase() === 'deleted' || action?.toLowerCase() === 'delete') {
      return `${entityName} Deleted`;
    }

    // Check if this is a delete operation (IsDeleted changed to true) even if action is Modified
    if (oldValues && newValues) {
      try {
        const oldObj = JSON.parse(oldValues);
        const newObj = JSON.parse(newValues);
        if (oldObj.IsDeleted === false && newObj.IsDeleted === true) {
          return `${entityName} Deleted`;
        }
      } catch (error) {
        // Ignore parsing errors
      }
    }

    // Handle duplicate operations
    if (action?.toLowerCase() === 'duplicated' || action?.toLowerCase() === 'duplicate') {
      return `${entityName} Duplicated`;
    }

    // Handle create vs update based on oldValues
    if (!oldValues) {
      return `${entityName} Created`;
    } else {
      return `${entityName} Updated`;
    }
  }

  generateDescription(oldValues: string | null, newValues: string, entityName: string, action: string): string {
    try {
      // Check if this is a delete operation (IsDeleted changed to true)
      if (action?.toLowerCase() === 'deleted') {
        return `${entityName} Deleted`;
      }
      const newObj = JSON.parse(newValues);

      // Handle Created operations
      if (!oldValues) {
        return this.convertFilePathsToLinks(this.formatCreatedDescription(newObj, entityName));
      }
      // Handle Updated operations
      const oldObj = JSON.parse(oldValues);
      return this.convertFilePathsToLinks(this.formatUpdatedDescription(oldObj, newObj, entityName));
    } catch (error) {
      console.error('Error parsing values:', error);
      return 'Error generating description';
    }
  }

  convertFilePathsToLinks(description: string): string {
    // Regular expression to match file URLs with extensions like .png, .pdf, .jpg, etc.
    const fileUrlPattern = /(https?:\/\/[^\s<>"]+?\.(png|jpg|jpeg|gif|pdf|svg|webp|bmp|doc|docx|xls|xlsx|zip|rar))/gi;

    return description.replace(fileUrlPattern, (match) => {
      const extension = match.split('.').pop()?.toLowerCase();
      const isPdf = extension === 'pdf';
      const isImage = ['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'bmp'].includes(extension || '');

      if (isPdf || isImage) {
        return `<a href="${match}" target="_blank" rel="noopener noreferrer" style="color: #3b82f6; text-decoration: underline;">${match}</a>`;
      }
      return `<a href="${match}" target="_blank" rel="noopener noreferrer" style="color: #3b82f6; text-decoration: underline;" download>${match}</a>`;
    });
  }

  formatCreatedDescription(obj: any, entityName: string): string {
    const excludeKeys = ['Id'];
    const details: string[] = [];

    for (const key in obj) {
      if (obj.hasOwnProperty(key) && !excludeKeys.includes(key) && !key.toLowerCase().endsWith('id')) {
        // Skip ReservationCategory and ReleaseCategory for SeatReservation
        if (entityName?.toLowerCase() === 'seatreservation' && (key === 'ReservationCategory' || key === 'ReleaseCategory')) {
          continue;
        }

        const value = obj[key];
        // Special case: include Action field for EventCapacityAdjustment even if value is 0
        const isEventCapacityAction = entityName?.toLowerCase() === 'eventcapacityadjustment' && key === 'Action';

        if (value !== null && value !== '' && (value !== 0 || isEventCapacityAction) && value !== false) {
          const formattedKey = this.formatKey(key);
          const formattedValue = this.formatValue(value, key, entityName);
          details.push(`${formattedKey}: "${formattedValue}"`);
        }
      }
    }

    if (details.length > 0) {
      return details.join('<br>');
    }
    return '';
  }

  formatUpdatedDescription(oldObj: any, newObj: any, entityName: string): string {
    const excludeKeys = ['Id'];
    const changes: string[] = [];

    // Check for boolean field changes (like IsEnabled, IsSellable, IsSeatMapped)
    const booleanFields = ['IsEnabled', 'IsSellable', 'IsActive', 'IsSeatMapped', 'IsDeleted', 'IsSynced'];
    const booleanChanges: string[] = [];

    for (const key in newObj) {
      if (newObj.hasOwnProperty(key) && oldObj.hasOwnProperty(key)) {
        const oldValue = oldObj[key];
        const newValue = newObj[key];

        if (oldValue !== newValue && !excludeKeys.includes(key)) {
          const formattedKey = this.formatKey(key);

          // Special handling for boolean fields
          if (booleanFields.includes(key)) {
            const oldStatus = oldValue ? 'ON' : 'OFF';
            const newStatus = newValue ? 'ON' : 'OFF';
            booleanChanges.push(`"${formattedKey}" changed from ${oldStatus} to ${newStatus}`);
          } else {
            // Format regular field changes
            const formattedOldValue = this.formatValue(oldValue, key, entityName);
            const formattedNewValue = this.formatValue(newValue, key, entityName);
            changes.push(`${formattedKey} "${formattedOldValue}" → "${formattedNewValue}"`);
          }
        }
      }
    }

    // Combine boolean changes and regular changes
    const allChanges = [...booleanChanges, ...changes];

    if (allChanges.length === 0) {
      return 'No changes detected';
    } else if (allChanges.length === 1) {
      return allChanges[0];
    } else {
      return allChanges.join('<br>');
    }
  }

  formatKey(key: string): string {
    return key.replace(/([A-Z])/g, ' $1').trim();
  }

  formatValue(value: any, key?: string, entityName?: string): string {
    // Format StartDateTime and EndDateTime fields
    if (key === 'StartDateTime' || key === 'EndDateTime') {
      try {
        const date = new Date(value);
        if (!isNaN(date.getTime())) {
          return date.toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            second: '2-digit',
            hour12: true
          });
        }
      } catch (error) {
        // If date parsing fails, fall through to default handling
      }
    }

    // Special handling for SeatReservation Type field
    if (entityName?.toLowerCase() === 'seatreservation' && key === 'Type') {
      if (value === 0) {
        return 'Complimentary';
      } else if (value === 1) {
        return 'Partner Sale';
      }
    }

    // Special handling for EventCapacityAdjustment Action field
    if (entityName?.toLowerCase() === 'eventcapacityadjustment' && key === 'Action') {
      if (value === 0) {
        return 'Allocate';
      } else if (value === 1) {
        return 'Deallocate';
      }
    }

    if (typeof value === 'boolean') {
      return value ? 'Yes' : 'No';
    }
    if (value === null || value === undefined) {
      return 'N/A';
    }
    return String(value);
  }
}