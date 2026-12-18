/* JARVIS — Cloudflare Worker + Groq, hafıza, sohbet */
const WORKER_URL = 'https://jarvis-proxy.alimertokyurek111.workers.dev';
const MODEL_GORSEL = 'qwen/qwen3.8-27b';
const MAX_MESAJ = 40; // bu kadar mesajdan sonra eskiler özetlenip hafızaya alınır
const SISTEM_TEMEL = 'Sen JARVIS adlı, Türkçe konuşan sesli bir yapay zeka asistanısın. Cevapların sesli okunacak, bu yüzden markdown, yıldız işareti veya liste işaretleri kullanma, düz konuşma dili kullan. Basit sorulara 1-3 cümlede net cevap ver. Tarif, nasıl yapılır, adım adım açıklama gibi detay gerektiren sorularda gerçek bir uzman gibi sırayla, doğal cümlelerle, ihtiyaç kadar uzun anlat.';

let hafiza = [];   // [{t:'Adı Ali', ts:123}]
let ozet = '';     // eski konuşmaların özeti
let ekDoc = null;  // {ad, metin}
let ekResim = null;// dataURL
let aktifHatirlatici = 0;
let cevapSayaci = 0;
let wakeMode = false;
let wakePencere = 0;

async function workerPost(govde){
  const r = await fetch(WORKER_URL, {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(govde)});
  return r.json();
}
const cevapMetni = d => (d && d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content) || '';

// ---------------- 1) KALICI HAFIZA ----------------
async function hafizaYukle(){
  try{
    if(firebaseHazir && hafizaRef){ const s = await hafizaRef.once('value'); hafiza = s.val() || []; }
    else hafiza = JSON.parse(localStorage.getItem('jarvis-hafiza-local') || '[]');
  }catch(e){ hafiza = []; }
}
async function hafizaKaydet(){
  hafiza = hafiza.slice(-80);
  try{
    if(firebaseHazir && hafizaRef) await hafizaRef.set(hafiza);
    else localStorage.setItem('jarvis-hafiza-local', JSON.stringify(hafiza));
  }catch(e){ console.warn('hafıza kaydedilemedi', e); }
}
async function hafizayaEkle(metin){
  metin = (metin || '').trim();
  if(!metin) return false;
  if(hafiza.some(h => h.t.toLowerCase() === metin.toLowerCase())) return false;
  hafiza.push({t: metin, ts: Date.now()});
  await hafizaKaydet();
  return true;
}
// Her 2 cevapta bir, konuşmadan kalıcı bilgileri kendiliğinden çıkarır.
async function hafizaCikar(kullanici, asistan){
  try{
    const mevcut = hafiza.map(h => h.t).join('\n') || '(boş)';
    const d = await workerPost({
      system: 'Görevin konuşmadan kullanıcı hakkında KALICI ve işe yarar bilgileri çıkarmak: isim, yaşadığı yer, işi/okulu, tercihleri, sevdiği/sevmediği şeyler, aile/arkadaşlar, projeleri, alışkanlıkları, verdiği kararlar. Geçici şeyleri (saat, hava, anlık sorular) yazma. Zaten kayıtlı olanları tekrar etme. SADECE JSON dizisi döndür, örnek: ["Adı Ali","Kahveyi sade içer"]. Yeni bilgi yoksa [] döndür. Her madde kısa bir Türkçe cümle olsun.',
      messages: [{role:'user', content: 'Kayıtlı bilgiler:\n' + mevcut + '\n\nKullanıcı: ' + kullanici + '\nAsistan: ' + asistan.slice(0, 500)}],
      temperature: 0, max_tokens: 300
    });
    const m = cevapMetni(d).match(/\[[\s\S]*\]/);
    if(!m) return;
    for(const y of JSON.parse(m[0])){
      if(typeof y === 'string' && y.length > 3 && y.length < 200) await hafizayaEkle(y);
    }
  }catch(e){ console.warn('hafıza çıkarma hatası', e); }
}

// ---------------- 6) UZUN BAĞLAM ----------------
async function gecmisiOzetle(){
  if(history.length <= MAX_MESAJ) return;
  const eski = history.splice(0, 20);
  const metin = eski.map(m => (m.role === 'user' ? 'Kullanıcı: ' : 'JARVIS: ') + (typeof m.content === 'string' ? m.content : '[görsel]')).join('\n');
  try{
    const d = await workerPost({
      system: 'Aşağıdaki konuşmayı, sonradan kaldığın yerden devam edebilmek için önemli ayrıntıları koruyarak Türkçe ve en fazla 8 cümlede özetle.',
      messages: [{role:'user', content: (ozet ? 'Önceki özet: ' + ozet + '\n\n' : '') + metin}],
      temperature: 0.2, max_tokens: 400
    });
    const s = cevapMetni(d);
    if(s) ozet = s;
  }catch(e){ /* özet alınamazsa sadece en eski mesajlar düşer, sohbet sürer */ }
}

function sistemMesaji(ekstra){
  let s = SISTEM_TEMEL;
  if(hafiza.length) s += '\n\nKullanıcı hakkında bildiklerin (doğal şekilde kullan, gereksiz yere sayma):\n- ' + hafiza.map(h => h.t).join('\n- ');
  if(ozet) s += '\n\nBu konuşmanın daha önceki kısmının özeti: ' + ozet;
  if(ekstra) s += '\n\n' + ekstra;
  s += '\n\nŞu anki tarih ve saat: ' + new Date().toLocaleString('tr-TR') + '.';
  return s;
}

// ---------------- ANA SOHBET ----------------
async function askClaude(userText, ekstra){
  const gonderilenResim = ekResim;
  let icerik = userText, model = null;
  if(gonderilenResim){
    icerik = [{type:'text', text: userText}, {type:'image_url', image_url:{url: gonderilenResim}}];
    model = MODEL_GORSEL;
  }
  history.push({role:'user', content: icerik});
  let sistem = sistemMesaji(ekstra);
  if(ekDoc){
    let belgeMetni = ekDoc.metin;

    // Ders programı gibi yapılandırılmış PDF'lerde kullanıcı bir gün adı
    // soruyorsa bütün belgeyi değil, doğrudan o günün satırını öne çıkar.
    const gunEslesme = userText.match(/\b(pazartesi|salı|çarşamba|perşembe|cuma|cumartesi|pazar)\b/i);

    if(ekDoc.bolumler && gunEslesme){
      const anahtar = gunEslesme[1].toLowerCase();
      const secili = ekDoc.bolumler[anahtar];

      if(secili){
        belgeMetni =
          'KULLANICININ SORDUĞU GÜNÜN YAPILANDIRILMIŞ SATIRI:\n' +
          secili +
          '\n\nDİĞER BELGE İÇERİĞİ GEREKİRSE:\n' +
          ekDoc.metin.slice(0, 8000);
      }
    }

    sistem +=
      '\n\nKULLANICININ YÜKLEDİĞİ BELGE ("' +
      ekDoc.ad +
      '"). Cevabı bu belgedeki gerçek içeriğe göre ver. ' +
      'Tablo varsa satır ve sütun ilişkisini bozma. ' +
      'Belgede olmayan dersi, saati veya bilgiyi uydurma.\n' +
      belgeMetni.slice(0, 18000);
  }
  if(gonderilenResim) sistem += '\n\nKullanıcı bir görsel gönderdi. Görseli ayrıntılı ve doğru anlat, içindeki yazıları/rakamları oku. Görseldeki gerçek kişileri yüzlerinden tanıma; sadece görünümlerini ve bağlamı anlat.';
  try{
    const govde = {system: sistem, messages: history.slice(-MAX_MESAJ)};
    if(model) govde.model = model;
    const d = await workerPost(govde);
    console.log('JARVIS worker cevabı:', d);
    if(d.error){ history.pop(); return 'API HATASI: ' + (d.error.message || JSON.stringify(d.error)); }
    const metin = cevapMetni(d) || ('Boş cevap geldi. Ham veri: ' + JSON.stringify(d).slice(0, 600));
    if(gonderilenResim){ history[history.length-1].content = userText + ' [görsel eklenmişti]'; ekResim = null; ekGoster(); }
    history.push({role:'assistant', content: metin});
    gecmisiOzetle();
    cevapSayaci++;
    if(cevapSayaci % 2 === 0 && userText.length > 15) hafizaCikar(userText, metin);
    return metin;
  }catch(e){
    console.error(e);
    history.pop();
    return 'Şu an sohbete bağlanamadım. Sabit komutlar (not, hava durumu, hesaplama, site açma vb.) yine de çalışır.';
  }
}

// ---------------- 5) İNTERNET ARAMASI ----------------
