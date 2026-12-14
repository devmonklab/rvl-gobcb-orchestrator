import { HttpClient } from '@angular/common/http';
import { Component, inject, Input, OnInit } from '@angular/core';
import { EventSegment } from '../../models/home-event';

@Component({
  selector: 'app-event-segments',
  templateUrl: './event-segments.component.html',
  styleUrls: ['./event-segments.component.scss'],
  standalone: false,
})
export class EventSegmentsComponent {
  graffitiImages: string[] = [
    'assets/icons/homepage/graffiti.png',
    'assets/icons/gallery/gl1.png',
    'assets/icons/gallery/gl2.png',
    'assets/icons/gallery/gl3.png',
    'assets/icons/gallery/gl4.png',
    'assets/icons/gallery/g5.png',
    'assets/icons/gallery/g6.png',
  ];
  @Input() segments!: EventSegment[];

  ngOnDestroy() {}
}
