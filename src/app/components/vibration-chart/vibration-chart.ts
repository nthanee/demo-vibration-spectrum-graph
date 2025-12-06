import { Component, OnInit, ViewChild, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCardModule } from '@angular/material/card';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatChipsModule } from '@angular/material/chips';
import { MatTableModule } from '@angular/material/table';
import {
  ChartComponent,
  ApexAxisChartSeries,
  ApexChart,
  ApexXAxis,
  ApexYAxis,
  ApexStroke,
  ApexTooltip,
  ApexDataLabels,
  ApexLegend,
  ApexGrid,
  ApexMarkers,
  ApexFill,
  NgApexchartsModule
} from 'ng-apexcharts';
import { DataParserService, VibrationData } from '../../services/data-parser.service';
import { FftService, FFTResult } from '../../services/fft.service';

export type ChartOptions = {
  series: ApexAxisChartSeries;
  chart: ApexChart;
  xaxis: ApexXAxis;
  yaxis: ApexYAxis;
  stroke: ApexStroke;
  tooltip: ApexTooltip;
  dataLabels: ApexDataLabels;
  legend: ApexLegend;
  colors: string[];
  grid?: ApexGrid;
  markers?: ApexMarkers;
  fill?: ApexFill;
};

@Component({
  selector: 'app-vibration-chart',
  imports: [
    CommonModule,
    NgApexchartsModule,
    MatFormFieldModule,
    MatSelectModule,
    MatCheckboxModule,
    MatButtonToggleModule,
    MatCardModule,
    MatProgressSpinnerModule,
    MatChipsModule,
    MatTableModule
  ],
  templateUrl: './vibration-chart.html',
  styleUrl: './vibration-chart.css'
})
export class VibrationChart implements OnInit {
  @ViewChild('chart') chart!: ChartComponent;

  protected readonly availableFiles = signal<string[]>([]);
  protected readonly selectedFile = signal<string | null>(null);
  protected readonly viewMode = signal<'time' | 'frequency'>('time');
  protected readonly loading = signal<boolean>(false);
  protected readonly vibrationData = signal<VibrationData | null>(null);

  protected readonly useGForce = signal<boolean>(false);
  protected readonly detectedPeaks = signal<Array<{channel: string, frequency: number, amplitude: number}>>([]);

  protected readonly chartOptions = signal<Partial<ChartOptions>>({
    series: [],
    chart: {
      type: 'line',
      height: 500,
      zoom: {
        enabled: true
      },
      toolbar: {
        show: true
      },
      animations: {
        enabled: false
      }
    },
    stroke: {
      curve: 'straight',
      width: 2
    },
    dataLabels: {
      enabled: false
    },
    legend: {
      show: true,
      position: 'top'
    },
    grid: {
      borderColor: '#e0e0e0',
      strokeDashArray: 3
    },
    markers: {
      size: 0
    },
    xaxis: {
      title: {
        text: 'Time'
      }
    },
    yaxis: {
      title: {
        text: 'Acceleration (mm/s²)'
      }
    },
    tooltip: {
      shared: true,
      intersect: false
    },
    colors: ['#E53935', '#43A047', '#1E88E5'] // Red, Green, Blue for X, Y, Z
  });

  constructor(
    private dataParserService: DataParserService,
    private fftService: FftService
  ) {}

  ngOnInit(): void {
    this.availableFiles.set(this.dataParserService.getAvailableFiles());
  }

  protected async onFileSelected(fileName: string): Promise<void> {
    this.selectedFile.set(fileName);
    this.loading.set(true);

    try {
      const content = await this.dataParserService.loadFileFromAssets(fileName);
      const data = await this.dataParserService.parseFile(fileName, content);
      this.vibrationData.set(data);
      this.updateChart();
    } catch (error) {
      console.error('Error loading file:', error);
      alert('Failed to load file. Check console for details.');
    } finally {
      this.loading.set(false);
    }
  }

  protected onViewModeChanged(mode: 'time' | 'frequency'): void {
    this.viewMode.set(mode);
    this.updateChart();
  }

  protected updateChart(): void {
    const data = this.vibrationData();
    if (!data) return;

    const mode = this.viewMode();

    if (mode === 'time') {
      this.renderTimeDomain(data);
    } else {
      this.renderFrequencyDomain(data);
    }
  }

  private renderTimeDomain(data: VibrationData): void {
    const series: ApexAxisChartSeries = [];
    const xAxisData = data.timestamps.map((t, i) => {
      if (t instanceof Date) {
        return t.getTime();
      }
      return i; // Use index if not a date
    });

    if (data.channels.x.some(v => v !== 0)) {
      series.push({
        name: 'Ch_X',
        data: data.channels.x.map((y, i) => ({ x: xAxisData[i], y }))
      });
    }

    if (data.channels.y.some(v => v !== 0)) {
      series.push({
        name: 'Ch_Y',
        data: data.channels.y.map((y, i) => ({ x: xAxisData[i], y }))
      });
    }

    if (data.channels.z.some(v => v !== 0)) {
      series.push({
        name: 'Ch_Z',
        data: data.channels.z.map((y, i) => ({ x: xAxisData[i], y }))
      });
    }

    this.chartOptions.update(options => ({
      ...options,
      series,
      xaxis: {
        ...options.xaxis,
        type: data.timestamps[0] instanceof Date ? 'datetime' : 'numeric',
        title: {
          text: data.timestamps[0] instanceof Date ? 'Time' : 'Sample Index'
        }
      },
      yaxis: {
        ...options.yaxis,
        title: {
          text: 'Acceleration (mm/s²)'
        }
      }
    }));
  }

  private renderFrequencyDomain(data: VibrationData): void {
    const series: ApexAxisChartSeries = [];
    const sampleRate = data.metadata.sampleRate || 0.5;
    const allPeaks: Array<{channel: string, frequency: number, amplitude: number}> = [];
    const useGForce = this.useGForce();
    const gForceConversion = 9806.65; // 1G = 9806.65 mm/s²

    if (data.channels.x.some(v => v !== 0)) {
      const fftResult = this.fftService.performFFT(data.channels.x, sampleRate);
      const peaks = this.fftService.getDominantFrequencies(fftResult, 10);

      peaks.forEach(peak => {
        const amplitude = useGForce ? peak.amplitude / gForceConversion : peak.amplitude;
        allPeaks.push({channel: 'Ch_X', frequency: peak.frequency, amplitude});
      });

      series.push({
        name: 'Ch_X Spectrum',
        type: 'area',
        data: fftResult.frequencies.map((freq, i) => ({
          x: freq,
          y: useGForce ? fftResult.amplitudes[i] / gForceConversion : fftResult.amplitudes[i]
        })).filter(p => p.x <= sampleRate / 2) // Nyquist frequency
      });
    }

    if (data.channels.y.some(v => v !== 0)) {
      const fftResult = this.fftService.performFFT(data.channels.y, sampleRate);
      const peaks = this.fftService.getDominantFrequencies(fftResult, 10);

      peaks.forEach(peak => {
        const amplitude = useGForce ? peak.amplitude / gForceConversion : peak.amplitude;
        allPeaks.push({channel: 'Ch_Y', frequency: peak.frequency, amplitude});
      });

      series.push({
        name: 'Ch_Y Spectrum',
        type: 'area',
        data: fftResult.frequencies.map((freq, i) => ({
          x: freq,
          y: useGForce ? fftResult.amplitudes[i] / gForceConversion : fftResult.amplitudes[i]
        })).filter(p => p.x <= sampleRate / 2)
      });
    }

    if (data.channels.z.some(v => v !== 0)) {
      const fftResult = this.fftService.performFFT(data.channels.z, sampleRate);
      const peaks = this.fftService.getDominantFrequencies(fftResult, 10);

      peaks.forEach(peak => {
        const amplitude = useGForce ? peak.amplitude / gForceConversion : peak.amplitude;
        allPeaks.push({channel: 'Ch_Z', frequency: peak.frequency, amplitude});
      });

      series.push({
        name: 'Ch_Z Spectrum',
        type: 'area',
        data: fftResult.frequencies.map((freq, i) => ({
          x: freq,
          y: useGForce ? fftResult.amplitudes[i] / gForceConversion : fftResult.amplitudes[i]
        })).filter(p => p.x <= sampleRate / 2)
      });
    }

    // Sort peaks by amplitude and store
    allPeaks.sort((a, b) => b.amplitude - a.amplitude);
    this.detectedPeaks.set(allPeaks.slice(0, 10)); // Keep top 10

    const yAxisTitle = useGForce ? 'Vibration Level (G)' : 'Amplitude (mm/s²)';

    this.chartOptions.update(options => ({
      ...options,
      series,
      chart: {
        ...options.chart,
        type: 'area'
      },
      xaxis: {
        ...options.xaxis,
        type: 'numeric',
        title: {
          text: 'Frequency (Hz)'
        }
      },
      yaxis: {
        ...options.yaxis,
        title: {
          text: yAxisTitle
        }
      },
      markers: {
        size: 4,
        strokeWidth: 2,
        hover: {
          size: 6
        }
      }
    }));
  }
}