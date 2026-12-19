import type { SfxName } from '../fx';

export type ReelSkin = [sky:string, light:string, metal:string, horizon:string, crest:string, rays:number, sound:SfxName];
const sun='M0 -26 6 -13 19 -19 13 -6 26 0 13 6 19 19 6 13 0 26 -6 13 -19 19 -13 6 -26 0 -13 -6 -19 -19 -6 -13Z';
const pyramid='M-40 0 0 -56 40 0Z';
const towers='M-38 0V-30H-20V-64H-6V-42H12V-80H25V-16H38V0Z';
const peaks='M-40 0 -20 -51 -7 -26 12 -78 40 0Z';
const seven='M-19 -20H20V-10L0 23H-15L6 -9H-19Z';
export const skins: Record<string,ReelSkin> = {
  'mummy-relic-vault':['#142840','#ff8840','#ffd673',pyramid,'M-4 24V3H-18V-4H-6C-32 -35 32 -35 6 -4H18V3H4V24Z M0 -7Q12 -21 0 -21Q-12 -21 0 -7Z',12,'coin'],
  'pepper-triple-heat':['#410b36','#ff382b','#b4ff74','M-35 0Q0 -83 35 0Z','M-21 19Q0 13 -3 -9Q0 -23 10 -15L16 -25 21 -22 14 -11Q25 16 -21 19Z',5,'pop'],
  'jade-palace-relics':['#052e39','#13ceb1','#ffe197','M-20 0V-28H-40L-14 -43H-29L0 -72 29 -43H14L40 -28H20V0Z','M-19 20V-7H-25L0 -23 25 -7H19V20H6V2H-6V20Z',8,'good'],
  'sunstone-vault':['#412030','#ff713a','#ffdf58',peaks,sun,16,'coin'],
  'celestial-fortune-seals':['#12194c','#8852f2','#ffe483','M-36 0A36 36 0 0 1 36 0Z',sun,7,'great'],
  'bison-triple-stamp':['#352133','#eb9739','#ffedba','M-40 0L-27 -43H13L28 -12H40V0Z','M-25 -21Q-20 -5 -10 -13H10Q20 -5 25 -21Q26 0 14 0L9 18H-9L-14 0Q-26 0 -25 -21Z',6,'hit'],
  'retro-triple-align':['#291051','#ff438f','#71faff',towers,seven,11,'bounce'],
  'vintage-symbol-align':['#401c1b','#d97d4e','#ffecbc','M-40 0V-43Q0 -72 40 -43V0Z',seven,18,'coin'],
  'gilded-triple-align':['#222038','#c18529','#fff09b',pyramid,seven,9,'great'],
  'molten-triple-align':['#3b0a18','#ff3400','#ffbb42',peaks,seven,13,'boom'],
  'quantum-symbol-circuit':['#09154a','#1b75ff','#57fffa',towers,'M-2 -24H17L5 -5H20L-13 26 -5 5H-19Z',4,'select'],
  'twin-crystal-alignment':['#261349','#cc52ea','#afffff',peaks,'M-23 -6 -10 -19H10L23 -6 0 22Z',6,'merge'],
  'midnight-triple-align':['#100935','#6553e2','#efbaff',towers,seven,5,'pop'],
  'golden-celestial-seal':['#392018','#eeb042','#fffac5','M-40 0V-55H-28V-12H28V-55H40V0Z',sun,24,'level'],
};
