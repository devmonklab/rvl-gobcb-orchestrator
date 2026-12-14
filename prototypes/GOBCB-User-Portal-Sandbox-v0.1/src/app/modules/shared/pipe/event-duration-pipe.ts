import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'eventDurationPipe',
})
export class EventDurationPipe implements PipeTransform {
  transform(start: string | Date, end: string | Date): string {
    var duration: string = '';
    const startDate = new Date(start);
    const endDate = new Date(end);
    const durationInMilliseconds = endDate.getTime() - startDate.getTime();
    const totalMinutes = Math.floor(durationInMilliseconds / (1000 * 60));
    const hours = Math.floor(totalMinutes / 60);

    const minutes = totalMinutes % 60;
    if (hours > 0 && minutes > 0) {
      duration = `${hours}h ${minutes}Min`;
    } else if (hours > 0) {
      duration = `${hours} Hours`;
    } else if (minutes > 0) {
      duration = `${minutes} minutes`;
    }

    return duration;
  }
}
