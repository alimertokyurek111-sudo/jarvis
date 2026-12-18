/* JARVIS — İnternet araması, spor ve haber cevapları */
const ARAMA_RE = /bug[üu]n|d[üu]n\b|bu hafta|bu ay|son dakika|haber|güncel|şu an|şimdi|dolar|euro|sterlin|alt[ıi]n|borsa|bitcoin|maç|skor|kim kazand[ıi]|fiyat|son durum|ne oldu|açıklad[ıi]|seçim|internette ara|internette|webde|web'de|google'da|google da|araştır|araştırma yap|kimdir|nedir|hakkında bilgi|bilgi ver|nasıl çalışır|kaç yılında|ne zaman bulundu|gündem|neler oluyor|ne var ne yok|gelişme|trend|çıktı mı|ne kadar|kaç tl|kaç lira|vizyon|transfer|puan durumu|deprem|başkan|cumhurbaşkan/;
const GUNDEM_RE = /gündem|neler oluyor|ne var ne yok|son gelişme|dünyada ne oluyor/;
const FIL = new Set(['jarvis','naber','söyle','söylesene','anlat','anlatsana','bana','bak','şöyle','diyorum','diyom','lütfen','hadi','kanka','abi','ya','yani']);
const sorguTemizle = t => t.toLocaleLowerCase('tr-TR').replace(/[?!.,;:'"]/g, ' ').split(/\s+/).filter(w => w && !FIL.has(w)).join(' ');

async function internetAra(q){
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const url = WORKER_URL + '/search?q=' + encodeURIComponent(q);
    const r = await fetch(url, {method: 'GET', signal: controller.signal, headers: {'Accept': 'application/json'}});
    const raw = await r.text();
    console.log('[JARVIS] Worker HTTP:', r.status, raw);
    if (!r.ok) throw new Error('HTTP hatası: ' + r.status);
    return JSON.parse(raw);
  } catch(e) {
    console.error('[JARVIS] İnternet araması başarısız:', e);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function aramaYap(sorgular){
  const liste = await Promise.all(sorgular.map(internetAra));
  const m = {ok:false, sonuclar:[], haberler:[], spor:[], doviz:''}, gor = new Set();
  const ekle = (hedef, arr) => (arr || []).forEach(x => { const k = x.link || x.baslik; if(!gor.has(k)){ gor.add(k); hedef.push(x); } });
  liste.forEach(d => {
    if(!d) return;
    if(d.ok) m.ok = true;
    ekle(m.sonuclar, d.sonuclar); ekle(m.haberler, d.haberler);
    if(!m.spor.length) m.spor = d.spor || [];
    if(d.doviz && !m.doviz) m.doviz = d.doviz;
  });
  return m;
}

function sporCevabiniHazirla(sporlar, soru){
  if(!Array.isArray(sporlar) || !sporlar.length) return '';
  const mac = sporlar[0];
  const takimlar = (mac.takimlar || []).filter(t => t && t.ad);
  const skorVar = takimlar.length >= 2 && takimlar.every(t => t.skor !== '' && t.skor !== null && t.skor !== undefined);
  const netEslesme = Number(mac.puan || 0) >= 10;
  if(netEslesme && skorVar){
    const isimler = takimlar.slice(0,2).map(t => t.ad + ' ' + t.skor).join(' - ');
    const tarih = mac.tarih ? new Date(mac.tarih).toLocaleDateString('tr-TR') : '';
    return isimler + ' bitti.' + (tarih ? ' Maç tarihi: ' + tarih + '.' : '') + (mac.lig ? ' Organizasyon: ' + mac.lig + '.' : '');
  }
  return '';
}

async function akilliCevap(text){
  let ekstra = '', linkler = [];
  const belgeSorusu = !!ekDoc && /pazartesi|salı|çarşamba|perşembe|cuma|cumartesi|pazar|ders programı|programda|belgede|dosyada|pdf|kaçıncı ders|hangi ders/i.test(text);
  if(belgeSorusu) return askClaude(text, 'ÖNCELİK: Kullanıcının yüklediği belgeyi kullan. İnternetten bilgi arama; belgedeki tabloyu esas al.');

  const kucuk = text.toLocaleLowerCase('tr-TR');
  if(ARAMA_RE.test(kucuk)){
    setTranscript('İnternette arıyorum...', 'ai');
    const gundem = GUNDEM_RE.test(kucuk);
    const sorgu = sorguTemizle(text.replace(/^(internette ara|internette|webde|web'de|google'da|google da|araştır|araştırma yap)[:\s]*/i, '')) || text;
    const d = await aramaYap(gundem ? ['Türkiye gündem son dakika haberler', 'bugün dünya gündemi haberler'] : [sorgu]);
    if(d.spor.length){
      const direkt = sporCevabiniHazirla(d.spor, text);
      if(direkt && /kaç kaç|kac kac|skor|skoru|sonuç|sonuc|kim kazandı|kim kazandi/i.test(text)) return direkt;
    }
    const kel = sorgu.split(' ').filter(k => k.length > 2);
    const haberler = gundem ? d.haberler : d.haberler.filter(h => {
      const m = (h.baslik + ' ' + (h.ozet || '')).toLocaleLowerCase('tr-TR');
      return kel.some(k => m.includes(k));
    });
    if(d.ok && (d.sonuclar.length || d.spor.length || haberler.length || d.doviz)){
      const tarih = new Date().toLocaleDateString('tr-TR', {day:'numeric', month:'long', year:'numeric', weekday:'long'});
      ekstra = 'BUGÜNÜN TARİHİ: ' + tarih + '. İNTERNETTE YAPILAN CANLI ARAMA SONUÇLARI aşağıda. Yalnızca bu kaynakların desteklediği bilgileri kullan, uydurma. Cevap sesli okunacak: bağlantı (URL) yazma, kaynakları sadece adıyla an. ' +
        (gundem ? 'Kullanıcı selam verdiyse önce tek cümleyle karşılık ver, sonra en önemli 4-5 gelişmeyi kısa ve akıcı cümlelerle özetle. ' : 'Soruya doğrudan ve net cevap ver. ') +
        'Kaynaklarda cevap yoksa bunu açıkça söyle.\n';
      if(d.doviz) ekstra += 'DÖVİZ: ' + d.doviz + '\n';
      if(d.spor.length) ekstra += 'SPOR (ESPN):\n' + d.spor.slice(0,8).map(m => '- '+(m.mac||'')+' | '+(m.takimlar||[]).map(t=>t.ad+': '+t.skor).join(' | ')+' | '+(m.durum||'')+' | '+(m.tarih||'')).join('\n') + '\n';
      if(haberler.length) ekstra += 'HABERLER:\n' + haberler.slice(0,10).map((h,i)=>(i+1)+') '+h.baslik+' — '+(h.ozet||'')+' ['+(h.kaynak||'')+']').join('\n') + '\n';
      ekstra += 'WEB SONUÇLARI:\n' + d.sonuclar.slice(0,12).map((x,i)=>(i+1)+') '+x.baslik+' — '+(x.ozet||'')+' ['+(x.kaynak||'')+']').join('\n');
      linkler = [...haberler, ...d.sonuclar].filter(x => x.link).slice(0, 5);
    } else {
      ekstra = 'İnternet araması denendi ancak kaynaklardan sonuç alınamadı. Bunu kullanıcıya açıkça söyle; güncel bilgi uydurma.';
    }
  }
  const cevap = await askClaude(text, ekstra);
  if(linkler.length) setTimeout(() => addLog('Kaynaklar:\n' + linkler.map(x => '• ' + (x.kaynak || x.baslik) + ' — ' + x.link).join('\n'), 'ai'), 400);
  return cevap;
}
