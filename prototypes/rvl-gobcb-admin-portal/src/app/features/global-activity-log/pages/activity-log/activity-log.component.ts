import { Component } from '@angular/core';
import { LazyLoadMeta, MessageService } from 'primeng/api';
import { CommonService } from '../../../../shared/services/common.service';
import { QueryModel } from '../../../../shared/models/query.model';
import { ActivityLogService } from '../../services/activity-log.service';
import { Subject, throttleTime } from 'rxjs';
import { ProgramService } from '../../../../core/services/program.service';

@Component({
  selector: 'app-activity-log',
  standalone: false,
  templateUrl: './activity-log.component.html',
  styleUrl: './activity-log.component.scss',
})
export class ActivityLogComponent {
  totalSize: number = 0;
  queryModel: QueryModel = new QueryModel(0, 10);
  activityLogs: any[] = [];
  first: number = 0;
  searchValueChanged = new Subject<string>();
  serviceName: string = 'Admin';

  constructor(
    private readonly commonService: CommonService,
    private readonly activityLogService: ActivityLogService,
    private readonly messageService: MessageService
  ) { }

  ngOnInit() {
    this.searchValueChanged.pipe(throttleTime(300)).subscribe((searchValue) => {
      this.queryModel.search = searchValue?.trim();
      this.queryModel.pageOffset = 0;
      this.fetchActivityLogs();
    });
  }

  fetchActivityLogs() {
    this.activityLogService.getAllActivityLogs(this.serviceName, this.queryModel).subscribe({
      next: (res: any) => {
        this.first = this.queryModel.pageOffset * this.queryModel.pageSize;
        const items = res.items || [];
        this.activityLogs = items.map((log: any) => ({
          operationType: this.formatOperationType(log.action, log.entityName, log.oldValues, log.newValues),
          performedBy: log.userId?.toLowerCase() === 'system' ? 'System' : log.userName,
          timestamp: log.timestamp,
          entityName: log.entityName,
          relatedTo: this.formatEntityContext(log.entityContext),
          description: this.generateDescription(log.oldValues, log.newValues, log.entityName, log.action)
        }));
        this.totalSize = res.totalCount || 0;
      },
      error: (err: any) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err.error.responseMessage || 'Failed to fetch activity logs',
        });
      },
    });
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
    // Handle PasswordReset action for AdminUser
    if (entityName?.toLowerCase() === 'adminuser' && action?.toLowerCase() === 'passwordreset') {
      return `${entityName} PasswordReset`;
    }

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
        // Special handling for TicketCheckerGateUser deletion - show Name
        if (entityName?.toLowerCase() === 'ticketcheckergateuser') {
          try {
            const oldObj = JSON.parse(oldValues || '{}');
            const name = oldObj.Name || oldObj.name;
            if (name) {
              return `${entityName} Deleted<br>Name: "${name}"`;
            }
          } catch (error) {
            // If parsing fails, fall back to default message
          }
        }
        return `${entityName} Deleted`;
      }
      const newObj = JSON.parse(newValues);

      // Handle Created operations
      if (!oldValues) {
        return this.convertFilePathsToLinks(this.formatCreatedDescription(newObj, entityName));
      }

      // Handle Updated operations
      const oldObj = JSON.parse(oldValues);

      // Special handling for AdminUser entity - add Name, Phone, Email from oldValues if not in newValues
      if (entityName?.toLowerCase() === 'adminuser') {
        const fieldsToAdd = ['Name', 'Phone', 'Email'];
        fieldsToAdd.forEach(field => {
          if (oldObj[field]) {
            newObj[field] = oldObj[field];
          }
        });
      }

      // Special handling for LandingPageImage entity
      if (entityName?.toLowerCase() === 'landingpageimage') {
        return this.convertFilePathsToLinks(this.handleLandingPageImageUpdate(oldObj, newObj));
      }
      return this.convertFilePathsToLinks(this.formatUpdatedDescription(oldObj, newObj, entityName));
    } catch (error) {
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

  handleLandingPageImageUpdate(oldObj: any, newObj: any): string {
    // Check if the update involves Terms & Conditions or Privacy Policy
    const descriptionField = newObj.Description || newObj.description || '';
    const oldDescriptionField = oldObj.Description || oldObj.description || '';

    if (descriptionField && descriptionField !== oldDescriptionField) {
      if (descriptionField.toLowerCase().includes('terms') ||
          descriptionField.toLowerCase().includes('conditions') ||
          oldDescriptionField.toLowerCase().includes('terms') ||
          oldDescriptionField.toLowerCase().includes('conditions')) {
        return 'Terms and Condition Updated';
      }

      if (descriptionField.toLowerCase().includes('privacy') ||
          descriptionField.toLowerCase().includes('policy') ||
          oldDescriptionField.toLowerCase().includes('privacy') ||
          oldDescriptionField.toLowerCase().includes('policy')) {
        return 'Privacy Policy Updated';
      }
    }

    // Check other fields that might contain these keywords
    for (const key in newObj) {
      if (newObj.hasOwnProperty(key) && oldObj.hasOwnProperty(key)) {
        const newValue = String(newObj[key] || '').toLowerCase();
        const oldValue = String(oldObj[key] || '').toLowerCase();

        if (newValue !== oldValue) {
          if (newValue.includes('terms') || newValue.includes('conditions') ||
              oldValue.includes('terms') || oldValue.includes('conditions')) {
            return 'Terms and Condition Updated';
          }

          if (newValue.includes('privacy') || newValue.includes('policy') ||
              oldValue.includes('privacy') || oldValue.includes('policy')) {
            return 'Privacy Policy Updated';
          }
        }
      }
    }

    // Fallback to regular formatting if no special case detected
    return this.formatUpdatedDescription(oldObj, newObj, 'LandingPageImage');
  }

  formatCreatedDescription(obj: any, entityName: string): string {
    // Special handling for Notice and FAQ based on Type field
    const type = obj.Type || obj.type;
    if (type && (type.toLowerCase() === 'notice' || type.toLowerCase() === 'faq')) {
      return `${type} Created`;
    }

    const excludeKeys = ['Id'];
    const details: string[] = [];

    for (const key in obj) {
      if (obj.hasOwnProperty(key) && !excludeKeys.includes(key) && !key.toLowerCase().endsWith('id')) {
        const value = obj[key];
        if (value !== null && value !== '' && value !== false) {
          const formattedKey = this.formatKey(key);
          const formattedValue = this.formatValue(value, key);
          details.push(`${formattedKey}: "${formattedValue}"`);
        }
      }
    }

    if (details.length > 0) {
      return details.join('<br>');
    }
    return `${entityName} Created`;
  }

  formatUpdatedDescription(oldObj: any, newObj: any, entityName: string): string {
    const excludeKeys = ['Id'];
    const changes: string[] = [];

    // Check for boolean field changes (like IsEnabled, IsSellable, IsSeatMapped)
    const booleanFields = ['IsEnabled', 'IsSellable', 'IsActive', 'IsSeatMapped', 'IsDeleted', 'IsSynced'];
    const booleanChanges: string[] = [];
    const unchangedFields: string[] = [];

    // For AdminUser, always show Name, Phone, Email even if unchanged
    const adminUserDisplayFields = ['Name', 'Phone', 'Email'];

    for (const key in newObj) {
      if (newObj.hasOwnProperty(key) && oldObj.hasOwnProperty(key)) {
        // Skip TicketColor for VenueGallery entity
        if (entityName?.toLowerCase() === 'venuegallery' && key === 'TicketColor') {
          continue;
        }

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
            const formattedOldValue = this.formatValue(oldValue, key);
            const formattedNewValue = this.formatValue(newValue, key);
            changes.push(`${formattedKey} "${formattedOldValue}" → "${formattedNewValue}"`);
          }
        } else if (entityName?.toLowerCase() === 'adminuser' && adminUserDisplayFields.includes(key)) {
          // For AdminUser, show Name, Phone, Email even if unchanged
          const formattedKey = this.formatKey(key);
          const formattedValue = this.formatValue(newValue, key);
          unchangedFields.push(`${formattedKey}: "${formattedValue}"`);
        }
      }
    }

    // Combine unchanged fields (for AdminUser), boolean changes, and regular changes
    const allChanges = [...unchangedFields, ...booleanChanges, ...changes];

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

  formatValue(value: any, key?: string): string {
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

    if (typeof value === 'boolean') {
      return value ? 'Yes' : 'No';
    }
    if (value === null || value === undefined) {
      return 'N/A';
    }
    return String(value);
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
}