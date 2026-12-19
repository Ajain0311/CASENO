export const cardHit=({x,y}:{x:number;y:number})=>{
  x-=28;
  y-=190;
  return x>=0 && y>=0 && x<344 && y<226 && x%118<108 && y%118<108?Math.floor(y/118)*3+Math.floor(x/118):null;
};
