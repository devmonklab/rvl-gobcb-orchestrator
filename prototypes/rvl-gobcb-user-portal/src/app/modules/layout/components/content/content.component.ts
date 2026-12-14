import { Component, ViewEncapsulation } from '@angular/core';

@Component({
  selector: 'app-content',
  template: `
    <div class="w-full">
      <router-outlet />
    </div>
  `,
  styleUrls: ['./content.component.scss'],
  encapsulation: ViewEncapsulation.None,
  standalone: false,
})
export class ContentComponent {
  constructor() {}

  ngOnDestroy() {}
}
