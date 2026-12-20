import type { SfxName } from '../fx';

export type ReelSkin = [sky:string, light:string, metal:string, horizon:string, crest:string, rays:number, sound:SfxName];
const sun='M0 -26 6 -13 19 -19 13 -6 26 0 13 6 19 19 6 13 0 26 -6 13 -19 19 -13 6 -26 0 -13 -6 -19 -19 -6 -13Z';
const pyramid='M-40 0 0 -56 40 0Z';
const towers='M-38 0V-30H-20V-64H-6V-42H12V-80H25V-16H38V0Z';
const peaks='M-40 0 -20 -51 -7 -26 12 -78 40 0Z';
const seven='M-19 -20H20V-10L0 23H-15L6 -9H-19Z';
export const skins: Record<string,ReelSkin> = {
  'midnight-triple-align':['#100935','#6553e2','#efbaff',towers,seven,5,'pop'],
  'golden-celestial-seal':['#392018','#eeb042','#fffac5','M-40 0V-55H-28V-12H28V-55H40V0Z',sun,24,'level'],
};
