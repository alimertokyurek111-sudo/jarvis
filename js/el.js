/* JARVIS EL KONTROLÜ — işaret parmağınla imleci oynat.
   Baş parmak + işaret parmağı birleşir = sol tık. Baş parmak + orta parmak birleşir = sağ tık.
   Not: imleç/tık sadece bu sayfanın içinde çalışır. Kalibrasyon gerekmez. */
(() => {
const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const $ = id => document.getElementById(id), AK = 'jarvis-el-ayar';
const ayar = {hiz: .35}; try{ Object.assign(ayar, JSON.parse(localStorage.getItem(AK) || '{}')); }catch(e){}
const S = {run:false, ctl:false, lm:null, stream:null, raf:0, lastT:-1, sx:.5, sy:.5, hist:[], pin:false, pinR:false, lastClick:0};

const st = document.createElement('style');
st.textContent = `
#elImlec{position:fixed;left:50vw;top:50vh;width:30px;height:30px;margin:-15px 0 0 -15px;border:2px solid #ffb454;border-radius:50%;box-shadow:0 0 14px #ff9d2e,inset 0 0 8px #ff9d2e;z-index:2147483646;pointer-events:none;display:none;transition:transform .1s,border-color .1s}
#elImlec.acik{display:block}#elImlec.tut{transform:scale(.6);border-color:#5df2bd}
.el-halka{position:fixed;width:20px;height:20px;margin:-10px 0 0 -10px;border:3px solid #ffb454;border-radius:50%;z-index:2147483646;pointer-events:none;animation:gzh .5s ease-out forwards}
#elDock{position:fixed;right:70px;bottom:16px;z-index:2147483645;width:46px;height:46px;border-radius:50%;border:1px solid #ffb454;background:#2a1a06;color:#ffe2b0;font-size:22px;cursor:pointer}
#elDock.on{background:#07533f;border-color:#5df2bd}
#elPanel{position:fixed;right:322px;bottom:70px;width:270px;z-index:2147483645;padding:12px;border:1px solid #8a5a1d;border-radius:12px;background:#1a1004f2;color:#ffe9c7;font:13px Segoe UI,Arial;display:flex;flex-direction:column;gap:8px}
#elPanel[hidden]{display:none}
#elPanel .eb{display:flex;justify-content:space-between;align-items:center;color:#ffb454;letter-spacing:2px}
#elPanel button{padding:8px;border:1px solid #b97a2a;border-radius:8px;background:#2a1a06;color:#ffe2b0;cursor:pointer;font:inherit}
#elPanel button:disabled{opacity:.4;cursor:not-allowed}
#elPanel .es{display:flex;gap:6px}#elPanel .es button{flex:1}
#elPanel video{width:100%;border-radius:8px;transform:scaleX(-1);background:#000;max-height:140px;object-fit:cover}
#elPanel label{display:flex;flex-direction:column;gap:2px}#elPanel small{opacity:.65}`;
document.head.append(st);

document.body.insertAdjacentHTML('beforeend', `
<div id="elImlec"></div>
<button id="elDock" title="El Kontrolü">✋</button>
<div id="elPanel" hidden>
  <div class="eb"><b>✋ EL KONTROLÜ</b><button id="elKapat">×</button></div>
  <video id="elVideo" playsinline muted></video>
  <div id="elDurum">Kamera kapalı.</div>
  <div class="es"><button id="elBaslat">KAMERAYI BAŞLAT</button><button id="elKontrol" disabled>KONTROLÜ AÇ</button></div>
  <button id="elDur" disabled>DURDUR</button>
  <label>İmleç hızı <input id="elHiz" type="range" min="0.1" max="0.7" step="0.05"></label>
  <small>Elini kameraya aç, işaret parmağının ucu imleç olur. Baş+işaret parmağını birleştir = sol tık, baş+orta parmak = sağ tık. Kısayol: Alt+H</small>
</div>`);

const durum = t => { $('elDurum').textContent = t; };
function butonlar(){
  $('elBaslat').disabled = S.run; $('elDur').disabled = !S.run; $('elKontrol').disabled = !S.run;
  $('elKontrol').textContent = S.ctl ? 'KONTROLÜ KAPAT' : 'KONTROLÜ AÇ';
  $('elDock').classList.toggle('on', S.ctl); $('elImlec').classList.toggle('acik', S.ctl);
}
const imlec = (x,y) => { const c = $('elImlec'); c.style.left = x*innerWidth+'px'; c.style.top = y*innerHeight+'px'; };
function tikla(x, y, sag){
  const px = x*innerWidth, py = y*innerHeight, h = document.createElement('div');
  h.className = 'el-halka'; h.style.left = px+'px'; h.style.top = py+'px'; document.body.append(h); setTimeout(() => h.remove(), 520);
  const el = document.elementFromPoint(px, py); if(!el) return;
  const b = sag ? 2 : 0, o = {bubbles:true, cancelable:true, clientX:px, clientY:py, view:window, button:b, pointerId:1, isPrimary:true};
  if(sag){ el.dispatchEvent(new MouseEvent('contextmenu', o)); return; }
  ['pointerdown','mousedown','pointerup','mouseup','click'].forEach(t => el.dispatchEvent(new (t[0]==='p' ? PointerEvent : MouseEvent)(t, o)));
  if(/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && el.focus) el.focus();
}
function dongu(){
  if(!S.run) return; S.raf = requestAnimationFrame(dongu);
  const v = $('elVideo'); if(v.readyState < 2 || v.currentTime === S.lastT) return; S.lastT = v.currentTime;
  const now = performance.now(), r = S.lm.detectForVideo(v, now);
  if(!r.landmarks || !r.landmarks.length){ durum('El görünmüyor — elini kameraya göster.'); return; }
  if(!S.ctl){ durum('El algılandı. KONTROLÜ AÇ düğmesine bas.'); return; }
  const p = r.landmarks[0], boy = Math.hypot(p[0].x-p[9].x, p[0].y-p[9].y) || 1e-6;
  const rt = Math.hypot(p[4].x-p[8].x, p[4].y-p[8].y) / boy;   // baş-işaret mesafesi
  const rr = Math.hypot(p[4].x-p[12].x, p[4].y-p[12].y) / boy; // baş-orta mesafesi
  if(rt > .5 && rr > .5){ // el açıkken imleci güncelle
    const nx = Math.max(0, Math.min(1, ((1-p[8].x) - .15) / .7)), ny = Math.max(0, Math.min(1, (p[8].y - .1) / .7));
    const d = Math.hypot(nx-S.sx, ny-S.sy);
    if(d > .004){ const a = Math.min(.85, ayar.hiz + d*5); S.sx += a*(nx-S.sx); S.sy += a*(ny-S.sy); }
    S.hist.push([now, S.sx, S.sy]); while(S.hist.length && now - S.hist[0][0] > 500) S.hist.shift();
    imlec(S.sx, S.sy);
  }
  const pos = () => { const h = S.hist.find(e => e[0] >= now-150) || S.hist[0]; return h ? [h[1], h[2]] : [S.sx, S.sy]; };
  if(!S.pin && rt < .28 && now - S.lastClick > 350){ S.pin = true; S.lastClick = now; const q = pos(); tikla(q[0], q[1], false); }
  else if(S.pin && rt > .45) S.pin = false;
  if(!S.pinR && rr < .28 && rt > .45 && now - S.lastClick > 350){ S.pinR = true; S.lastClick = now; const q = pos(); tikla(q[0], q[1], true); }
  else if(S.pinR && rr > .45) S.pinR = false;
  $('elImlec').classList.toggle('tut', S.pin || S.pinR);
  durum('Kontrol açık — parmağınla oynat, birleştirerek tıkla.');
}
async function baslat(){
  try{
    durum('Kamera ve el modeli yükleniyor…');
    S.stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:'user', width:{ideal:640}, height:{ideal:480}}, audio:false});
    const v = $('elVideo'); v.srcObject = S.stream; await v.play();
    const mp = await import(CDN + '/vision_bundle.mjs'), fs = await mp.FilesetResolver.forVisionTasks(CDN + '/wasm');
    const o = d => ({baseOptions:{modelAssetPath: MODEL_URL, delegate: d}, runningMode:'VIDEO', numHands:1});
    try{ S.lm = await mp.HandLandmarker.createFromOptions(fs, o('GPU')); }catch(e){ S.lm = await mp.HandLandmarker.createFromOptions(fs, o('CPU')); }
    S.run = true; butonlar(); durum('Kamera açık. Elini göster.'); dongu();
  }catch(e){ durum('Başlatılamadı: ' + e.message); dur(); }
}
function dur(){
  S.run = false; S.ctl = false; cancelAnimationFrame(S.raf);
  if(S.stream) S.stream.getTracks().forEach(t => t.stop()); S.stream = null;
  try{ if(S.lm) S.lm.close(); }catch(e){} S.lm = null; $('elVideo').srcObject = null; butonlar();
}
function kontrolDegistir(){ if(!S.run) return; S.ctl = !S.ctl; S.hist = []; S.pin = S.pinR = false; butonlar(); }
$('elDock').onclick = () => { $('elPanel').hidden = !$('elPanel').hidden; };
$('elKapat').onclick = () => { $('elPanel').hidden = true; };
$('elBaslat').onclick = baslat; $('elDur').onclick = dur; $('elKontrol').onclick = kontrolDegistir;
$('elHiz').value = ayar.hiz;
$('elHiz').oninput = e => { ayar.hiz = +e.target.value; localStorage.setItem(AK, JSON.stringify(ayar)); };
document.addEventListener('keydown', e => { if(e.altKey && e.key.toLowerCase() === 'h') kontrolDegistir(); });
window.addEventListener('beforeunload', dur);
butonlar();
})();
