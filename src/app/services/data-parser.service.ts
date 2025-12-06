import { Injectable } from '@angular/core';

export interface VibrationData {
  timestamps: (Date | number)[];
  channels: {
    x: number[];
    y: number[];
    z: number[];
  };
  metadata: {
    fileName: string;
    deviceInfo?: string;
    sampleRate?: number;
    range?: string;
  };
}

@Injectable({
  providedIn: 'root'
})
export class DataParserService {

  /**
   * Parse vibration data file content
   * Supports both multi-channel and single-channel formats
   */
  async parseFile(fileName: string, content: string): Promise<VibrationData> {
    const lines = content.split('\n').filter(line => line.trim().length > 0);

    // Check if this is Format 1 (multi-channel with headers)
    // Multi-channel files have a specific header line: "Date; Measure - Ch_Z [mm/s²]; ..."
    if (lines.some(line => line.includes('Date; Measure'))) {
      return this.parseMultiChannelFormat(fileName, lines);
    } else {
      // Format 2 (single channel, with or without headers)
      return this.parseSingleChannelFormat(fileName, lines);
    }
  }

  /**
   * Parse Format 1: Multi-channel file with headers
   * Example: MAC_ID___0_x_A81B6A6A68F50000_LowDutyCycle_12_15_2022_11_33_32_AM.txt
   */
  private parseMultiChannelFormat(fileName: string, lines: string[]): VibrationData {
    const metadata: VibrationData['metadata'] = { fileName };
    const timestamps: Date[] = [];
    const channels = { x: [] as number[], y: [] as number[], z: [] as number[] };

    let dataStartIndex = 0;

    // Parse metadata from headers
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();

      if (line.includes('BeanDevice')) {
        metadata.deviceInfo = line.split(':')[1]?.trim();
      } else if (line.includes('Range for accelerometer')) {
        metadata.range = line.split(':')[1]?.trim();
      } else if (line.includes('Data acquisition cycle')) {
        const cycle = parseInt(line.split(':')[1]?.trim() || '1');
        metadata.sampleRate = cycle > 0 ? 1 / cycle : 0.5; // Hz
      } else if (line.includes('Date; Measure')) {
        // This is the header line, data starts next
        dataStartIndex = i + 1;
        break;
      }
    }

    // Parse data lines
    for (let i = dataStartIndex; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line || line.startsWith('---')) continue;

      const parts = line.split(';').map(p => p.trim());
      if (parts.length >= 4) {
        // Format: Date; Ch_Z; Ch_X; Ch_Y
        try {
          const timestamp = new Date(parts[0]);
          if (!isNaN(timestamp.getTime())) {
            timestamps.push(timestamp);
            channels.z.push(parseFloat(parts[1]) || 0);
            channels.x.push(parseFloat(parts[2]) || 0);
            channels.y.push(parseFloat(parts[3]) || 0);
          }
        } catch (e) {
          console.warn(`Failed to parse line ${i}: ${line}`);
        }
      }
    }

    return {
      timestamps,
      channels,
      metadata
    };
  }

  /**
   * Parse Format 2: Single channel file without headers
   * Example: Transmit_Streaming__Ch_X_MAC_ID___0_x_A81B6A6A68F50000_17_10_2025_06_31_44_part001.txt
   */
  private parseSingleChannelFormat(fileName: string, lines: string[]): VibrationData {
    const metadata: VibrationData['metadata'] = { fileName };
    const timestamps: number[] = [];
    const channels = { x: [] as number[], y: [] as number[], z: [] as number[] };

    // Determine which channel based on filename
    const channelMatch = fileName.match(/Ch_([XYZ])/i);
    const channel = channelMatch ? channelMatch[1].toLowerCase() as 'x' | 'y' | 'z' : 'x';

    // Parse data lines
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      const parts = trimmed.split(';');
      if (parts.length >= 2) {
        const index = parseInt(parts[0]);
        const value = parseFloat(parts[1]);

        if (!isNaN(index) && !isNaN(value)) {
          timestamps.push(index);

          // Set value for the appropriate channel
          if (channel === 'x') {
            channels.x.push(value);
            channels.y.push(0);
            channels.z.push(0);
          } else if (channel === 'y') {
            channels.x.push(0);
            channels.y.push(value);
            channels.z.push(0);
          } else {
            channels.x.push(0);
            channels.y.push(0);
            channels.z.push(value);
          }
        }
      }
    }

    // Estimate sample rate from indices
    if (timestamps.length > 1) {
      const avgInterval = (timestamps[timestamps.length - 1] - timestamps[0]) / timestamps.length;
      metadata.sampleRate = avgInterval > 0 ? 1 / avgInterval : 1;
    }

    return {
      timestamps,
      channels,
      metadata
    };
  }

  /**
   * Load file from public folder
   */
  async loadFileFromAssets(fileName: string): Promise<string> {
    const response = await fetch(`/${fileName}`);
    if (!response.ok) {
      throw new Error(`Failed to load file: ${fileName}`);
    }
    return await response.text();
  }

  /**
   * Get list of available data files
   */
  getAvailableFiles(): string[] {
    return [
      'MAC_ID___0_x_A81B6A6A68F50000_LowDutyCycle_12_15_2022_11_33_32_AM.txt',
      'Transmit_Streaming__Ch_X_MAC_ID___0_x_A81B6A6A68F50000_17_10_2025_06_31_44_part001.txt',
      'Transmit_Streaming__Ch_Y_MAC_ID___0_x_A81B6A6A68F50000_17_10_2025_06_31_44.txt',
      'Transmit_Streaming__Ch_Z_MAC_ID___0_x_A81B6A6A68F50000_17_10_2025_06_31_44_part001.txt'
    ];
  }
}
