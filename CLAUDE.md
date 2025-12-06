# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is an Angular 20.3 application designed to visualize vibration spectrum data from sensor devices. The application processes and displays accelerometer data collected from 3D vibration sensors.

## Development Commands

### Development Server
```bash
npm start
# or
ng serve
```
Access at `http://localhost:4200/`

### Build
```bash
npm run build          # Production build
npm run watch          # Development build with watch mode
```

### Testing
```bash
npm test               # Run Karma tests
```

### Code Generation
```bash
ng generate component component-name
ng generate --help     # See all available schematics
```

## Architecture

### Application Structure
- **Standalone Components**: This project uses Angular's standalone component architecture (no NgModules)
- **Entry Point**: `src/main.ts` bootstraps the `App` component using `bootstrapApplication()`
- **Root Component**: `src/app/app.ts` is the main application component
- **Routing**: Configured via `app.routes.ts` (currently empty, ready for expansion)
- **Configuration**: `app.config.ts` provides application-level configuration with zone change detection and router

### Vibration Data Format
The application processes vibration sensor data files located in `src/assets/`. These files contain:
- **Device Information**: MAC ID, PAN ID, measurement mode, date format
- **Sensor Configuration**: 3-axis accelerometer data (Ch_X, Ch_Y, Ch_Z)
- **Data Range**: ±19613 mm/s²
- **Data Format**: Semicolon-delimited CSV with timestamp and three acceleration channels
- **File Naming**: `Transmit_Streaming__Ch_{X|Y|Z}_MAC_ID___0_x_{MAC}_DD_MM_YYYY_HH_MM_SS[_partNNN].txt`

Example data structure:
```
Date; Measure  Ch_Z(mm/s²);Ch_X(mm/s²);Ch_Y(mm/s²)
12/15/2022 11:33:33 AM;7747.135;-235.356;19.613
```

### TypeScript Configuration
- **Strict Mode**: Enabled with comprehensive strict checks
- **Target**: ES2022
- **Module**: preserve
- **Angular Compiler**: Strict templates and type checking enabled
- All strict Angular compiler options are enforced

### Prettier Configuration
- Print width: 100 characters
- Single quotes enabled
- Custom HTML parser: "angular"

## Key Technical Details

1. **Signal-Based State**: The app uses Angular signals (e.g., `signal()` in the root component)
2. **Router Outlet**: Template includes `<router-outlet />` for route-based navigation
3. **Test Framework**: Jasmine + Karma for unit testing
4. **Build System**: Angular CLI with esbuild-based builder (`@angular/build:application`)
5. **Bundle Budgets**:
   - Initial: 500kB warning, 1MB error
   - Component styles: 4kB warning, 8kB error
