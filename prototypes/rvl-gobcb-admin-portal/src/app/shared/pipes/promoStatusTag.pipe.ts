import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'promoStatusTag'
})
export class PromoStatusTagPipe implements PipeTransform {
  transform(status: string): { severity: string; value: string; styles: { background: string; color: string; border: string; borderRadius: string; padding: string } } {
    switch (status?.toLowerCase()) {
      case 'active':
        return { severity: 'success', value: 'Active', styles: { background: '#D1FAE5', color: '#065F46', border: '1px solid #065F46', borderRadius: '6px', padding: '3px 6px' } };
      case 'expired':
        return { severity: 'error', value: 'Expired', styles: { background: '#FCD8D8', color: '#9B2C2C', border: '1px solid #9B2C2C', borderRadius: '6px', padding: '3px 6px' } };
      case 'limitreached':
        return { severity: 'warning', value: 'Limit Reached', styles: { background: '#FEF3C7', color: '#B45309',  border: '1px solid #B45309', borderRadius: '6px', padding: '3px 6px' } };
      case 'upcoming':
        return { severity: 'info', value: 'Upcoming', styles: { background: '#B9D6F9', color: '#2C5282', border: '1px solid #2C5282', borderRadius: '6px', padding: '3px 6px' } };
      default:
        return { severity: 'secondary', value: 'Unknown', styles: { background: '#E5E5E5', color: '#9E9E9E', border: '1px solid #9E9E9E', borderRadius: '6px', padding: '3px 6px' } };
    }
  }
}