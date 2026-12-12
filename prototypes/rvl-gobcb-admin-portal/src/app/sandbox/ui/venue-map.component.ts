// GOBCB sandbox — venue map panel beside the Configure Venue Layout table.
// SANDBOX-ONLY component: none of this exists in the real portal.
//
// Draws the venue's own SVG map. Hovering a gallery/block/level row lights up its
// region; clicking a region expands and opens the matching row. The map is rendered
// in a frame from an in-memory copy of the SVG (so clip paths and styles are kept
// exactly as drawn), with anything that could run code removed first.

import { AfterViewChecked, Component, ElementRef, EventEmitter, Input, NgZone, OnChanges, OnDestroy, Output, SimpleChanges, ViewChild } from '@angular/core';import { ButtonModule } from 'primeng/button';
import { svgKeyMatches } from '../rules/svg';

const HIGHLIGHT = '#015B96';

/** Remove the parts of an uploaded map that could execute when rendered in a frame. */
function scrub(svgText: string): string {
  return svgText
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject\b[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*')/gi, '');
}

@Component({
  selector: 'app-sandbox-venue-map',
  standalone: true,
  imports: [ButtonModule],
  template: `
    <div class="map-card">
      <div class="flex justify-content-between align-items-center px-3 py-2">
        <span class="font-semibold"><i class="pi pi-map mr-2"></i>Venue map
          <span class="text-sm font-normal" style="color: var(--text-color-secondary)">(prototype)</span></span>
        <button pButton type="button" class="p-button-text p-button-rounded p-button-sm"
          [icon]="collapsed ? 'pi pi-chevron-up' : 'pi pi-chevron-down'"
          [attr.aria-label]="collapsed ? 'Expand the venue map' : 'Collapse the venue map'"
          (click)="collapsed = !collapsed"></button>
      </div>
      @if (!collapsed) {
        @if (hasMap) {
          <iframe #frame title="Venue map" class="map-frame" [class.hidden]="collapsed" (load)="onFrameLoad()"></iframe>
          <div class="text-xs px-3 pb-2" style="color: var(--text-color-secondary)">
            Hover a row in the table to find its region. Click a region to open its row.
          </div>
        } @else {
          <div class="text-sm p-3" style="color: var(--text-color-secondary)">This venue has no SVG map.</div>
        }
      }
    </div>
  `,
  styles: `
    :host { display: block; position: sticky; top: 1rem; width: 24rem; flex-shrink: 0; }
    .map-card { background: var(--surface-card, #fff); border: 1px solid var(--surface-border, #e0e0e0);
      border-radius: var(--border-radius, 6px); box-shadow: 0 8px 24px rgba(0, 0, 0, 0.14); overflow: hidden; }
    .map-frame { width: 100%; height: 20rem; border: 0; display: block; background: #fff; }
    .hidden { display: none; }
    @media (max-width: 1500px) {
      :host { position: static; width: 100%; }
      .map-frame { height: 26rem; }
    }
  `,
})
export class SandboxVenueMapComponent implements AfterViewChecked, OnChanges, OnDestroy {
  /** The venue's map as the API returns it: a data: URL (decoded here) or a URL that is fetched. */
  @Input() svgMapImage = '';
  /** SVG key of the gallery/block/level row the pointer is on in the layout table. */
  @Input() highlightKey = '';
  /** SVG id of the region that was clicked. */
  @Output() regionSelected = new EventEmitter<string>();

  @ViewChild('frame') frame?: ElementRef<HTMLIFrameElement>;
  hasMap = false;
  collapsed = false;

  private hovered = '';
  private objectUrl: string | null = null;
  private loadToken = 0;

  constructor(private readonly ngZone: NgZone) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['svgMapImage']) void this.load();
    else this.paint();
  }

  ngOnDestroy(): void {
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
  }

  private async load(): Promise<void> {
    const token = ++this.loadToken;
    this.hasMap = false;
    if (!this.svgMapImage) return;
    let svgText = '';
    try {
      svgText = this.svgMapImage.startsWith('data:')
        ? decodeURIComponent(this.svgMapImage.slice(this.svgMapImage.indexOf(',') + 1))
        : await (await fetch(this.svgMapImage)).text();
    } catch {
      return;
    }
    if (token !== this.loadToken || !svgText) return;
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = URL.createObjectURL(new Blob([scrub(svgText)], { type: 'image/svg+xml' }));
    this.hasMap = true;
  }

  /** Point the frame at the map whenever a frame is (re)created — it is set here, not by binding, because the URL is a local blob. */
  ngAfterViewChecked(): void {
    const frame = this.frame?.nativeElement;
    if (frame && this.objectUrl && frame.src !== this.objectUrl) frame.src = this.objectUrl;
  }

  /** Once the map document is in the frame: make its regions interactive and paint the current highlight. */
  onFrameLoad(): void {
    const doc = this.frame?.nativeElement.contentDocument;
    const root = doc?.documentElement;
    if (!doc || !root || root.nodeName.toLowerCase() !== 'svg') return;
    const style = doc.createElementNS('http://www.w3.org/2000/svg', 'style');
    style.textContent = 'svg{width:100%;height:auto;display:block} [id]{cursor:pointer;transition:fill .15s ease}';
    root.insertBefore(style, root.firstChild);
    root.querySelectorAll('[id]').forEach((element: Element) => {
      // The map lives in its own document, so its events arrive outside Angular's zone.
      element.addEventListener('mouseenter', () => this.ngZone.run(() => this.setHover(element.id)));
      element.addEventListener('mouseleave', () => this.ngZone.run(() => this.setHover('')));
      element.addEventListener('click', () => this.ngZone.run(() => this.regionSelected.emit(element.id)));
    });
    this.paint();
  }

  private setHover(id: string): void {
    this.hovered = id;
    this.paint();
  }

  private paint(): void {
    const root = this.frame?.nativeElement.contentDocument?.documentElement;
    if (!root) return;
    const key = this.hovered || this.highlightKey;
    root.querySelectorAll('[id]').forEach(element => {
      const shape = element as SVGGraphicsElement;
      // Remember the fill as drawn, so a highlight can be undone.
      if (shape.dataset['sandboxFill'] === undefined) shape.dataset['sandboxFill'] = shape.style.fill;
      const active = !!key && svgKeyMatches(key, shape.id);
      shape.style.fill = active ? HIGHLIGHT : (shape.dataset['sandboxFill'] as string);
      shape.style.opacity = active ? '0.92' : '';
    });
  }
}
