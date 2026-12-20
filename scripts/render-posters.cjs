// Start the web Vite server, install playwright-core in NODE_PATH, then pass game slugs.
const {chromium}=require('playwright-core');
const fs=require('node:fs/promises');
async function main(){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium'});
  try{
    const page=await browser.newPage({viewport:{width:900,height:950}});
    page.on('pageerror',e=>console.error(e.message));
    for(const id of process.argv.slice(2)){
      if(!/^[a-z0-9-]+$/.test(id))throw Error('Invalid slug');
      await page.goto('http://127.0.0.1:5173/dev/games-sandbox?seed=412&game='+id);
      const scene=page.locator('canvas[aria-label$="game canvas"]');
      await scene.waitFor({timeout:15000});
      await page.waitForTimeout(1250);
      const data=await scene.evaluate(async (canvas,id)=>{
        const load=async key=>{
          const img=new Image();
          img.src='/scenes/'+id+'/'+key+'.webp';
          await img.decode();
          return img;
        };
        const [world,hero]=await Promise.all(['world','hero'].map(load));
        const out=document.createElement('canvas');
        out.width=640;out.height=400;
        const g=out.getContext('2d');
        g.imageSmoothingQuality='high';
        g.drawImage(world,0,0,640,400);
        if(canvas.width>canvas.height){
          const h=Math.min(400,640*canvas.height/canvas.width);
          g.drawImage(canvas,0,0,640,h);
          const overlay=g.createLinearGradient(0,190,0,400);
          overlay.addColorStop(0,'#08132900');overlay.addColorStop(1,'#030812');
          g.fillStyle=overlay;g.fillRect(0,190,640,210);
          const scale=Math.min(214/hero.width,170/hero.height);
          g.shadowColor='#000';g.shadowBlur=12;
          g.drawImage(hero,119-hero.width*scale/2,302-hero.height*scale/2,hero.width*scale,hero.height*scale);
          g.fillStyle='#ffe9b9';g.font='italic 900 47px sans-serif';
          g.fillText(canvas.ariaLabel.replace(/ game canvas$/,'').toUpperCase(),233,367,388);
          return out.toDataURL();
        }
        const shade=g.createLinearGradient(0,120,0,400);
        shade.addColorStop(0,'#0412214a');shade.addColorStop(1,'#030812');
        g.fillStyle=shade;g.fillRect(0,0,360,400);
        const w=Math.min(300,400*canvas.width/canvas.height);
        const h=w*canvas.height/canvas.width;
        g.drawImage(canvas,490-w/2,200-h/2,w,h);
        g.shadowColor='#000b';g.shadowBlur=15;
        const scale=Math.min(320/hero.width,247/hero.height);
        g.drawImage(hero,170-hero.width*scale/2,134-hero.height*scale/2,hero.width*scale,hero.height*scale);
        const words=canvas.ariaLabel.replace(/ game canvas$/,'').toUpperCase().split(' ');
        const last=words.pop();
        g.textAlign='center';g.fillStyle='white';g.font='900 36px sans-serif';
        g.fillText(words.join(' '),170,307,308);
        g.font='italic 900 65px sans-serif';g.fillStyle='#ffdf97';
        g.fillText(last,170,376,306);
        return out.toDataURL();
      },id);
      await fs.writeFile('apps/web/public/artwork/'+id+'-banner.png',Buffer.from(data.split(',')[1],'base64'));
      console.log(id);
    }
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
