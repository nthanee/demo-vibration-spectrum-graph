import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { VibrationChart } from './components/vibration-chart/vibration-chart';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, VibrationChart],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  // Main application component
}
