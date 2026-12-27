/**
 * Ground height for markers. Filled in by the 3D chunk once it has loaded, so
 * the interface can use it without pulling the terrain code into first paint.
 */
let fn: (x: number, z: number) => number = () => 0;
export const setLandAt = (f: typeof fn) => { fn = f; };
export const landAt = (x: number, z: number) => fn(x, z);
