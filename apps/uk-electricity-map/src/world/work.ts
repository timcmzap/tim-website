/** The jobs that can be handed to another thread. Each takes and gives back plain data. */
import { G, type Pixels } from './texgen';
import { heights } from './relief';

export type Jobs = {
  texture: [{ name: string; args: unknown[] }, Pixels];
  heights: [null, Float32Array];
};
export const work: { [K in keyof Jobs]: (arg: Jobs[K][0]) => Jobs[K][1] } = {
  texture: ({ name, args }) => (G as unknown as Record<string, (...a: unknown[]) => Pixels>)[name](...args),
  heights: () => heights().slice(),
};
