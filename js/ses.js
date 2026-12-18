/* JARVIS SES MODELLERİ — tarayıcının ses listesi yerine hazır ses modelleri */
const SES_MODELLERI = {
  jarvis:{ad:'JARVIS',aciklama:'Derin, sakin erkek',cins:'e',pitch:0.8,rate:0.98},
  friday:{ad:'FRIDAY',aciklama:'Net, akıcı kadın',cins:'k',pitch:1.1,rate:1.05},
  sakin:{ad:'SAKİN',aciklama:'Yumuşak, yavaş kadın',cins:'k',pitch:0.95,rate:0.9},
  agir:{ad:'AĞIR ABİ',aciklama:'Çok kalın, yavaş erkek',cins:'e',pitch:0.55,rate:0.85},
  robot:{ad:'ROBOT',aciklama:'Metalik, düz ton',cins:'e',pitch:0.45,rate:0.95},
  hizli:{ad:'HIZLI',aciklama:'Enerjik, tiz kadın',cins:'k',pitch:1.35,rate:1.25}
};
let sesModeli = localStorage.getItem('jarvis-ses-modeli') || 'jarvis';
if(!SES_MODELLERI[sesModeli]) sesModeli = 'jarvis';
let secilenSes = '', sesPitch = 1; // eski kodlarla uyumluluk için duruyor

function sesBul(m){
  if(!('speechSynthesis' in window)) return null;
  const tr = speechSynthesis.getVoices().filter(x => /^tr/i.test(x.lang));
  const re = m.cins === 'e' ? /tolga|ahmet|cem|sinan|male|erkek/i : /emel|yelda|filiz|female|kad[ıi]n|google/i;
  const online = tr.filter(x => /natural|online/i.test(x.name));
  return online.find(x => re.test(x.name)) || tr.find(x => re.test(x.name)) || online[0] || tr[0] || null;
}
function speak(text){
  if(!ttsEnabled || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const m = SES_MODELLERI[sesModeli], v = sesBul(m);
  (text.match(/[^.!?\n]+[.!?]*/g) || [text]).map(s => s.trim()).filter(Boolean).forEach(p => {
    const u = new SpeechSynthesisUtterance(p);
    u.lang = 'tr-TR'; if(v) u.voice = v;
    u.pitch = m.pitch; u.rate = m.rate * (ttsRate / 1.02);
    speechSynthesis.speak(u);
  });
}
function sesBilgiYaz(){
  const b = document.getElementById('sesBilgi'); if(!b) return;
  const v = sesBul(SES_MODELLERI[sesModeli]);
  b.textContent = v ? 'Motor: ' + v.name : 'Türkçe ses bulunamadı — cihazına Türkçe ses paketi kur.';
}
function sesKartlariCiz(){
  const k = document.getElementById('sesModelleri'); if(!k) return;
  k.innerHTML = Object.entries(SES_MODELLERI).map(([id,m]) =>
    '<button class="ses-kart' + (id === sesModeli ? ' aktif' : '') + '" data-ses="' + id + '"><b>' + m.ad + '</b><small>' + m.aciklama + '</small></button>').join('');
  k.querySelectorAll('.ses-kart').forEach(b => b.onclick = () => sesModeliSec(b.dataset.ses, true));
  sesBilgiYaz();
}
function sesModeliSec(id, dene){
  if(!SES_MODELLERI[id]) return;
  sesModeli = id; localStorage.setItem('jarvis-ses-modeli', id); sesKartlariCiz();
  if(dene) speak('Merhaba, ben ' + SES_MODELLERI[id].ad + '. Sesim böyle.');
}
if('speechSynthesis' in window) speechSynthesis.onvoiceschanged = sesBilgiYaz;
sesKartlariCiz();
document.getElementById('sesTest').onclick = () => speak('Merhaba, ben JARVIS. Sesimin tonu ve hızı böyle.');
// ---- Araya girme (konuşurken susma) ----
function sesKonusuyorMu(){ return 'speechSynthesis' in window && speechSynthesis.speaking; }
function susturKonusma(){ try{ speechSynthesis.cancel(); }catch(e){} }
function yankiMi(t){
  const n = s => s.toLocaleLowerCase('tr-TR').replace(/[^a-zçğıöşü0-9\s]/g, '').split(/\s+/).filter(Boolean);
  const a = new Set(n(lastAiText || '')), w = n(t);
  return w.length > 0 && w.filter(x => a.has(x)).length / w.length >= 0.6;
}
document.addEventListener('keydown', e => { if(e.key === 'Escape') susturKonusma(); });
