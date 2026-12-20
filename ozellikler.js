/* JARVIS MERKEZ — Günaydın özeti, hatırlatıcı, ders/sınav, liste, oyun, tema */
(() => {
const KONUM = [38.42, 27.14]; // hava durumu için enlem, boylam (İzmir)
const $ = (s, r = document) => r.querySelector(s);
const ls = (k, d) => { try{ return JSON.parse(localStorage.getItem('jv-' + k)) ?? d; }catch(e){ return d; } };
const sv = (k, v) => localStorage.setItem('jv-' + k, JSON.stringify(v));
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const GUN = ['pazar','pazartesi','salı','çarşamba','perşembe','cuma','cumartesi'];
let hat = ls('hat', []), liste = ls('liste', []), ders = ls('ders', {}), sinav = ls('sinav', []), sekme = 'ozet';
const say = m => { try{ addLog(m, 'ai'); setTranscript(m, 'ai'); }catch(e){} try{ speak(m); }catch(e){} };
const tarihYaz = t => new Date(t).toLocaleString('tr-TR', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'});

// ---- Tema ----
const TEMA = {mavi:0, yeşil:-55, kırmızı:165, mor:75, altın:-150};
function tema(n){ document.documentElement.style.filter = TEMA[n] ? 'hue-rotate(' + TEMA[n] + 'deg)' : ''; sv('tema', n); }
tema(ls('tema', 'mavi'));

// ---- Hatırlatıcı ----
function hatParse(t){
  const now = new Date(); let d = null, m;
  if(m = t.match(/(\d+)\s*(dakika|dk|saat)\s*sonra/)) d = new Date(+now + (+m[1]) * (m[2] === 'saat' ? 36e5 : 6e4));
  else if(m = t.match(/(\d{1,2})[:.](\d{2})|saat\s*(\d{1,2})|(\d{1,2})\s*'?(?:da|de|ta|te)\b/)){
    d = new Date(now); d.setHours(+(m[1] || m[3] || m[4]), +(m[2] || 0), 0, 0);
    if(/yarın/.test(t)) d.setDate(d.getDate() + 1); else if(d <= now) d.setDate(d.getDate() + 1);
  }
  if(!d) return null;
  const text = t.replace(/yarın|bugün|hatırlat\w*|bana|lütfen|saat|\d+\s*(dakika|dk|saat)\s*sonra|\d{1,2}[:.]\d{2}|\d{1,2}\s*'?(da|de|ta|te)\b|\d{1,2}/g, ' ').replace(/\s+/g, ' ').trim();
  return {t: +d, text: text || 'Hatırlatıcı'};
}
function bip(){ try{ const a = new AudioContext(), o = a.createOscillator(); o.frequency.value = 880; o.connect(a.destination); o.start(); setTimeout(() => { o.stop(); a.close(); }, 400); }catch(e){} }
setInterval(() => {
  let ch = false;
  hat.forEach(h => { if(!h.d && h.t <= Date.now()){ h.d = 1; ch = true; bip(); say('Hatırlatma: ' + h.text);
    try{ if(Notification.permission === 'granted') new Notification('JARVIS', {body: h.text}); }catch(e){} } });
  if(ch){ sv('hat', hat); if($('#jvM') && !$('#jvM').hidden) ciz(); }
}, 15000);

// ---- Günaydın özeti ----
async function ozet(){
  const n = new Date(); let s = 'Günaydın. Bugün ' + n.toLocaleDateString('tr-TR', {weekday:'long', day:'numeric', month:'long'}) + '. ';
  try{
    const j = await (await fetch('https://api.open-meteo.com/v1/forecast?latitude=' + KONUM[0] + '&longitude=' + KONUM[1] + '&current=temperature_2m&daily=temperature_2m_max,precipitation_probability_max&timezone=auto&forecast_days=1')).json();
    s += 'Hava şu an ' + Math.round(j.current.temperature_2m) + ' derece, en yüksek ' + Math.round(j.daily.temperature_2m_max[0]) + ', yağış ihtimali yüzde ' + j.daily.precipitation_probability_max[0] + '. ';
  }catch(e){}
  const dg = ders[GUN[n.getDay()]]; if(dg) s += 'Bugünkü derslerin: ' + dg + '. ';
  const bh = hat.filter(h => !h.d && new Date(h.t).toDateString() === n.toDateString());
  if(bh.length) s += 'Bugün ' + bh.length + ' hatırlatıcın var: ' + bh.map(h => h.text).join(', ') + '. ';
  const yk = sinav.filter(x => +new Date(x.t) > Date.now()).sort((a,b) => new Date(a.t) - new Date(b.t))[0];
  if(yk) s += 'En yakın sınav ' + yk.ad + ', ' + Math.ceil((new Date(yk.t) - n) / 864e5) + ' gün kaldı. ';
  const acik = liste.filter(x => !x.d).length; if(acik) s += 'Alışveriş listende ' + acik + ' ürün var. ';
  try{ const d = await aramaYap(['Türkiye gündem son dakika haberler']); const b = (d.haberler || []).slice(0, 3).map(h => h.baslik);
    if(b.length) s += 'Gündemden başlıklar: ' + b.join('. ') + '. '; }catch(e){}
  say(s);
}

// ---- Sesli komutlar ----
function komut(t){
  const k = t.toLocaleLowerCase('tr-TR'); let m;
  if(/günayd[ıi]n|günlük özet/.test(k)){ ozet(); return true; }
  if(/hatırlatıcılarım|hatırlatmalarım/.test(k)){ const a = hat.filter(h => !h.d); say(a.length ? a.map(h => tarihYaz(h.t) + ' ' + h.text).join('. ') : 'Bekleyen hatırlatıcın yok.'); return true; }
  if(/hatırlat/.test(k)){ const p = hatParse(k); if(!p){ say('Saati anlayamadım. Örneğin: yarın 9\'da ilaç hatırlat.'); return true; }
    hat.push({id: Date.now(), t: p.t, text: p.text, d: 0}); sv('hat', hat); try{ Notification.requestPermission(); }catch(e){}
    say(tarihYaz(p.t) + ' için kaydettim: ' + p.text); return true; }
  if(m = k.match(/(?:listeye|listeme)\s+(.+?)\s+ekle|(.+?)\s+(?:listeye|listeme)\s+ekle/)){ const x = (m[1] || m[2]).trim(); liste.push({id: Date.now(), ad: x, d: 0}); sv('liste', liste); say(x + ' listeye eklendi.'); return true; }
  if(/listemi oku|alışveriş listem|listemde ne var/.test(k)){ const a = liste.filter(x => !x.d); say(a.length ? 'Listende: ' + a.map(x => x.ad).join(', ') + '.' : 'Listen boş.'); return true; }
  if(/listeyi temizle/.test(k)){ liste = []; sv('liste', liste); say('Liste temizlendi.'); return true; }
  if(/derslerim|hangi ders/.test(k)){ const g = /yarın/.test(k) ? (new Date().getDay() + 1) % 7 : new Date().getDay();
    say(ders[GUN[g]] ? (/yarın/.test(k) ? 'Yarın' : 'Bugün') + ' derslerin: ' + ders[GUN[g]] : 'Bu gün için ders girilmemiş. Merkez menüsünden ekleyebilirsin.'); return true; }
  if(/sınav/.test(k) && /kaç gün|ne zaman/.test(k)){ const y = sinav.filter(x => +new Date(x.t) > Date.now()).sort((a,b) => new Date(a.t) - new Date(b.t))[0];
    say(y ? y.ad + ' sınavına ' + Math.ceil((new Date(y.t) - new Date()) / 864e5) + ' gün kaldı.' : 'Kayıtlı sınav yok.'); return true; }
  if(/oyun/.test(k) && /aç|oyna/.test(k)){ sekme = 'oyun'; ac(); return true; }
  return false;
}
if(typeof handleInput === 'function'){ const _h = handleInput; window.handleInput = function(t){ try{ if(komut(String(t))) return; }catch(e){ console.error(e); } return _h.apply(this, arguments); }; }

// ---- Arayüz ----
document.body.insertAdjacentHTML('beforeend', '<button id="jvDock" title="JARVIS Merkez">✦</button><div id="jvM" hidden><div class="jv-kutu"><div class="jv-ust"><b>✦ JARVIS MERKEZ</b><button id="jvX">×</button></div><div class="jv-sek" id="jvSek"></div><div id="jvIc"></div></div></div>');
const SEK = {ozet:'☀ Özet', hat:'⏰ Hatırlat', ders:'🎓 Ders', liste:'🛒 Liste', oyun:'🎮 Oyun', tema:'🎨 Tema'};
function ac(){ $('#jvM').hidden = false; ciz(); }
$('#jvDock').onclick = () => $('#jvM').hidden ? ac() : ($('#jvM').hidden = true);
$('#jvX').onclick = () => { $('#jvM').hidden = true; };
$('#jvM').onclick = e => { if(e.target.id === 'jvM') e.target.hidden = true; };
let sayi = null;
function ciz(){
  $('#jvSek').innerHTML = Object.entries(SEK).map(([k, v]) => '<button class="' + (k === sekme ? 'on' : '') + '" data-s="' + k + '">' + v + '</button>').join('');
  $('#jvSek').querySelectorAll('button').forEach(b => b.onclick = () => { sekme = b.dataset.s; ciz(); });
  const C = $('#jvIc'); let h = '';
  if(sekme === 'ozet') h = '<p>Sabah rutinini tek tuşla dinle: tarih, hava, derslerin, hatırlatıcıların, sınav ve gündem.</p><button class="jv-b" id="oz">☀ Günaydın özetini oku</button><p class="jv-k">Sesle: "günaydın", "hatırlat", "listeye süt ekle", "bugün hangi derslerim var", "sınava kaç gün kaldı".</p>';
  if(sekme === 'hat') h = '<div class="jv-f"><input id="hm" placeholder="Ne hatırlatayım?"><input id="ht" type="datetime-local"><button class="jv-b" id="ha">Ekle</button></div>' +
    (hat.length ? hat.slice().sort((a, b) => a.t - b.t).map(x => '<div class="jv-s' + (x.d ? ' d' : '') + '"><span>' + tarihYaz(x.t) + ' — ' + esc(x.text) + '</span><button data-hs="' + x.id + '">🗑</button></div>').join('') : '<p class="jv-k">Hatırlatıcı yok. Sesle de ekleyebilirsin: "yarın 9\'da ilaç hatırlat".</p>');
  if(sekme === 'ders') h = '<div class="jv-g">' + GUN.slice(1).concat(GUN[0]).map(g => '<label>' + g + '<input data-d="' + g + '" value="' + esc(ders[g] || '') + '" placeholder="09:00 Matematik, 11:00 Fizik"></label>').join('') + '</div><h4>Sınavlar</h4><div class="jv-f"><input id="sa" placeholder="Sınav adı"><input id="st" type="date"><button class="jv-b" id="sk">Ekle</button></div>' +
    sinav.map(x => '<div class="jv-s"><span>' + esc(x.ad) + ' — ' + x.t + ' (' + Math.ceil((new Date(x.t) - new Date()) / 864e5) + ' gün)</span><button data-ss="' + x.id + '">🗑</button></div>').join('');
  if(sekme === 'liste') h = '<div class="jv-f"><input id="lm" placeholder="Ürün ekle"><button class="jv-b" id="la">Ekle</button><button id="lt">Temizle</button></div>' +
    (liste.length ? liste.map(x => '<div class="jv-s' + (x.d ? ' d' : '') + '"><span data-lc="' + x.id + '">' + (x.d ? '☑' : '☐') + ' ' + esc(x.ad) + '</span><button data-ls="' + x.id + '">🗑</button></div>').join('') : '<p class="jv-k">Liste boş.</p>');
  if(sekme === 'oyun') h = '<h4>Sayı Tahmini (1-100)</h4><div class="jv-f"><input id="gs" type="number" min="1" max="100"><button class="jv-b" id="gt">Tahmin et</button><button id="gy">Yeni oyun</button></div><p id="gm" class="jv-k">Bir sayı tuttum.</p><h4>Taş Kağıt Makas</h4><div class="jv-f"><button class="jv-b" data-t="0">✊ Taş</button><button class="jv-b" data-t="1">✋ Kağıt</button><button class="jv-b" data-t="2">✌ Makas</button></div><p id="tm" class="jv-k"></p>';
  if(sekme === 'tema') h = '<div class="jv-f">' + Object.keys(TEMA).map(k => '<button class="jv-b' + (ls('tema', 'mavi') === k ? ' on' : '') + '" data-th="' + k + '">' + k.toUpperCase() + '</button>').join('') + '</div>';
  C.innerHTML = h; bagla(C);
}
function bagla(C){
  const g = s => C.querySelector(s), yenile = () => { ciz(); };
  if(g('#oz')) g('#oz').onclick = () => { $('#jvM').hidden = true; ozet(); };
  if(g('#ha')) g('#ha').onclick = () => { const t = g('#ht').value, x = g('#hm').value.trim(); if(!t || !x) return; hat.push({id: Date.now(), t: +new Date(t), text: x, d: 0}); sv('hat', hat); try{ Notification.requestPermission(); }catch(e){} yenile(); };
  C.querySelectorAll('[data-hs]').forEach(b => b.onclick = () => { hat = hat.filter(x => x.id != b.dataset.hs); sv('hat', hat); yenile(); });
  C.querySelectorAll('[data-d]').forEach(i => i.onchange = () => { ders[i.dataset.d] = i.value.trim(); sv('ders', ders); });
  if(g('#sk')) g('#sk').onclick = () => { const a = g('#sa').value.trim(), t = g('#st').value; if(!a || !t) return; sinav.push({id: Date.now(), ad: a, t}); sv('sinav', sinav); yenile(); };
  C.querySelectorAll('[data-ss]').forEach(b => b.onclick = () => { sinav = sinav.filter(x => x.id != b.dataset.ss); sv('sinav', sinav); yenile(); });
  if(g('#la')) g('#la').onclick = () => { const x = g('#lm').value.trim(); if(!x) return; liste.push({id: Date.now(), ad: x, d: 0}); sv('liste', liste); yenile(); };
  if(g('#lm')) g('#lm').onkeydown = e => { if(e.key === 'Enter') g('#la').click(); };
  if(g('#lt')) g('#lt').onclick = () => { liste = []; sv('liste', liste); yenile(); };
  C.querySelectorAll('[data-lc]').forEach(b => b.onclick = () => { const x = liste.find(y => y.id == b.dataset.lc); x.d = x.d ? 0 : 1; sv('liste', liste); yenile(); });
  C.querySelectorAll('[data-ls]').forEach(b => b.onclick = () => { liste = liste.filter(x => x.id != b.dataset.ls); sv('liste', liste); yenile(); });
  if(g('#gt')){ sayi = sayi || 1 + Math.floor(Math.random() * 100); let n = 0;
    g('#gt').onclick = () => { const v = +g('#gs').value; n++; g('#gm').textContent = v === sayi ? '🎉 Bildin! ' + n + ' denemede.' : v < sayi ? '⬆ Daha büyük' : '⬇ Daha küçük'; if(v === sayi) sayi = null; };
    g('#gy').onclick = () => { sayi = 1 + Math.floor(Math.random() * 100); n = 0; g('#gm').textContent = 'Yeni sayı tuttum.'; }; }
  C.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { const a = +b.dataset.t, j = Math.floor(Math.random() * 3), A = ['Taş', 'Kağıt', 'Makas'];
    g('#tm').textContent = 'Sen: ' + A[a] + ' · JARVIS: ' + A[j] + ' → ' + (a === j ? 'Berabere' : (a - j + 3) % 3 === 1 ? 'Sen kazandın 🎉' : 'JARVIS kazandı 🤖'); });
  C.querySelectorAll('[data-th]').forEach(b => b.onclick = () => { tema(b.dataset.th); yenile(); });
}
})();
