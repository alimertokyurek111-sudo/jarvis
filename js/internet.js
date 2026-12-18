/* JARVIS — İnternet araması, spor ve haber cevapları */
const ARAMA_RE = /bug[üu]n|d[üu]n\b|bu hafta|bu ay|son dakika|haber|güncel|şu an|şimdi|dolar|euro|sterlin|alt[ıi]n|borsa|bitcoin|maç|skor|kim kazand[ıi]|fiyat|son durum|ne oldu|açıklad[ıi]|seçim|internette ara|internette|webde|web'de|google'da|google da|araştır|araştırma yap|kimdir|nedir|hakkında bilgi|bilgi ver|nasıl çalışır|kaç yılında|ne zaman bulundu|gündem|neler oluyor|ne var ne yok|gelişme|trend|çıktı mı|ne kadar|kaç tl|kaç lira|vizyon|transfer|puan durumu|deprem|başkan|cumhurbaşkan/;
const GUNDEM_RE = /gündem|neler oluyor|ne var ne yok|son gelişme|dünyada ne oluyor/;
const FIL = new Set(['jarvis','naber','söyle','söylesene','anlat','anlatsana','bana','bak','şöyle','diyorum','diyom','lütfen','hadi','kanka','abi','ya','yani']);
const sorguTemizle = t => t.toLocaleLowerCase('tr-TR').replace(/[?!.,;:'"]/g, ' ').split(/\s+/).filter(w => w && !FIL.has(w)).join(' ');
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
async function internetAra(q){
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);

  try {
    const url = WORKER_URL + '/search?q=' + encodeURIComponent(q);

    console.log('[JARVIS] İnternet araması:', url);

    const r = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: {'Accept': 'application/json'}
    });

    const raw = await r.text();

    console.log('[JARVIS] Worker HTTP:', r.status);
    console.log('[JARVIS] Worker cevabı:', raw);

    if (!r.ok) throw new Error('HTTP hatası: ' + r.status);

    return JSON.parse(raw);

  } catch(e) {
    console.error('[JARVIS] İnternet araması başarısız:', e);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function sporCevabiniHazirla(sporlar, soru){
  if(!Array.isArray(sporlar) || !sporlar.length) return '';

  // En yüksek puanlı maç, iki takımın da sorguyla eşleştiği maçtır.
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
  let ekstra = '';
  const belgeSorusu = !!ekDoc && /pazartesi|salı|çarşamba|perşembe|cuma|cumartesi|pazar|ders programı|programda|belgede|dosyada|pdf|kaçıncı ders|hangi ders/i.test(text);
  if(belgeSorusu) return askClaude(text, 'ÖNCELİK: Kullanıcının yüklediği belgeyi kullan. İnternetten bilgi arama; belgedeki tabloyu esas al.');

  if(ARAMA_RE.test(text.toLocaleLowerCase('tr-TR'))){
    setTranscript('İnternette arıyorum...', 'ai');
    const sorgu = text.replace(/^(internette ara|internette|webde|web'de|google'da|google da|araştır|araştırma yap)[:\s]*/i, '').trim() || text;
    const d = await internetAra(sorgu);
    const sonuc = (d && d.sonuclar) || [];
    const sporSonuclari = (d && d.spor) || [];
    const haberSonuclari = (d && d.haberler) || [];
    const aramaKelimeleri = sorgu.toLocaleLowerCase('tr-TR').split(/\s+/).filter(k => k.length > 2);
    const ilgiliHaberler = haberSonuclari.filter(h => {
      const metin = (h.baslik + ' ' + (h.ozet || '')).toLocaleLowerCase('tr-TR');
      return aramaKelimeleri.some(k => metin.includes(k));
    });
    if(sporSonuclari.length){
      const direkt = sporCevabiniHazirla(sporSonuclari, text);
      if(direkt && /kaç kaç|kac kac|skor|skoru|sonuç|sonuc|kim kazandı|kim kazandi/i.test(text)) return direkt;
    }
    if(d && d.ok && (sonuc.length || sporSonuclari.length || haberSonuclari.length || d.doviz)){
      ekstra = 'İNTERNETTE YAPILAN CANLI ARAMA SONUÇLARI. Yalnızca aşağıdaki kaynakların desteklediği bilgileri kullan. Güncel bilgi yoksa uydurma. Cevabın sonunda ilgili kaynakların başlıklarını ve tam bağlantılarını açıkça yaz.\n';
      if(d.doviz) ekstra += 'DÖVİZ: ' + d.doviz + '\n';
      if(sporSonuclari.length) ekstra += 'SPOR (ESPN):\n' + sporSonuclari.slice(0,8).map(m => '- '+(m.mac||'')+' | '+(m.takimlar||[]).map(t=>t.ad+': '+t.skor).join(' | ')+' | '+(m.durum||'')+' | '+(m.tarih||'')).join('\n')+'\n';
      if(ilgiliHaberler.length) ekstra += 'HABERLER:\n' + ilgiliHaberler.slice(0,8).map((h,i)=>(i+1)+') '+h.baslik+' — '+(h.ozet||'')+' ['+(h.kaynak||'')+'] '+(h.link||'')).join('\n')+'\n';
      ekstra += 'WEB SONUÇLARI:\n' + sonuc.slice(0,12).map((x,i)=>(i+1)+') '+x.baslik+' — '+(x.ozet||'')+' ['+(x.kaynak||'')+'] '+(x.link||'')).join('\n');
    } else {
      ekstra = 'İnternet araması denendi ancak kaynaklardan sonuç alınamadı. Bunu kullanıcıya açıkça söyle; güncel bilgi uydurma.';
    }
  }
  return askClaude(text, ekstra);
}

// ---------------- 2 + 3) DOSYA VE GÖRSEL ----------------
