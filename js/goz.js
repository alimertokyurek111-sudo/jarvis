/* JARVIS GÖZ KONTROLÜ — gözünle bak, imleç oraya gitsin; göz kırpınca sol tık.
   Not: tarayıcı güvenliği gereği imleç/tık sadece bu sayfanın içinde çalışır. */
(() => {
const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const KEY = 'jarvis-goz-model-v3', CKEY = 'jarvis-goz-ayar';
const $ = id => document.getElementById(id);
const oku = k => { try{ return JSON.parse(localStorage.getItem(k) || 'null') || {}; }catch(e){ return {}; } };
const ayar = Object.assign({hiz: .3, blink: 300}, oku(CKEY));
const kayitli = oku(KEY);
const S = {run:false, ctl:false, cal:false, collect:false, lm:null, stream:null, raf:0,
           model: (kayitli.wx && kayitli.wx.length === 11) ? kayitli : null, veri:null, last:null,
           hist:[], sx:.5, sy:.5, closedAt:0, frozen:null, lastClick:0, samples:[], lastT:-1};

document.body.insertAdjacentHTML('beforeend', `
<div id="gozImlec"></div><div id="gozHedef" hidden></div>
<button id="gozDock" title="Göz Kontrolü">👁</button>
<div id="gozPanel" hidden>
  <div class="gz-bas"><b>👁 GÖZ KONTROLÜ</b><button id="gzKapat">×</button></div>
  <video id="gzVideo" playsinline muted></video>
  <div id="gzDurum">Kamera kapalı.</div>
  <div class="gz-satir"><button id="gzBaslat">KAMERAYI BAŞLAT</button><button id="gzKalibre" disabled>KALİBRE ET</button></div>
  <div class="gz-satir"><button id="gzKontrol" disabled>KONTROLÜ AÇ</button><button id="gzDur" disabled>DURDUR</button></div>
  <label>İmleç hızı <input id="gzHiz" type="range" min="0.1" max="0.7" step="0.05"></label>
  <label>Tık için göz kapalı kalma süresi: <b id="gzBlinkV"></b> ms <input id="gzBlink" type="range" min="150" max="700" step="10"></label>
  <small>Kalibrasyonda başını sabit tut, sadece gözünle noktalara bak. Tık: gözlerini birlikte yaklaşık 0,3 sn kapatıp aç (imleç yeşil olunca hazır). Kısayol: Alt+G</small>
</div>`);

const durum = t => { $('gzDurum').textContent = t; };
function butonlar(){
  $('gzBaslat').disabled = S.run; $('gzDur').disabled = !S.run;
  $('gzKalibre').disabled = !S.run || S.cal; $('gzKontrol').disabled = !S.run || !S.model;
  $('gzKontrol').textContent = S.ctl ? 'KONTROLÜ KAPAT' : 'KONTROLÜ AÇ';
  $('gozDock').classList.toggle('on', S.ctl); $('gozImlec').classList.toggle('acik', S.ctl);
}
function coz(A, b){
  const n = b.length, m = A.map((r,i) => [...r, b[i]]);
  for(let i=0;i<n;i++){
    let p=i; for(let j=i+1;j<n;j++) if(Math.abs(m[j][i])>Math.abs(m[p][i])) p=j;
    [m[i],m[p]]=[m[p],m[i]]; if(Math.abs(m[i][i])<1e-10) return null;
    const d=m[i][i]; for(let k=i;k<=n;k++) m[i][k]/=d;
    for(let j=0;j<n;j++) if(j!==i){ const f=m[j][i]; for(let k=i;k<=n;k++) m[j][k]-=f*m[i][k]; }
  }
  return m.map(r => r[n]);
}
// Gözün özellikleri: iris konumu (göz köşelerine göre) + baş pozu + eğri terimleri
function oznitelik(p){
  const g = (a,b,c) => { const A=p[a],B=p[b],C=p[c],dx=B.x-A.x,dy=B.y-A.y,w=Math.hypot(dx,dy)||1e-6,mx=(A.x+B.x)/2,my=(A.y+B.y)/2;
    return [((C.x-A.x)*dx+(C.y-A.y)*dy)/(w*w), ((C.x-mx)*-dy+(C.y-my)*dx)/(w*w)]; };
  const L = g(33,133,468), R = g(362,263,473), h = (L[0]+R[0])/2, v = (L[1]+R[1])/2;
  const mx=(p[33].x+p[263].x)/2, my=(p[33].y+p[263].y)/2, fw=Math.abs(p[263].x-p[33].x)||1e-6;
  return [1, h, v, (p[1].x-mx)/fw, (p[1].y-my)/fw, mx, my, Math.atan2(p[263].y-p[33].y, p[263].x-p[33].x), h*h, v*v, h*v];
}
function egit(D){
  const n = D[0].f.length, mu = Array(n).fill(0), sd = Array(n).fill(1);
  for(let j=1;j<n;j++){ mu[j]=D.reduce((a,d)=>a+d.f[j],0)/D.length; sd[j]=Math.sqrt(D.reduce((a,d)=>a+(d.f[j]-mu[j])**2,0)/D.length)||1; }
  const Z = D.map(d => d.f.map((v,j) => j ? (v-mu[j])/sd[j] : 1));
  const A = Array.from({length:n},()=>Array(n).fill(0)), bx = Array(n).fill(0), by = Array(n).fill(0);
  Z.forEach((z,k) => { for(let i=0;i<n;i++){ for(let j=0;j<n;j++) A[i][j]+=z[i]*z[j]; bx[i]+=z[i]*D[k].x; by[i]+=z[i]*D[k].y; } });
  for(let i=1;i<n;i++) A[i][i] += D.length*.01; // ridge: gürültüye karşı kararlılık
  const wx = coz(A,bx), wy = coz(A,by); if(!wx || !wy) return null;
  const dot = (w,z) => w.reduce((a,v,i)=>a+v*z[i],0);
  let e = 0; Z.forEach((z,k) => { e += Math.hypot(dot(wx,z)-D[k].x, dot(wy,z)-D[k].y); });
  return {mu, sd, wx, wy, err: e/D.length};
}
function tahmin(f){
  const m = S.model, z = f.map((v,j) => j ? (v-m.mu[j])/m.sd[j] : 1);
  const d = w => w.reduce((a,v,i)=>a+v*z[i],0);
  return [Math.max(0,Math.min(1,d(m.wx))), Math.max(0,Math.min(1,d(m.wy)))];
}
const imlec = (x,y) => { const c=$('gozImlec'); c.style.left=x*innerWidth+'px'; c.style.top=y*innerHeight+'px'; };
function tikla(x, y){
  const px = x*innerWidth, py = y*innerHeight, h = document.createElement('div');
  h.className = 'gz-halka'; h.style.left = px+'px'; h.style.top = py+'px'; document.body.append(h); setTimeout(() => h.remove(), 520);
  const el = document.elementFromPoint(px, py); if(!el) return;
  const o = {bubbles:true, cancelable:true, clientX:px, clientY:py, view:window, button:0, pointerId:1, isPrimary:true};
  ['pointerdown','mousedown','pointerup','mouseup','click'].forEach(t => el.dispatchEvent(new (t[0]==='p' ? PointerEvent : MouseEvent)(t, o)));
  if(/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && el.focus) el.focus();
}
function dongu(){
  if(!S.run) return; S.raf = requestAnimationFrame(dongu);
  const v = $('gzVideo'); if(v.readyState < 2 || v.currentTime === S.lastT) return; S.lastT = v.currentTime;
  const now = performance.now(), r = S.lm.detectForVideo(v, now);
  if(!r.faceLandmarks || !r.faceLandmarks.length){ S.closedAt = 0; if(!S.cal) durum('Yüz bulunamadı — kameraya bak.'); return; }
  const p = r.faceLandmarks[0], f = oznitelik(p);
  const bs = (r.faceBlendshapes && r.faceBlendshapes[0]) ? r.faceBlendshapes[0].categories : [];
  const sc = n => { const c = bs.find(x => x.categoryName === n); return c ? c.score : 0; };
  const blink = (sc('eyeBlinkLeft') + sc('eyeBlinkRight')) / 2;
  if(S.collect && blink < .5) S.samples.push(f);
  if(blink < .25) S.last = f;
  if(S.cal) return;
  if(Math.abs(p[263].x - p[33].x) < .12){ durum('Biraz kameraya yaklaş.'); }
  if(!S.model){ durum('Yüz algılandı. Şimdi KALİBRE ET.'); return; }
  if(!S.ctl){ durum('Hazır. KONTROLÜ AÇ düğmesine bas.'); return; }
  const c = $('gozImlec');
  if(blink < .35){ // gözler açıkken imleci güncelle
    const t = tahmin(f), d = Math.hypot(t[0]-S.sx, t[1]-S.sy);
    if(d > .006){ const a = Math.min(.85, ayar.hiz + d*6); S.sx += a*(t[0]-S.sx); S.sy += a*(t[1]-S.sy); }
    S.hist.push([now, S.sx, S.sy]); while(S.hist.length && now - S.hist[0][0] > 600) S.hist.shift();
    imlec(S.sx, S.sy);
  }
  if(blink > .5){
    if(!S.closedAt){ S.closedAt = now; const h = S.hist.find(e => e[0] >= now-180) || S.hist[0]; S.frozen = h ? [h[1],h[2]] : [S.sx,S.sy]; }
    c.classList.add('kapali'); c.classList.toggle('hazir', now - S.closedAt >= ayar.blink);
  } else {
    c.classList.remove('kapali','hazir');
    if(S.closedAt){
      const d = now - S.closedAt; S.closedAt = 0;
      if(d >= ayar.blink && d < 1600 && now - S.lastClick > 400){ S.lastClick = now; tikla(S.frozen[0], S.frozen[1]); }
    }
  }
  durum('Kontrol açık — bak ve gözünü kırp = tık.');
}
const bekle = ms => new Promise(r => setTimeout(r, ms));
async function kalibre(){
  if(!S.run || S.cal) return;
  S.cal = true; S.ctl = false; butonlar();
  const H = $('gozHedef'), veri = [], hedefler = [];
  [.08,.36,.64,.92].forEach((y,r) => { const xs = [.06,.28,.5,.72,.94]; (r%2 ? xs.slice().reverse() : xs).forEach(x => hedefler.push([x,y])); });
  $('gozPanel').hidden = true; H.hidden = false;
  let atlanan = 0;
  for(let i=0; i<hedefler.length && S.cal; i++){
    const [x,y] = hedefler[i]; H.style.left = x*100+'vw'; H.style.top = y*100+'vh'; H.textContent = i+1;
    await bekle(700); S.samples = []; S.collect = true; await bekle(900);
    for(let t=0; t<25 && S.cal && S.samples.length < 12; t++) await bekle(100); // veri azsa biraz daha bekle
    S.collect = false;
    if(S.samples.length < 4){ atlanan++; continue; } // bu noktayı atla, kalibrasyonu durdurma
    S.samples.forEach(f => veri.push({f, x, y}));
  }
  H.hidden = true; $('gozPanel').hidden = false;
  if(S.cal){
    const m = veri.length >= 100 ? egit(veri) : null;
    if(m){ S.veri = veri; S.model = m; localStorage.setItem(KEY, JSON.stringify(m)); durum('Kalibrasyon tamam · ortalama sapma ≈ %' + (m.err*100).toFixed(1) + (atlanan ? ' · ' + atlanan + ' nokta atlandı' : '') + (m.err < .06 ? ' (iyi)' : ' (yüksek — daha aydınlık ortamda, başını sabit tutarak tekrarla)')); }
    else durum('Yeterli veri toplanamadı (' + atlanan + ' nokta atlandı). Işığı artır, yüzün tam kadrajda olsun, tekrar dene.');
  }
  S.cal = false; butonlar();
}
async function baslat(){
  try{
    durum('Kamera ve yüz modeli yükleniyor…');
    S.stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:'user', width:{ideal:640}, height:{ideal:480}}, audio:false});
    const v = $('gzVideo'); v.srcObject = S.stream; await v.play();
    const mp = await import(CDN + '/vision_bundle.mjs'), fs = await mp.FilesetResolver.forVisionTasks(CDN + '/wasm');
    const o = d => ({baseOptions:{modelAssetPath: MODEL_URL, delegate: d}, runningMode:'VIDEO', numFaces:1, outputFaceBlendshapes:true});
    try{ S.lm = await mp.FaceLandmarker.createFromOptions(fs, o('GPU')); }catch(e){ S.lm = await mp.FaceLandmarker.createFromOptions(fs, o('CPU')); }
    S.run = true; butonlar(); durum('Kamera açık.'); dongu();
  }catch(e){ durum('Başlatılamadı: ' + e.message); dur(); }
}
function dur(){
  S.run = false; S.ctl = false; S.cal = false; S.collect = false; cancelAnimationFrame(S.raf);
  if(S.stream) S.stream.getTracks().forEach(t => t.stop()); S.stream = null;
  try{ if(S.lm) S.lm.close(); }catch(e){} S.lm = null; $('gzVideo').srcObject = null;
  $('gozHedef').hidden = true; butonlar();
}
function kontrolDegistir(){
  if(!S.run || !S.model) return; S.ctl = !S.ctl; S.hist = []; S.closedAt = 0; butonlar();
}
$('gozDock').onclick = () => { $('gozPanel').hidden = !$('gozPanel').hidden; };
$('gzKapat').onclick = () => { $('gozPanel').hidden = true; };
$('gzBaslat').onclick = baslat; $('gzDur').onclick = dur; $('gzKalibre').onclick = kalibre; $('gzKontrol').onclick = kontrolDegistir;
$('gzHiz').value = ayar.hiz; $('gzBlink').value = ayar.blink; $('gzBlinkV').textContent = ayar.blink;
const kaydet = () => localStorage.setItem(CKEY, JSON.stringify(ayar));
$('gzHiz').oninput = e => { ayar.hiz = +e.target.value; kaydet(); };
$('gzBlink').oninput = e => { ayar.blink = +e.target.value; $('gzBlinkV').textContent = ayar.blink; kaydet(); };
const nav = $('gozNav'); if(nav) nav.addEventListener('click', e => { e.preventDefault(); $('gozPanel').hidden = false; });
document.addEventListener('keydown', e => { if(e.altKey && e.key.toLowerCase() === 'g') kontrolDegistir(); if(e.key === 'Escape' && S.cal) S.cal = false; });
// Gerçek fare tıklaması = ek düzeltme: tıkladığın yere baktığını varsayıp modeli geliştirir
document.addEventListener('click', e => {
  if(!e.isTrusted || !S.ctl || !S.model || !S.last || !S.veri) return;
  const x = e.clientX/innerWidth, y = e.clientY/innerHeight;
  for(let k=0;k<6;k++) S.veri.push({f:S.last, x, y});
  if(S.veri.length > 3000) S.veri.splice(0, S.veri.length-3000);
  const m = egit(S.veri); if(m){ S.model = m; localStorage.setItem(KEY, JSON.stringify(m)); }
}, true);
window.addEventListener('beforeunload', dur);
butonlar();
// El kontrolü dosyasını otomatik yükle (js/el.js)
const elJs = document.createElement('script'); elJs.src = 'js/el.js'; document.body.append(elJs);
})();
