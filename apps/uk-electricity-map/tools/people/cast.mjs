/**
 * Who is who. `id` is the name used in the scene, `from` the Rocketbox folder,
 * `tex` the prefix on its images. `acts` lists what each person needs to be able
 * to do: each one becomes a small movement file.
 *
 * `far` lists the poses baked into one small file of tiny figures, for people seen
 * through the windows from across the park.
 *
 * Poses: type, mouse, think, talk (seated); stand, tablet, point, walk (standing).
 */
export const CAST = [
  { id: 'sam', from: 'Professions/Construction_Male_08', acts: ['tablet'], far: [], vest: true },
  { id: 'ana', from: 'Adults/Female_Adult_05', acts: ['mouse'], far: ['type', 'mouse'] },
  { id: 'noor', from: 'Adults/Female_Adult_06', acts: ['mouse'], far: ['type'], tuck: 0.085 },
  { id: 'kate', from: 'Adults/Female_Adult_09', acts: ['stand'], far: ['stand', 'walk'] },
  { id: 'jo', from: 'Adults/Female_Adult_14', acts: ['type'], far: ['think', 'tablet'] },
  { id: 'meg', from: 'Adults/Female_Adult_15', acts: ['type'], far: ['type'] },
  { id: 'ruth', from: 'Professions/Business_Female_01', acts: ['point'], far: ['stand', 'walk'] },
  { id: 'dan', from: 'Adults/Male_Adult_02', acts: ['type'], far: ['type', 'walk'] },
  { id: 'alan', from: 'Adults/Male_Adult_03', acts: ['stand'], far: ['mouse', 'stand'] },
  { id: 'luis', from: 'Adults/Male_Adult_07', acts: ['think'], far: ['think', 'walk'] },
  { id: 'kei', from: 'Adults/Male_Adult_10', acts: ['type'], far: ['mouse'] },
  { id: 'ben', from: 'Adults/Male_Adult_12', acts: ['talk'], far: ['talk', 'type', 'tablet'] },
];
