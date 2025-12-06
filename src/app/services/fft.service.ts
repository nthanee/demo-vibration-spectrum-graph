import { Injectable } from '@angular/core';
import FFT from 'fft.js';

export interface FFTResult {
  frequencies: number[];
  amplitudes: number[];
  sampleRate: number;
}

@Injectable({
  providedIn: 'root'
})
export class FftService {

  /**
   * Perform FFT on time-domain data
   * @param data Time-domain signal data
   * @param sampleRate Sample rate in Hz (default: 0.5 Hz based on 2-second intervals)
   * @returns FFT result with frequencies and amplitudes
   */
  performFFT(data: number[], sampleRate: number = 0.5): FFTResult {
    if (data.length === 0) {
      return { frequencies: [], amplitudes: [], sampleRate };
    }

    // Find next power of 2 for FFT size
    const fftSize = this.nextPowerOf2(data.length);
    const fft = new FFT(fftSize);

    // Prepare input: pad with zeros if necessary
    const input = new Array(fftSize * 2).fill(0);

    // Apply Hanning window and copy data
    for (let i = 0; i < data.length; i++) {
      const window = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (data.length - 1)));
      input[i * 2] = data[i] * window; // Real part
      input[i * 2 + 1] = 0; // Imaginary part
    }

    // Perform FFT
    const output = fft.createComplexArray();
    fft.transform(output, input);

    // Calculate magnitudes and frequencies
    const halfSize = fftSize / 2;
    const frequencies: number[] = [];
    const amplitudes: number[] = [];

    for (let i = 0; i < halfSize; i++) {
      // Frequency bin
      const frequency = (i * sampleRate) / fftSize;
      frequencies.push(frequency);

      // Magnitude: sqrt(real^2 + imag^2)
      const real = output[i * 2];
      const imag = output[i * 2 + 1];
      const magnitude = Math.sqrt(real * real + imag * imag) / fftSize;

      // Normalize and convert to acceleration units
      amplitudes.push(magnitude * 2); // Multiply by 2 for single-sided spectrum
    }

    return {
      frequencies,
      amplitudes,
      sampleRate
    };
  }

  /**
   * Calculate Power Spectral Density (PSD)
   * @param data Time-domain signal data
   * @param sampleRate Sample rate in Hz
   * @returns PSD result with frequencies and power values
   */
  calculatePSD(data: number[], sampleRate: number = 0.5): FFTResult {
    const fftResult = this.performFFT(data, sampleRate);

    // Convert amplitude to power (magnitude squared)
    const power = fftResult.amplitudes.map(amp => amp * amp);

    return {
      frequencies: fftResult.frequencies,
      amplitudes: power,
      sampleRate
    };
  }

  /**
   * Find the next power of 2 greater than or equal to n
   */
  private nextPowerOf2(n: number): number {
    return Math.pow(2, Math.ceil(Math.log2(n)));
  }

  /**
   * Calculate dominant frequencies from FFT result
   * @param fftResult FFT result
   * @param topN Number of top frequencies to return
   * @returns Array of {frequency, amplitude} objects sorted by amplitude
   */
  getDominantFrequencies(fftResult: FFTResult, topN: number = 5): Array<{frequency: number, amplitude: number}> {
    const peaks: Array<{frequency: number, amplitude: number}> = [];

    for (let i = 0; i < fftResult.frequencies.length; i++) {
      peaks.push({
        frequency: fftResult.frequencies[i],
        amplitude: fftResult.amplitudes[i]
      });
    }

    // Sort by amplitude (descending) and take top N
    return peaks
      .sort((a, b) => b.amplitude - a.amplitude)
      .slice(0, topN)
      .filter(peak => peak.amplitude > 0); // Filter out zero amplitudes
  }
}
