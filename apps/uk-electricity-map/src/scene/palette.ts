/**
 * Scene colours for each theme.
 *
 * The UI chrome uses the site's CSS custom properties directly. The 3D scene
 * cannot, so these are the equivalents: warm daylight and a pale sky in light
 * mode, dusk with lit windows and glowing lines in dark. Accent hues match
 * --accent / --accent-2 so the render and the chrome look related.
 */

export type Palette = {
  sky: string;
  fog: string;
  fogNear: number;
  fogFar: number;
  sea: string;
  seaRough: number;
  grass: string;
  grassHigh: string;
  rock: string;
  metal: string;
  concrete: string;
  building: string;
  buildingAlt: string;
  roof: string;
  window: string;
  windowEmissive: number;
  power: string;
  money: string;
  hotspot: string;
  hotspotDim: string;
  sunPosition: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  ambient: string;
  ambientIntensity: number;
};

export const palettes: Record<'light' | 'dark', Palette> = {
  light: {
    sky: '#CFE0EC',
    fog: '#D8E4EC',
    fogNear: 150,
    fogFar: 420,
    sea: '#5E8CA8',
    seaRough: 0.28,
    grass: '#7C9A62',
    grassHigh: '#93A86F',
    rock: '#8C8478',
    metal: '#9AA1A6',
    concrete: '#B6B2AA',
    building: '#D8CFC2',
    buildingAlt: '#C6BCAE',
    roof: '#8A8078',
    window: '#9FB4C4',
    windowEmissive: 0,
    power: '#FFB627',
    money: '#FF5A1F',
    hotspot: '#FF5A1F',
    hotspotDim: '#A89A8C',
    sunPosition: [-90, 80, 60],
    sunColor: '#FFF1DC',
    sunIntensity: 2.1,
    ambient: '#BFD2E0',
    ambientIntensity: 0.85,
  },
  dark: {
    sky: '#1B1B28',
    fog: '#15141C',
    fogNear: 120,
    fogFar: 360,
    sea: '#16202E',
    seaRough: 0.16,
    grass: '#2C3327',
    grassHigh: '#39402E',
    rock: '#332F2A',
    metal: '#4A4F55',
    concrete: '#45423D',
    building: '#332E29',
    buildingAlt: '#2A2622',
    roof: '#221F1C',
    window: '#FFC46B',
    windowEmissive: 1.6,
    power: '#FFC65C',
    money: '#FF7A45',
    hotspot: '#FF7A45',
    hotspotDim: '#5A5148',
    sunPosition: [-110, 34, 40],
    sunColor: '#FF9A5C',
    sunIntensity: 1.35,
    ambient: '#3A4258',
    ambientIntensity: 0.6,
  },
};
