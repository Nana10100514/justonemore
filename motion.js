// A small, on-device optical-flow estimator. No frames leave this page.
const median = a => { if(!a.length)return 0;const b=[...a].sort((x,y)=>x-y);return b[b.length>>1] };
export const WIDTH=96, HEIGHT=72;
export function grayscale(rgba,w=WIDTH,h=HEIGHT){
  const out=new Uint8Array(w*h);
  for(let i=0,j=0;i<out.length;i++,j+=4)out[i]=(rgba[j]*77+rgba[j+1]*150+rgba[j+2]*29)>>8;
  return out;
}
export function estimateMotion(prev,next,w=WIDTH,h=HEIGHT){
  if(!prev||!next||prev.length!==w*h||next.length!==w*h)return {energy:0,quality:0};
  // Reject whole-frame exposures, darkness and cuts before matching local patches.
  let brightness=0,change=0,mean=0;
  for(let i=0;i<prev.length;i+=3){brightness+=next[i]-prev[i];change+=Math.abs(next[i]-prev[i]);mean+=next[i]}
  const n=Math.ceil(prev.length/3);
  if(mean/n<12||mean/n>246||Math.abs(brightness/n)>27||change/n>65)return {energy:0,quality:0};
  const vectors=[];let textured=0;
  const radius=3,search=5;
  for(let y=13;y<h-12;y+=11)for(let x=13;x<w-12;x+=12){
    let grad=0;
    for(let j=-radius;j<=radius;j+=2)for(let i=-radius;i<=radius;i+=2){
      const k=(y+j)*w+x+i;grad+=Math.abs(prev[k+1]-prev[k-1])+Math.abs(prev[k+w]-prev[k-w]);
    }
    if(grad/32<7)continue;
    textured++;
    let best=Infinity,bx=0,by=0,baseline=0;
    for(let dy=-search;dy<=search;dy++)for(let dx=-search;dx<=search;dx++){
      let diff=0;
      for(let j=-radius;j<=radius;j+=2)for(let i=-radius;i<=radius;i+=2){
        const k=(y+j)*w+x+i;
        diff+=Math.abs(prev[k]-next[k+dy*w+dx]);
      }
      diff/=16;
      if(dx===0&&dy===0)baseline=diff;
      // Slightly prefer the smallest shift when image texture is ambiguous.
      const cost=diff+.10*(Math.abs(dx)+Math.abs(dy));
      if(cost<best){best=cost;bx=dx;by=dy}
    }
    if(best>25||((bx||by)&&best>baseline*.94))continue;
    vectors.push({x,y,dx:bx,dy:by,mag:Math.hypot(bx,by)});
  }
  if(textured<7||vectors.length<Math.max(6,textured*.54))return {energy:0,quality:0};
  const moving=vectors.filter(v=>v.mag>.8);
  const quality=vectors.length/textured;
  if(moving.length<vectors.length*.45)return {energy:0,quality};
  const mx=median(vectors.map(v=>v.dx)),my=median(vectors.map(v=>v.dy));
  const agreement=vectors.filter(v=>Math.hypot(v.dx-mx,v.dy-my)<=2.8).length/vectors.length;
  const rad=vectors.map(v=>{const x=v.x-w/2,y=v.y-h/2;return (v.dx*x+v.dy*y)/Math.max(1,Math.hypot(x,y))});
  const radial=median(rad),radialAgreement=rad.filter(v=>Math.abs(v-radial)<2).length/vectors.length;
  // Most of the frame must move together (camera translation or forward expansion).
  const coherent=agreement>.55&&Math.hypot(mx,my)>.5;
  const expanding=Math.abs(radial)>.7&&radialAgreement>.58;
  if(!coherent&&!expanding)return {energy:0,quality};
  const mag=median(vectors.map(v=>v.mag));
  const energy=Math.min(5,Math.max(Math.abs(my)*.9+Math.abs(mx)*.35,Math.abs(radial)*.95,mag*.58));
  return {energy,quality};
}
export class StepDetector{
  constructor(){this.reset()}
  reset(){this.smooth=0;this.valley=0;this.peak=0;this.active=false;this.begin=0;this.last=-Infinity;this.lastFrame=0}
  update(energy,now){
    if(this.lastFrame&&now-this.lastFrame>850){this.reset()}
    this.lastFrame=now;
    // The combination of a peak and a subsequent release is a gait-like movement,
    // not simply continuous camera motion. A refractory interval rejects double taps.
    const previous=this.smooth;
    this.smooth=.52*this.smooth+.48*Math.max(0,Math.min(5,energy));
    const e=this.smooth;
    if(!this.active){
      this.valley=Math.min(e,this.valley+.025);
      if(e>=1.05&&e-this.valley>=.58&&now-this.last>=320&&e>previous){
        this.active=true;this.peak=e;this.begin=now;
      }
      return false;
    }
    this.peak=Math.max(this.peak,e);
    const age=now-this.begin;
    const relaxed=this.peak-e>=Math.max(.28,this.peak*.19);
    if(age>=80&&relaxed){
      const count=this.peak>=1.12&&now-this.last>=320;
      this.active=false;this.valley=e;this.peak=0;
      if(count){this.last=now;return true}
    }else if(age>770){
      this.active=false;this.valley=e;this.peak=0;
    }
    return false;
  }
}
