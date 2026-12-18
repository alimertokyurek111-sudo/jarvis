/* JARVIS — Panel, haberler, özel komutlar */
// ---------------- 8 + 9) PANEL VE HABERLER ----------------
async function havaPanel(){
  const o = await havaOzeti();
  document.getElementById('dHava').textContent = o ? o.replace('sıcaklık ', '').replace(' derece', '°') : 'konum izni yok';
}
function panelGuncelle(){
  const g = id => document.getElementById(id);
  g('dNot').textContent = notes.length;
  g('dHat').textContent = aktifHatirlatici;
  g('dHaf').textContent = hafiza.length;
  const idler = Object.keys(cihazlar);
  g('dEv').textContent = idler.length ? (idler.filter(i => cihazlar[i].durum === 'acik').length + ' / ' + idler.length + ' açık') : 'cihaz yok';
}
async function haberlerYukle(){
  const el = document.getElementById('dHaber');
  el.textContent = 'Yükleniyor...';
  try{
    const r = await fetch(WORKER_URL + '/news');
    if(!r.ok) throw new Error('HTTP ' + r.status);
    const d = await r.json();
    const l = (d.haberler || []).slice(0, 6);
    if(!l.length) throw new Error('haber kaynağı boş');
    el.innerHTML =
      l.map(h =>
        '<div class="haber-satir">' +
        escapeHtml(h.baslik) +
        '<small>' +
        escapeHtml(h.kaynak || 'Haber kaynağı') +
        (h.tarih ? ' · ' + escapeHtml(h.tarih) : '') +
        '</small></div>'
      ).join('');
    return l;
  }catch(e){
    console.warn('Haberler yüklenemedi:', e);
    el.textContent = 'Haber akışına şu an ulaşılamıyor.';
    return [];
  }
}
async function haberOzeti(){
  const l = await haberlerYukle();
  if(!l.length){ respond('Haberleri şu an alamadım.'); return; }
  respond(await askClaude('Aşağıdaki güncel haber başlıklarından en önemli 4-5 tanesini seçip sesli okunacak şekilde kısa ve akıcı Türkçe ile özetle:\n' + l.map(h => '- ' + h.baslik).join('\n')));
}
setInterval(panelGuncelle, 2000);
setInterval(() => { if(mevcutKullanici) havaPanel(); }, 600000);

// ---------------- ÖZEL KOMUTLAR ----------------
async function ozelKomut(raw, t){
  let m;
  if(/hafızamı (göster|oku)|hakkımda ne biliyorsun|beni tan[ıi]yor musun/.test(t)){
    respond(hafiza.length ? ('Senin hakkında şunları biliyorum: ' + hafiza.map(h => h.t).join('. ') + '.') : 'Henüz hakkında kayıtlı bir şey yok. Konuştukça öğrenirim, ya da "hatırla: ..." diyebilirsin.');
    return true;
  }
  if(/hafızay[ıi] (temizle|sil)|her şeyi unut/.test(t)){ hafiza = []; await hafizaKaydet(); respond('Hafızamı temizledim.'); return true; }
  if((m = raw.match(/^(?:bunu )?hat[ıi]rla[:\s]+(.+)/i))){
    const eklendi = await hafizayaEkle(m[1]);
    respond(eklendi ? 'Tamam, hatırlayacağım: ' + m[1] : 'Bunu zaten biliyorum.');
    return true;
  }
  if((m = raw.match(/^unut[:\s]+(.+)/i))){
    const k = m[1].toLowerCase(), once = hafiza.length;
    hafiza = hafiza.filter(h => !h.t.toLowerCase().includes(k));
    await hafizaKaydet();
    respond(hafiza.length < once ? 'Unuttum.' : 'Bu konuda kayıtlı bir şey bulamadım.');
    return true;
  }
  if(/belgeyi (kapat|kald[ıi]r|unut)|dosyay[ıi] (kapat|kald[ıi]r)/.test(t)){ ekDoc = null; ekGoster(); respond('Belgeyi kapattım.'); return true; }
  if(/görseli kald[ıi]r|resmi kald[ıi]r/.test(t)){ ekResim = null; ekGoster(); respond('Görseli kaldırdım.'); return true; }
  if(/yeni sohbet|konuşmay[ıi] s[ıi]f[ıi]rla|konuşmay[ıi] unut/.test(t)){ history = []; ozet = ''; respond('Konuşma geçmişini sıfırladım, ama seni hatırlıyorum.'); return true; }
  if(/haberler|haberleri (oku|özetle|anlat)|gündemde ne var/.test(t)){ await haberOzeti(); return true; }
  if(/uyand[ıi]rma a[çc]/.test(t)){ await wakeDegistir(true); return true; }
  if(/uyand[ıi]rma kapat/.test(t)){ await wakeDegistir(false); return true; }
  return false;
}

// düğmeler
const dosyaInput = document.getElementById('dosyaInput'), kameraInput = document.getElementById('kameraInput');
document.getElementById('dosyaBtn').onclick = () => dosyaInput.click();
document.getElementById('kameraBtn').onclick = () => kameraInput.click();
dosyaInput.onchange = () => { dosyaIsle(dosyaInput.files[0]); dosyaInput.value = ''; };
kameraInput.onchange = () => { dosyaIsle(kameraInput.files[0]); kameraInput.value = ''; };
document.getElementById('wakeBtn').onclick = () => wakeDegistir();
document.getElementById('haberBtn').onclick = haberlerYukle;
