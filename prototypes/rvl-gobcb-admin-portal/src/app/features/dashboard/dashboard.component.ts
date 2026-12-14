import { Component, OnInit, OnDestroy, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MenuItem } from 'primeng/api';
import { Subscription, debounceTime, of } from 'rxjs';
import { LayoutService } from '../../layout/service/app.layout.service';
import { CognitoService } from '../../core/services/cognito.service';
import ChartDataLabels from 'chartjs-plugin-datalabels';
import { Chart } from 'chart.js';
import { DashboardService } from './services/dashboard.service';
import { ProgramService } from '../../core/services/program.service';

Chart.register(ChartDataLabels);
@Component({
  templateUrl: './dashboard.component.html',
})
export class DashboardComponent implements OnInit, OnDestroy {
  private readonly destroyRef = inject(DestroyRef);
  documentStyle = getComputedStyle(document.documentElement);
  totalEvents: number = 0;
  unResolveIssue: number = 0;
  totalSales: number = 0;
  totalRevenues: number = 0;

  eventSalesCapacityData: any;
  eventSalesCapacityOptions: any;

  pastWeekSalesData: any;
  pastWeekSalesOptions: any;

  eventsByCategoryData: any;
  eventsByCategoryOptions: any;

  dayWiseSaleData: any;
  dayWiseSaleOptions: any;
  selectedProgramId: number = 0;

  items!: MenuItem[];


  subscription!: Subscription;

  constructor(
    public layoutService: LayoutService,
    private cognitoService: CognitoService,
    private dashboardService: DashboardService,
    private programService: ProgramService
  ) {
    this.subscription = this.layoutService.configUpdate$.pipe(debounceTime(25)).subscribe((config) => {
      this.initCharts();
    });
  }

  ngOnInit() {
    this.subscription.add(this.programService.programId$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(id => {
      this.selectedProgramId = id;
      if (id > 0) {
        this.loadTileData();
        this.loadLastWeekSeatsSaleAmount();
        this.loadUpcomingEventSaleCapacity();
        this.loadLastMonthSeatsSaleAmount();
      }
    }));

    this.loadEventByCategory();
    this.initCharts();
  }
  loadTileData() {
    this.dashboardService.getEventTileData(this.selectedProgramId).subscribe((data: any) => {
      this.totalEvents = data.totalEvents || 0;
      this.unResolveIssue = data.unResolveIssue || 0;
    });

    this.dashboardService.getBookingTileData(this.selectedProgramId).subscribe((data: any) => {
      this.totalSales = data.numberOfTotalTicketSale;
      this.totalRevenues = data.amountOfTotalTicketSale;
    });
  }

  loadEventByCategory() {
    this.dashboardService.getEventByCategoryData().subscribe((data: any) => {
      this.eventsByCategoryData = {
        labels: ['Upcoming Events', 'Past Events', 'Current Events'],
        datasets: [
          {
            data: [data.totalUpcoming, data.totalPast, data.totalRunning],
            backgroundColor: [
              this.documentStyle.getPropertyValue('--indigo-500'),
              this.documentStyle.getPropertyValue('--purple-500'),
              this.documentStyle.getPropertyValue('--teal-500'),
            ],
            hoverBackgroundColor: [
              this.documentStyle.getPropertyValue('--indigo-400'),
              this.documentStyle.getPropertyValue('--purple-400'),
              this.documentStyle.getPropertyValue('--teal-400'),
            ],
          },
        ],
      };
    });
  }
  loadUpcomingEventSaleCapacity() {
    this.dashboardService.getUpcomingEventSaleCapacityData(this.selectedProgramId).subscribe((data: any) => {
      this.eventSalesCapacityData = data;
      this.eventSalesCapacityData.datasets[0].backgroundColor = this.documentStyle.getPropertyValue('--indigo-400');
      this.eventSalesCapacityData.datasets[0].borderColor = this.documentStyle.getPropertyValue('--indigo-400');
      this.eventSalesCapacityData.datasets[0].barThickness = 25;
      this.eventSalesCapacityData.datasets[1].backgroundColor = this.documentStyle.getPropertyValue('--purple-400');
      this.eventSalesCapacityData.datasets[1].barThickness = 25;
      this.eventSalesCapacityData.datasets[1].borderColor = this.documentStyle.getPropertyValue('--purple-400');
      this.eventSalesCapacityData.datasets[2].backgroundColor = this.documentStyle.getPropertyValue('--teal-400');
      this.eventSalesCapacityData.datasets[2].borderColor = this.documentStyle.getPropertyValue('--teal-400');
      this.eventSalesCapacityData.datasets[2].barThickness = 25;
    });
  }

  loadLastWeekSeatsSaleAmount() {
    this.dashboardService.getLastWeekSeatsSaleAmountData(this.selectedProgramId).subscribe((data: any) => {
      this.pastWeekSalesData = data;
      this.pastWeekSalesData.datasets[0].backgroundColor = this.documentStyle.getPropertyValue('--primary-500');
      this.pastWeekSalesData.datasets[0].borderColor = this.documentStyle.getPropertyValue('--primary-500');
    });
  }
  loadLastMonthSeatsSaleAmount() {
    this.dashboardService.getLastMonthSeatsSaleAmountData(this.selectedProgramId).subscribe((data: any) => {
      this.dayWiseSaleData = data;
      this.dayWiseSaleData.datasets[0].backgroundColor = this.documentStyle.getPropertyValue('--primary-500');
      this.dayWiseSaleData.datasets[0].borderColor = this.documentStyle.getPropertyValue('--primary-500');
    });
  }
  initCharts() {
    const documentStyle = getComputedStyle(document.documentElement);
    const textColor = documentStyle.getPropertyValue('--text-color');
    const textColorSecondary = documentStyle.getPropertyValue('--text-color-secondary');
    const surfaceBorder = documentStyle.getPropertyValue('--surface-border');

    this.eventSalesCapacityOptions = {
      indexAxis: 'y',
      maintainAspectRatio: false,
      aspectRatio: .5,
      plugins: {
        legend: {
          labels: {
            color: textColor
          }
        },
        datalabels: {
          align: (context: any) => {
            const value = context.chart.data.datasets[0]?.data[context.dataIndex];
            if (value < 1000) {
              return 'end';
            } else {
              return 'center';
            }
          },
          color: '#000',
          font: {
            size: 18,
            weight: 'bold',
          },
        },
      },
      scales: {
        x: {
          ticks: {
            color: textColorSecondary,
            font: {
              weight: 500
            }
          },
          grid: {
            color: surfaceBorder,
            drawBorder: false
          }
        },
        y: {
          ticks: {
            color: textColorSecondary
          },
          grid: {
            color: surfaceBorder,
            drawBorder: false
          }
        }
      }
    };
    this.pastWeekSalesOptions = {
      maintainAspectRatio: false,
      aspectRatio: 1,
      responsive: true,
      plugins: {
        legend: {
          labels: {
            fontColor: textColor,
          },
        },
        datalabels: {
          color: '#fff',
          font: {
            size: 18,
            weight: 'bold',
          },
          formatter: (value: number, context: any) => {
            const ceiledValue = Math.ceil(value); // Apply ceiling
            return ceiledValue >= 1000 ? ceiledValue / 1000 + 'K' : ceiledValue;
          },
        },
      },
    };
    this.eventsByCategoryOptions = {
      responsive: true,
      layout: {
        padding: 0,
      },
      maintainAspectRatio: false,

      plugins: {
        legend: {
          position: 'right',
          labels: {
            usePointStyle: true,
            color: textColor,
          },
        },
        datalabels: {
          color: '#fff',
          font: {
            size: 18,
            weight: 'bold',
          },
          formatter: (value: number, context: any) => {
            const ceiledValue = Math.ceil(value); // Apply ceiling
            return ceiledValue >= 1000 ? ceiledValue / 1000 + 'K' : ceiledValue;
          },
        },
      },
    };
    this.dayWiseSaleOptions = {
      maintainAspectRatio: false,
      aspectRatio: 1,
      responsive: true,
      plugins: {
        datalabels: {
          align: (context: any) => {
            const dataLength = context.chart.data.datasets[0]?.data?.length || 0;
            if (context.dataIndex === 0) {
              return 'right';
            }
            else if (context.dataIndex === dataLength - 1) {
              return 'left';
            }
            return 'bottom';
          },
          font: {
            size: 18,
            weight: 'bold',
          },
          formatter: (value: number, context: any) => {
            const ceiledValue = Math.ceil(value); // Apply ceiling
            return ceiledValue >= 1000 ? ceiledValue / 1000 + 'K' : ceiledValue;
          },
        },
        legend: {
          display: false,
          labels: {
            fontColor: textColor,
          },
        },
      },
      scales: {
        x: {
          ticks: {
            color: textColorSecondary,
          },
          grid: {
            color: surfaceBorder,
            drawBorder: false,
          },
        },
        y: {
          ticks: {
            color: textColorSecondary,
          },
          grid: {
            color: surfaceBorder,
            drawBorder: false,
          },
        },
      },
    };
  }

  download() {
    const result = this.dashboardService.downloadPDF();
    of(result).subscribe({
      next: (response: any) => {
        if (!response) {
          console.error('No PDF data received');
          return;
        }
        const blob = new Blob([response], { type: 'application/pdf' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'TicketBangla_Report.pdf';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      },
      error: (error: any) => {
        console.error('Download failed', error);
      }
    });
  }
  ngOnDestroy() {
    if (this.subscription) {
      this.subscription.unsubscribe();
    }
  }
}
