// GOBCB sandbox — "Use a sample SVG" on Create Venue.
// SANDBOX-ONLY component: none of this exists in the real portal.
//
// Lets a reviewer start the SVG-based venue flow without a file at hand: picking a
// sample hands Create Venue the same File an upload would, so everything after it
// (key extraction, the gallery/block/level skeleton, the layout page) is the real flow.
// Uploading a file by hand still works.

import { Component, EventEmitter, Output } from '@angular/core';
import { DropdownModule } from 'primeng/dropdown';
import { SAMPLE_VENUES } from '../seed/venue-svg';

@Component({
  selector: 'app-sandbox-sample-svg',
  standalone: true,
  imports: [DropdownModule],
  template: `
    <div class="flex flex-wrap align-items-center gap-2 mb-2">
      <span class="text-sm" style="color: var(--text-color-secondary)">Prototype: or start from a sample venue map</span>
      <p-dropdown [options]="samples" optionLabel="name" placeholder="Use a sample SVG" [style]="{ width: '24rem' }"
        (onChange)="pick($event.value)"></p-dropdown>
    </div>
  `,
})
export class SandboxSampleSvgComponent {
  @Output() filePicked = new EventEmitter<File>();
  readonly samples = SAMPLE_VENUES;

  pick(sample: { svg: string; fileName: string } | null): void {
    if (!sample) return;
    this.filePicked.emit(new File([sample.svg], sample.fileName, { type: 'image/svg+xml' }));
  }
}
