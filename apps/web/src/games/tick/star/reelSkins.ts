import type { SfxName } from '../fx';

export type ReelSkin = [sky:string, light:string, metal:string, horizon:string, crest:string, rays:number, sound:SfxName];
const sun='M0 -26 6 -13 19 -19 13 -6 26 0 13 6 19 19 6 13 0 26 -6 13 -19 19 -13 6 -26 0 -13 -6 -19 -19 -6 -13Z';
const pyramid='M-40 0 0 -56 40 0Z';
const towers='M-38 0V-30H-20V-64H-6V-42H12V-80H25V-16H38V0Z';
const peaks='M-40 0 -20 -51 -7 -26 12 -78 40 0Z';
const seven='M-19 -20H20V-10L0 23H-15L6 -9H-19Z';
export const skins: Record<string,ReelSkin> = {
  'vintage-symbol-align':['#401c1b','#d97d4e','#ffecbc','M-40 0V-43Q0 -72 40 -43V0Z',seven,18,'coin'],
  'gilded-triple-align':['#222038','#c18529','#fff09b',pyramid,seven,9,'great'],
  'molten-triple-align':['#3b0a18','#ff3400','#ffbb42',peaks,seven,13,'boom'],
  'quantum-symbol-circuit':['#09154a','#1b75ff','#57fffa',towers,'M-2 -24H17L5 -5H20L-13 26 -5 5H-19Z',4,'select'],
  'twin-crystal-alignment':['#261349','#cc52ea','#afffff',peaks,'M-23 -6 -10 -19H10L23 -6 0 22Z',6,'merge'],
  'midnight-triple-align':['#100935','#6553e2','#efbaff',towers,seven,5,'pop'],
  'golden-celestial-seal':['#392018','#eeb042','#fffac5','M-40 0V-55H-28V-12H28V-55H40V0Z',sun,24,'level'],
};
