import {WIDTH,HEIGHT,grayscale,estimateMotion,StepDetector} from './motion.js';
const $=id=>document.getElementById(id);
const splash=$('splash'),board=$('board'),camera=$('camera'),cameraControl=$('cameraControl'),exchange=$('exchange'),stamps=$('stamps');
const STORAGE='just-one-more-step-card-v1';
let state={points:0,redeemed:0,history:[]};
try{const raw=JSON.parse(localStorage.getItem(STORAGE));if(raw&&Number.isInteger(raw.points)&&raw.points>=0&&raw.points<=9&&Number.isInteger(raw.redeemed)&&raw.redeemed>=0&&raw.redeemed<=Math.floor(raw.points/3))state=raw}catch{}
// Preserve points and previous exchanges when migrating an older card.
if(!Array.isArray(state.history))state.history=Array.from({length:state.redeemed},()=>null);
else state.history=state.history.filter(v=>v===null||(typeof v==='string'&&!Number.isNaN(Date.parse(v))));
function save(){try{localStorage.setItem(STORAGE,JSON.stringify(state))}catch{}}
const positions=[
  [56,566],[313,566],[578,574],
  [56,822],[313,822],[578,831],
  [56,1079],[313,1079],[578,1088]
];
let selectedReward=-1,stream=null,active=false,starting=false,stopGeneration=0;
const stepDetector=new StepDetector();
let previousFrame=null,lastSample=0,frameID=0,burstTimer=0;
let lastFocused=null,currentPage='board',resumeWhenBoard=false;
const extraPages=['guide','collection','success'];
const canvas=document.createElement('canvas');canvas.width=WIDTH;canvas.height=HEIGHT;
const ctx=canvas.getContext('2d',{willReadFrequently:true});
function available(){return Math.floor(state.points/3)-state.redeemed}
function announce(message){$('announcer').textContent=message}
function render(newPoint=-1){
  stamps.replaceChildren();
  positions.forEach(([x,y],idx)=>{
    const n=idx+1,reward=n%3===0,filled=n<=state.points,used=reward&&n/3<=state.redeemed;
    const ready=reward&&filled&&!used;
    const el=document.createElement(ready?'button':'div');
    el.className='stamp'+(reward?' reward':'')+(ready?' ready':'')+(used?' used':'')+(n===newPoint?' new':'');
    el.style.left=(x/868*100)+'%';el.style.top=(y/1887*100)+'%';
    if(ready){el.type='button';el.setAttribute('aria-label',n+'ポイントのステッカーを交換');el.addEventListener('click',()=>openExchange(n))}
    if(filled){
      const ink=document.createElement('img');ink.className='ink';ink.alt='';ink.src=n<=4?'assets/stamp-'+n+'.png':'assets/stamp-ring.png';el.append(ink);
      if(n>4){const digit=document.createElement('span');digit.className='digit';digit.textContent=n;el.append(digit)}
    }
    if(ready||used){const tag=document.createElement('span');tag.className='badge';tag.textContent=used?'交換済み！':'交換可能！';el.append(tag)}
    stamps.append(el);
  });
  $('available').textContent=available();
  $('available').setAttribute('aria-label','現在'+available()+'枚交換できます');
}
function status(label,hint){$('cameraLabel').textContent=label;$('cameraHint').textContent=hint}
function updateStatus(){
  if(starting)status('カメラを準備中…','カメラの使用を許可してね');
  else if(state.points===9)status('スタンプカードがいっぱい！','ステッカーを交換して次のカードへ');
  else if(active)status('歩行検知中 ●','背面カメラを進行方向へ・タップで停止');
  else status('カメラで歩行検知を開始','タップしてカメラを起動');
}
function addPoint(){
  if(!active||currentPage!=='board'||!exchange.hidden||state.points>=9)return;
  state.points++;save();render(state.points);announce(state.points+'ポイント。ステッカー'+available()+'枚交換可能');
  const burst=$('pointBurst');burst.classList.remove('pop');void burst.offsetWidth;burst.classList.add('pop');
  clearTimeout(burstTimer);burstTimer=setTimeout(()=>burst.classList.remove('pop'),800);
  if(state.points===9){stopCamera();updateStatus()}
  // Reveal the sticker exchange screen the instant each third step is credited.
  // The open modal pauses further point detection until it is dismissed.
  if(state.points%3===0)openExchange(state.points);
}
function resetMotion(){previousFrame=null;stepDetector.reset();lastSample=0}
function tick(t){
  if(!active)return;
  if(!document.hidden&&currentPage==='board'&&exchange.hidden&&state.points<9&&camera.readyState>=2&&t-lastSample>=80){
    lastSample=t;
    try{
      ctx.drawImage(camera,0,0,WIDTH,HEIGHT);
      const gray=grayscale(ctx.getImageData(0,0,WIDTH,HEIGHT).data);
      if(previousFrame){const m=estimateMotion(previousFrame,gray);if(stepDetector.update(m.energy,t))addPoint()}
      previousFrame=gray;
    }catch{resetMotion()}
  }
  if(active)frameID=requestAnimationFrame(tick);
}
function stopCamera(){
  stopGeneration++;active=false;starting=false;cancelAnimationFrame(frameID);
  if(stream)stream.getTracks().forEach(track=>track.stop());
  stream=null;camera.pause();camera.srcObject=null;resetMotion();
}
async function startCamera(){
  if(starting||active||state.points>=9){updateStatus();return}
  if(!navigator.mediaDevices?.getUserMedia){status('カメラを利用できません','Safari / Chrome のブラウザで開いてね');return}
  starting=true;updateStatus();
  const generation=++stopGeneration;
  try{
    const newStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:640},height:{ideal:480},frameRate:{ideal:24,max:30}},audio:false});
    if(generation!==stopGeneration){newStream.getTracks().forEach(t=>t.stop());return}
    stream=newStream;camera.srcObject=stream;await camera.play();
    if(generation!==stopGeneration)return;
    active=true;starting=false;resetMotion();updateStatus();frameID=requestAnimationFrame(tick);
    for(const track of stream.getVideoTracks())track.addEventListener('ended',()=>{if(active){stopCamera();status('カメラが停止しました','タップして再開')}});
  }catch(error){
    if(generation!==stopGeneration)return;
    stopCamera();
    if(error?.name==='NotAllowedError'||error?.name==='PermissionDeniedError')status('カメラを許可してください','ブラウザの設定から許可して、再度タップ');
    else if(error?.name==='NotFoundError')status('カメラが見つかりません','カメラのあるスマホで開いてね');
    else status('カメラを起動できませんでした','タップして再試行');
  }
}
splash.addEventListener('click',()=>{splash.hidden=true;board.hidden=false;render();startCamera()});
cameraControl.addEventListener('click',()=>{if(active||starting){stopCamera();updateStatus()}else startCamera()});
function openExchange(n){
  if(currentPage!=='board'||available()<=0)return;
  selectedReward=n;lastFocused=document.activeElement;
  exchange.hidden=false;board.inert=true;resetMotion();$('confirmExchange').focus();
}
function closeExchange(){
  exchange.hidden=true;board.inert=false;selectedReward=-1;resetMotion();
  if(lastFocused?.isConnected)lastFocused.focus();else cameraControl.focus();
}
$('dismiss').addEventListener('click',closeExchange);
$('confirmExchange').addEventListener('click',()=>{
  if(selectedReward<0||available()<=0){closeExchange();return}
  // Rewards are redeemed in order; no duplicate redemptions.
  state.redeemed++;
  state.history.push(new Date().toISOString());
  const complete=state.points===9&&state.redeemed===3;
  if(complete){state.points=0;state.redeemed=0;resumeWhenBoard=true}
  save();closeExchange();render();announce(complete?'新しいカードを開始しました':'ステッカーを交換しました');
  showPage('success');
});
function renderCollection(){
  const history=state.history;
  $('totalStickers').textContent=history.length;
  $('emptyCollection').hidden=history.length>0;
  const grid=$('collectionGrid');grid.replaceChildren();
  const slots=Math.max(6,Math.ceil(history.length/3)*3);
  for(let i=0;i<slots;i++){
    const slot=document.createElement('div');slot.className='collect-slot'+(i>=history.length?' empty':'');
    if(i<history.length){
      const img=document.createElement('img');img.src='assets/sticker.png';img.alt='交換記念ステッカー';slot.append(img);
      const label=document.createElement('span');label.textContent=(i+1)+'枚目';slot.append(label);
    }else{
      const star=document.createElement('div');star.className='placeholder-star';star.textContent='☆';star.setAttribute('aria-hidden','true');slot.append(star);
      const label=document.createElement('span');label.textContent='これから';slot.append(label);
    }
    grid.append(slot);
  }
  const list=$('historyList');list.replaceChildren();
  if(!history.length){const empty=document.createElement('div');empty.className='history-empty';empty.textContent='交換すると、ここに記録が残るよ。';list.append(empty)}
  [...history].reverse().forEach((date,index)=>{
    const row=document.createElement('div');row.className='history-entry';
    const img=document.createElement('img');img.src='assets/sticker.png';img.alt='';row.append(img);
    const label=document.createElement('span');label.textContent=(history.length-index)+'枚目をGET！';row.append(label);
    const stamp=document.createElement(date?'time':'span');stamp.className='history-date';
    if(date){stamp.dateTime=date;stamp.textContent=new Intl.DateTimeFormat('ja-JP',{year:'numeric',month:'numeric',day:'numeric'}).format(new Date(date))}
    else stamp.textContent='以前の交換';
    row.append(stamp);list.append(row);
  });
}
function showPage(page,{start=false}={}){
  if(page==='board'){
    extraPages.forEach(id=>{$(id).hidden=true});
    currentPage='board';board.hidden=false;resetMotion();render();updateStatus();
    const resume=start||resumeWhenBoard;resumeWhenBoard=false;
    if(resume&&state.points<9)startCamera();
    cameraControl.focus();
    return;
  }
  if(!extraPages.includes(page))return;
  if(active||starting)resumeWhenBoard=true;
  stopCamera();currentPage=page;board.hidden=true;
  extraPages.forEach(id=>{$(id).hidden=id!==page});
  if(page==='collection')renderCollection();
  $(page).querySelector('.extra-scroll').scrollTop=0;
  $(page).querySelector('.back-button').focus();
}
$('openGuide').addEventListener('click',()=>showPage('guide'));
$('openCollection').addEventListener('click',()=>showPage('collection'));
$('successCollection').addEventListener('click',()=>showPage('collection'));
$('guideStart').addEventListener('click',()=>showPage('board',{start:true}));
document.querySelectorAll('[data-back]').forEach(button=>button.addEventListener('click',()=>showPage('board')));
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!exchange.hidden)closeExchange();else if(currentPage!=='board')showPage('board')}});
document.addEventListener('visibilitychange',()=>{resetMotion();if(document.hidden&&(active||starting)){stopCamera();updateStatus()}});
window.addEventListener('pagehide',stopCamera);
render();updateStatus();
