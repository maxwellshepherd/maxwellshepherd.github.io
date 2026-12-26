/** Everything that belongs to this one place: light, viewpoints, limits. Distances here are feet in drawing axes (x east, y north, z up), converted by at(). */
export const FT = .3048;
/** feet + compass direction (0 north, 90 east) + tilt -> viewer pose */
export const at = (x, y, z, az = 0, pitch = -4) => ({ position: [x * FT, z * FT, -y * FT], yaw: -az, pitch });
export const VIEWS = {
  garden: { label: 'Garden', group: 'Outside', ...at(17, 52, -1.1, 222, 6) },
  lounge: { label: 'Deck: lounge', group: 'Deck', ...at(-12.5, 25.5, 8.95, 150, -9) },
  dining: { label: 'Deck: dining side', group: 'Deck', ...at(-3, 6, 8.95, 318, -7) },
  skylights: { label: 'Below the skylights', group: 'Deck', state: 'after', ...at(-12.5, 21.5, 8.95, 9, 24) },
  upper: { label: 'Upper deck', group: 'Deck', ...at(-22.4, 24.5, 19.45, 62, -14) },
  patio: { label: 'Patio', group: 'Garden', ...at(1.6, 44.5, 0, 312, -3) },
  firepit: { label: 'Fire pit', group: 'Garden', ...at(-10.5, 55.5, 0, 48, -6) },
  pavilion: { label: 'Pavilion', group: 'Garden', ...at(-1, 80, -.6, 205, 1) },
  bay: { label: 'By the fence', group: 'Garden', ...at(19, 30, -1.7, 92, -4) },
  dock: { label: 'Dock', group: 'Shore', ...at(196, 7.3, -20.95, 268, 6) },
  entrance: { label: 'Motor court', group: 'Street side', ...at(-86, 74, 8.2, 158, 2) },
  frontdoor: { label: 'Front door', group: 'Street side', ...at(-70, 52, 7.1, 110, 4) },
};
export const START = 'garden', ORBIT = { yaw: 62, pitch: -27, dist: 62, target: [-3, 2, -9], min: 7, max: 260 };
export const WATER_Y = -29 * FT;
/** the live shadow map covers the house and garden finely (near) and everything else coarsely (far). metres: [x0,x1,y0,y1,z0,z1] */
export const SHADOW = { near: [-31, 12.5, -2, 11, -34, 10], far: [-105, 76, -10, 14, -92, 88], dock: [35, 84, -9.5, 2.5, -13, 9] };
/**
 * sun: compass azimuth and height in degrees. sky / bounce / lamp: strength and colour of the three baked light layers. env: strength of reflections of the sky. exp: exposure outdoors.
 */
export const TIMES = {
  sunrise: { label: 'Sunrise', sky: [0, 1, 0], rise: 1, sun: [72, 7], sunCol: [1, .66, .34], sunI: 4.0, skyL: [.88, .85, .96], bounceL: [.42, .27, .15], lamp: .55, lampGain: 1.6, glow: .5, exp: 1.12, haze: [.60, .53, .52], fog: 1.5e-4, amb: [.24, .24, .28], water: [.42, .47, .54], veg: [.36, .36, .38], vegK: [.9, .6, -1.2, .8] },
  day: { label: 'Day', sky: [1, 0, 0], rise: 0, sun: [109, 53], sunCol: [1, .94, .84], sunI: 4.2, skyL: [1.69, 1.67, 1.64], bounceL: [1.8, 1.72, 1.58], lamp: 0, glow: .12, exp: 1.10, haze: [.40, .50, .66], fog: 1.05e-4, amb: [.36, .42, .52], water: [1, 1, 1], veg: [.36, .370, .318], vegK: [.66, .3, -1.2, 1] },
  sunset: { label: 'Sunset', sky: [0, 1, 0], rise: .55, sun: [284, 5.5], sunCol: [1, .54, .27], sunI: 1.8, skyL: [1.16, 1.02, 1.14], bounceL: [.46, .28, .17], lamp: .75, lampGain: 1.8, glow: .7, exp: 2.0, haze: [.58, .48, .47], fog: 1.6e-4, amb: [.24, .21, .27], water: [.46, .46, .52], veg: [.34, .33, .36], vegK: [1.1, .6, -1.2, .8] },
  night: { label: 'Night', sky: [0, 0, 1], rise: 0, sun: [150, 38], sunCol: [.80, .86, 1], sunI: .05, skyL: [.060, .052, .046], bounceL: [.030, .030, .034], lamp: 1, lampGain: 7, glow: 1, exp: 2.3, haze: [.032, .035, .041], fog: 2.0e-4, amb: [.021, .022, .026], water: [.05, .06, .085], veg: [.24, .23, .21], vegK: [1, 0, -1.2, 1] },
};
export const LOOKS = { natural: { film: .85, contrast: 1.0, exp: 1, sat: 1.04 }, classic: { film: 0, contrast: 1, exp: 1.12, sat: 1.05 } };
export const QUALITY = {
  low: { shadow: 2048, farShadow: 1024, ratio: 1.5, msaa: 4, bloom: false, probe: 128, aniso: 4, full: false, lod: .55 },
  medium: { shadow: 4096, farShadow: 2048, ratio: 1.25, msaa: 4, bloom: true, ao: .5, probe: 256, aniso: 8, full: false, lod: .8 },
  high: { shadow: 8192, farShadow: 4096, ratio: 2, min: 1, msaa: 4, bloom: true, ao: .5, probe: 1024, mirror: .46, aniso: 16, full: true, lod: .70 },
};
/** guided tour. path: [second, camera x, y, z, looked-at x, y, z] in feet on the drawing axes (x east, y north, z up from the patio); states: [second, state] */
export const TOUR = {
  length: 124,
  states: [[0, 'before'], [9, 'after'], [30, 'before'], [38, 'after'], [66, 'before'], [73, 'after'], [96, 'before'], [106, 'after'], [119, 'before']],
  path: [
    [0, 19, 53, 4.2, -9, 15, 11], [7, 19, 44, 4, -8, 15, 11], [14, 18.5, 34, 4, -4, 14, 11], [19, 16.5, 29.5, 4.4, -3, 13, 11], [23, 8.4, 25.6, 6.9, 2, 13, 9.5], [26.5, 7.6, 20.5, 10.3, -4, 13, 11], [29.5, 6.2, 15.3, 12.2, -14, 16, 12.5], [34, -.4, 15.4, 14.1, -20, 20, 13.5], [40, -5, 10, 14.1, -19, 26, 13.6],
    [47, -4.2, 5.2, 14.1, -14, 24, 14.5], [54, -4.4, 12, 14.1, -21, 24, 14], [60, -12.6, 18.6, 14.1, -3, 34, 13.6], [66, -12.2, 24.6, 14.1, 6, 16, 13], [71, -10, 16.6, 14.1, 20, 24, 10], [76, -3, 15.1, 14.1, 40, 28, 4], [81, 3.2, 14.9, 13.4, 60, 22, 2], [85, 7.6, 17.6, 11.4, 30, 42, 1.5], [88.5, 7.7, 23, 8.8, 14, 52, 1],
    [92, 10, 30.5, 5.2, -6, 62, 2], [97, 10.4, 42, 4.2, -14, 40, 7], [101, 16, 52, 5, -14, 26, 9], [105.5, 25, 48, 12, -12, 20, 10], [111, 33, 34, 19, -11, 16, 9], [116, 33, 47, 14, -11, 18, 9], [120, 26, 53, 7.5, -10, 17, 10]
  ]
};
