import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-media-configuration',
  standalone: false,
  templateUrl: './media-configuration.component.html',
  styleUrl: './media-configuration.component.scss'
})
export class MediaConfigurationComponent implements OnInit {
  activeIndex: number = 0;

  constructor(private route: ActivatedRoute) { }

  ngOnInit() {
    this.route.fragment.subscribe(fragment => {
      if (fragment === 'hero-banner') {
        this.activeIndex = 0; 
      } else if (fragment === 'sponsors-banner') {
        this.activeIndex = 1; 
      } else if (fragment === 'graffiti-banner') {
        this.activeIndex = 2; 
      } else if (fragment === 'advertisement-banner') {
        this.activeIndex = 3; 
      } else if (fragment === 'gallery-page') {
        this.activeIndex = 4; 
      } else if (fragment === 'contact-us') {
        this.activeIndex = 5; 
      } else if (fragment === 'registration') {
        this.activeIndex = 7; 
      }

    });
  }
}
