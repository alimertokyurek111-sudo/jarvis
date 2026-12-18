/* JARVIS — El kontrolü (kamera ile el hareketleri) */

// ---------------- EL KONTROLÜ / MEDIAPIPE ----------------
let handStream = null, handRecognizer = null, handRunning = false, handLastVideoTime = -1;
let handLastGesture = '', handGestureAt = 0, handFrameCount = 0, handFpsAt = performance.now();
let handFxBurstAt = 0, handFxName = 'scan', handFxLabel = 'TARAMA';
let handTrail = [];
const handModal = document.getElementById('handModal');
const handVideo = document.getElementById('handVideo');
const handCanvas = document.getElementById('handCanvas');
const handStage = document.querySelector('.hand-stage');
const handCtx = handCanvas.getContext('2d');
const HAND_MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task';
const HAND_CONNECTIONS = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
const HAND_TIPS = [4,8,12,16,20];
function handStatus(t){ document.getElementById('handStatus').textContent=t; }
function handEffect(name,label){
  const classes=['gesture-wave','gesture-orbit','gesture-pulse','gesture-lock','gesture-point'];
  orbCore.classList.remove(...classes); void orbCore.offsetWidth; orbCore.classList.add(name);
  document.getElementById('handGesture').textContent=label;
  document.getElementById('handMode').textContent='MOD: '+label;
  handFxName = ({'gesture-wave':'scan','gesture-orbit':'orbit','gesture-pulse':'energy','gesture-lock':'lock','gesture-point':'focus'})[name] || 'scan';
  handFxLabel = label;
  handFxBurstAt = performance.now();
  handStage.classList.remove('hand-fx-scan','hand-fx-orbit','hand-fx-energy','hand-fx-lock','hand-fx-focus','hand-fx-burst');
  handStage.classList.add('hand-fx-'+handFxName,'hand-fx-burst');
  setTimeout(()=>handStage.classList.remove('hand-fx-burst'),600);
  setTimeout(()=>orbCore.classList.remove(name),1000);
}
async function handStart(){
  if(handRunning) return;
  try{
    handStatus('Kamera izni bekleniyor...');
    if(!navigator.mediaDevices?.getUserMedia) throw new Error('Kamera için HTTPS veya localhost gerekir.');
    handStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:1280},height:{ideal:720}},audio:false});
    handVideo.srcObject=handStream; await handVideo.play();
    handStatus('El algılama modeli yükleniyor...');
    const vision=await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');
    const fileset=await vision.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
    const handOptions={baseOptions:{modelAssetPath:HAND_MODEL_URL,delegate:'GPU'},runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.55,minHandPresenceConfidence:.55,minTrackingConfidence:.5};
    try{ handRecognizer=await vision.GestureRecognizer.createFromOptions(fileset,handOptions); }
    catch(gpuError){ console.warn('GPU kullanılamadı, CPU deneniyor:',gpuError); handOptions.baseOptions.delegate='CPU'; handRecognizer=await vision.GestureRecognizer.createFromOptions(fileset,handOptions); }
    handRunning=true; handLastVideoTime=-1; handStatus('EL TAKİBİ AKTİF'); requestAnimationFrame(handLoop);
  }catch(e){
    console.error('El kontrolü:',e); handStatus('Başlatılamadı: '+e.message);
    if(handStream){handStream.getTracks().forEach(t=>t.stop());handStream=null;}
  }
}
function handStop(){
  handRunning=false;
  if(handStream){handStream.getTracks().forEach(t=>t.stop());handStream=null;}
  handVideo.srcObject=null; handCtx.clearRect(0,0,handCanvas.width,handCanvas.height);
  handTrail=[]; handStage.classList.remove('hand-fx-scan','hand-fx-orbit','hand-fx-energy','hand-fx-lock','hand-fx-focus','hand-fx-burst');
  handStatus('Kamera kapalı'); document.getElementById('handGesture').textContent='EL BEKLENİYOR';
  document.getElementById('handMode').textContent='MOD: HAZIR';
}
function handDraw(landmarks){
  const w=handCanvas.width=handVideo.videoWidth||640, h=handCanvas.height=handVideo.videoHeight||360;
  const ctx=handCtx, now=performance.now();
  ctx.clearRect(0,0,w,h);
  // Kamera üzerinde kayan tarama çizgisi
  const scanY=(now*.075)%(h+80)-40;
  const scan=ctx.createLinearGradient(0,scanY-22,0,scanY+22);
  scan.addColorStop(0,'rgba(79,216,255,0)'); scan.addColorStop(.5,'rgba(79,216,255,.13)'); scan.addColorStop(1,'rgba(79,216,255,0)');
  ctx.fillStyle=scan; ctx.fillRect(0,scanY-22,w,44);
  const hands=landmarks||[];
  if(!hands.length){handTrail=[];return;}
  hands.forEach((pts,handIndex)=>{
    const px=i=>(1-pts[i].x)*w, py=i=>pts[i].y*h;
    const xs=pts.map(p=>(1-p.x)*w), ys=pts.map(p=>p.y*h);
    const x=Math.min(...xs), y=Math.min(...ys), ww=Math.max(...xs)-x, hh=Math.max(...ys)-y;
    const cx=(px(0)+px(5)+px(9)+px(13)+px(17))/5;
    const cy=(py(0)+py(5)+py(9)+py(13)+py(17))/5;
    const radius=Math.max(ww,hh)*.58;
    const hue=handFxName==='energy'?'145,240,190':handFxName==='orbit'?'190,150,255':handFxName==='lock'?'255,190,100':'90,225,255';

    // Avuç içi çevresinde radar halkaları
    ctx.save(); ctx.translate(cx,cy); ctx.rotate(now*.00055*(handIndex? -1:1));
    ctx.strokeStyle=`rgba(${hue},.68)`; ctx.lineWidth=Math.max(1.4,w/850);
    ctx.setLineDash([Math.max(5,w/100),Math.max(5,w/65)]);
    ctx.beginPath(); ctx.arc(0,0,radius*.72,0,Math.PI*2); ctx.stroke();
    ctx.setLineDash([]); ctx.lineWidth=2;
    ctx.beginPath(); ctx.arc(0,0,radius*.9,now*.001,now*.001+Math.PI*.58); ctx.stroke();
    ctx.beginPath(); ctx.arc(0,0,radius*.9,now*.001+Math.PI,now*.001+Math.PI*1.42); ctx.stroke();
    ctx.restore();

    // Köşeli takip çerçevesi
    const bx=x-24, by=y-24, bw=ww+48, bh=hh+48, corner=Math.min(28,bw*.18,bh*.18);
    ctx.save(); ctx.strokeStyle=`rgba(${hue},.95)`; ctx.lineWidth=Math.max(2,w/500); ctx.shadowColor=`rgba(${hue},.9)`; ctx.shadowBlur=14;
    ctx.beginPath();
    ctx.moveTo(bx,by+corner);ctx.lineTo(bx,by);ctx.lineTo(bx+corner,by);
    ctx.moveTo(bx+bw-corner,by);ctx.lineTo(bx+bw,by);ctx.lineTo(bx+bw,by+corner);
    ctx.moveTo(bx,by+bh-corner);ctx.lineTo(bx,by+bh);ctx.lineTo(bx+corner,by+bh);
    ctx.moveTo(bx+bw-corner,by+bh);ctx.lineTo(bx+bw,by+bh);ctx.lineTo(bx+bw,by+bh-corner);
    ctx.stroke(); ctx.restore();

    // El kemikleri: parlak degrade çizgiler
    const grad=ctx.createLinearGradient(x,y,x+ww,y+hh);
    grad.addColorStop(0,`rgba(${hue},.45)`); grad.addColorStop(.5,'rgba(225,252,255,.98)'); grad.addColorStop(1,`rgba(${hue},.9)`);
    ctx.save(); ctx.strokeStyle=grad; ctx.lineWidth=Math.max(2.2,w/430); ctx.lineCap='round'; ctx.shadowColor=`rgba(${hue},.95)`; ctx.shadowBlur=12;
    for(const [a,b] of HAND_CONNECTIONS){ctx.beginPath();ctx.moveTo(px(a),py(a));ctx.lineTo(px(b),py(b));ctx.stroke();}
    ctx.restore();

    // Eklemler: dış parlama + merkez noktası
    for(let i=0;i<pts.length;i++){
      const xx=px(i), yy=py(i), tip=HAND_TIPS.includes(i), rr=tip?Math.max(5,w/125):Math.max(2.6,w/260);
      ctx.save(); ctx.shadowColor=`rgba(${hue},1)`; ctx.shadowBlur=tip?22:10;
      ctx.fillStyle=tip?`rgba(${hue},.25)`:'#d9fbff'; ctx.beginPath();ctx.arc(xx,yy,rr*1.8,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=tip?'#ffffff':`rgba(${hue},1)`;ctx.beginPath();ctx.arc(xx,yy,tip?rr*.62:rr*.48,0,Math.PI*2);ctx.fill();
      if(tip){ctx.strokeStyle=`rgba(${hue},.9)`;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(xx,yy,rr*(1.25+Math.sin(now*.009+i)*.12),0,Math.PI*2);ctx.stroke();}
      ctx.restore();
    }

    // Avuç merkezinde hedef işareti ve küçük bilgi etiketi
    ctx.save(); ctx.strokeStyle=`rgba(${hue},.95)`;ctx.lineWidth=1.5;
    ctx.beginPath();ctx.arc(cx,cy,7+Math.sin(now*.008)*2,0,Math.PI*2);ctx.stroke();
    ctx.beginPath();ctx.moveTo(cx-15,cy);ctx.lineTo(cx-5,cy);ctx.moveTo(cx+5,cy);ctx.lineTo(cx+15,cy);ctx.moveTo(cx,cy-15);ctx.lineTo(cx,cy-5);ctx.moveTo(cx,cy+5);ctx.lineTo(cx,cy+15);ctx.stroke();
    ctx.font=`bold ${Math.max(10,w/95)}px monospace`;ctx.fillStyle='#bdf6ff';ctx.shadowColor=`rgba(${hue},.9)`;ctx.shadowBlur=8;
    ctx.fillText(handIndex===0?'JARVIS / HAND 01':'JARVIS / HAND 02',bx,Math.max(16,by-10));ctx.restore();

    // Parmak uçlarından kısa ışık izleri
    for(const tipIndex of HAND_TIPS){
      const key=handIndex+'-'+tipIndex, point={key,x:px(tipIndex),y:py(tipIndex),t:now};
      const old=handTrail.find(v=>v.key===key);
      if(old){ctx.save();ctx.strokeStyle=`rgba(${hue},.38)`;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(old.x,old.y);ctx.lineTo(point.x,point.y);ctx.stroke();ctx.restore();}
      const idx=handTrail.findIndex(v=>v.key===key);if(idx>=0)handTrail[idx]=point;else handTrail.push(point);
    }
  });
  handTrail=handTrail.filter(p=>now-p.t<180);

  // Hareket tanındığında avuçtan yayılan enerji halkası
  const age=now-handFxBurstAt;
  if(handFxBurstAt && age<850){
    const p=hands[0]; if(p){const cx=(1-p[0].x)*w,cy=p[0].y*h,progress=age/850;
      ctx.save();ctx.strokeStyle=`rgba(115,235,255,${1-progress})`;ctx.lineWidth=3*(1-progress)+.5;ctx.shadowColor='#58e6ff';ctx.shadowBlur=22;
      ctx.beginPath();ctx.arc(cx,cy,18+progress*Math.max(w,h)*.22,0,Math.PI*2);ctx.stroke();ctx.restore();}
  }
}
function handApplyGesture(name,score){
  if(!name||name==='None'||score<.72) return;
  const now=Date.now(); if(name===handLastGesture && now-handGestureAt<1500) return;
  handLastGesture=name; handGestureAt=now;
  const map={Open_Palm:['gesture-wave','TARAMA'],Victory:['gesture-orbit','HALKA EFEKTİ'],Thumb_Up:['gesture-pulse','ENERJİ'],Closed_Fist:['gesture-lock','KİLİT'],Pointing_Up:['gesture-point','ODAK']};
  if(map[name]) handEffect(map[name][0],map[name][1]);
}
function handLoop(){
  if(!handRunning) return;
  if(handVideo.readyState>=2 && handVideo.currentTime!==handLastVideoTime){
    handLastVideoTime=handVideo.currentTime;
    try{
      const result=handRecognizer.recognizeForVideo(handVideo,performance.now());
      handDraw(result.landmarks||[]);
      if(result.gestures?.[0]?.[0]) handApplyGesture(result.gestures[0][0].categoryName,result.gestures[0][0].score);
      if(result.landmarks?.length) handStatus((result.landmarks.length)+' EL ALGILANDI'); else handStatus('EL ARANIYOR...');
      handFrameCount++; const now=performance.now();
      if(now-handFpsAt>1000){document.getElementById('handFps').textContent=Math.round(handFrameCount*1000/(now-handFpsAt))+' FPS';handFrameCount=0;handFpsAt=now;}
    }catch(e){console.warn('El takibi kare hatası',e);}
  }
  requestAnimationFrame(handLoop);
}
document.getElementById('handOpenBtn').addEventListener('click',()=>{handModal.classList.add('open');handModal.setAttribute('aria-hidden','false');});
document.getElementById('handStartBtn').addEventListener('click',handStart);
document.getElementById('handStopBtn').addEventListener('click',handStop);
function handClose(){handStop();handModal.classList.remove('open');handModal.setAttribute('aria-hidden','true');}
document.getElementById('handCloseBtn').addEventListener('click',handClose);
handModal.addEventListener('click',e=>{if(e.target===handModal)handClose();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&handModal.classList.contains('open'))handClose();});


document.getElementById('handModuleNav')?.addEventListener('click',e=>{e.preventDefault();document.getElementById('handOpenBtn').click();});
