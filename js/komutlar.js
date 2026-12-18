/* JARVIS — Sesli/yazılı komutlar (runCommand) */
function whatsappTaslakKomutu(raw){
  const t = raw.trim();
  // Güvenilir biçim: "WhatsApp'tan [kişi] mesaj: [metin]"
  let m = t.match(/^whatsapp(?:\s*['’]?tan)?\s+(.+?)\s+mesaj\s*[:：]\s*(.+)$/i);
  if(!m) m = t.match(/^(.+?)\s+whatsapp(?:\s*['’]?tan)?\s+mesaj\s*[:：]\s*(.+)$/i);
  if(!m) return null;
  const kisi = m[1].trim();
  const mesaj = m[2].trim();
  if(!kisi || !mesaj) return null;
  return {kisi, mesaj};
}
function whatsappTaslakAc(kisi, mesaj){
  // WhatsApp Web yalnızca metni taslak olarak açar; gönderim kullanıcı tarafından yapılır.
  const url = 'https://web.whatsapp.com/send?text=' + encodeURIComponent(mesaj);
  window.open(url, '_blank', 'noopener');
  respond('WhatsApp mesaj taslağını açıyorum. Alıcı: ' + kisi + '. Mesaj: ' + mesaj + '. WhatsApp’ta doğru kişiyi seçip gönder tuşuna sen basmalısın.');
}


// ---------------- COMMAND ENGINE ----------------
async function runCommand(raw){
  const wa = whatsappTaslakKomutu(raw);
  if(wa){ whatsappTaslakAc(wa.kisi, wa.mesaj); return true; }
  const t = raw.toLowerCase().replace(/İ/g,'i');
  if(await ozelKomut(raw, t)) return true;

  if(/saat kaç|saat ne/.test(t)){
    respond('Saat şu anda ' + new Date().toLocaleTimeString('tr-TR') + '.');
    return true;
  }
  if(/tarih ne|ayın kaçı|bugün.*tarih/.test(t)){
    respond('Bugün ' + new Date().toLocaleDateString('tr-TR', {weekday:'long', year:'numeric', month:'long', day:'numeric'}) + '.');
    return true;
  }
  if(/^not al[:\s]/.test(t) || /not al[ıi] /.test(t)){
    const content = raw.replace(/^.*?not al[:\s]*/i, '').trim();
    if(content){
      notes.push({text: content, ts: Date.now()});
      await saveNotes();
      respond('Not edildi: ' + content);
    } else {
      respond('Neyi not almamı istersin?');
    }
    return true;
  }
  if(/notlar[ıi]m[ıi] göster|notlar[ıi]m nedir|notlar[ıi]m ne/.test(t)){
    if(notes.length === 0) respond('Kayıtlı notun yok.');
    else respond('Notların: ' + notes.map((n,i)=> (i+1)+') '+n.text).join(' — '));
    return true;
  }
  if(/notlar[ıi] temizle|notlar[ıi]m[ıi] sil/.test(t)){
    notes = [];
    await saveNotes();
    respond('Tüm notlar silindi.');
    return true;
  }
  if(/logu temizle|kayd[ıi] temizle/.test(t)){
    logEl.innerHTML = '';
    respond('Etkileşim kaydı temizlendi.');
    return true;
  }

  if(/hava durumu|hava nas[ıi]l/.test(t)){
    await havaDurumuSoyle();
    return true;
  }

  const siteAnahtar = Object.keys(SITELER).find(k => t.includes(k));
  if(siteAnahtar && /aç/.test(t)){
    window.open(SITELER[siteAnahtar], '_blank');
    respond(siteAnahtar.charAt(0).toUpperCase() + siteAnahtar.slice(1) + ' açılıyor.');
    return true;
  }

  if(/wikipedia|vikipedi/.test(t)){
    const q = raw.replace(/wikipedia|vikipedi/gi,'').replace(/['’]?(da|de)\b/gi,'').replace(/ara|aç/gi,'').trim();
    window.open('https://tr.wikipedia.org/wiki/Special:Search?search=' + encodeURIComponent(q), '_blank');
    respond('"' + q + '" için Wikipedia\'yı açtım.');
    return true;
  }

  if(/zar at/.test(t)){
    const sonuc = 1 + Math.floor(Math.random()*6);
    respond('Zar ' + sonuc + ' geldi.');
    return true;
  }
  if(/yazı tura/.test(t)){
    respond(Math.random() < 0.5 ? 'Yazı geldi.' : 'Tura geldi.');
    return true;
  }
  if(/şaka (yap|anlat)|bir şaka/.test(t)){
    respond(SAKALAR[Math.floor(Math.random()*SAKALAR.length)]);
    return true;
  }

  if(/sesi kapat|beni sustur/.test(t)){
    ttsEnabled = false;
    setTranscript('Sesi kapattım. Yazıyla devam edebilirsin.', 'ai');
    addLog('Sesi kapattım.', 'ai');
    return true;
  }
  if(/sesi aç|art[ıi]k konuş/.test(t)){
    ttsEnabled = true;
    respond('Ses açıldı.');
    return true;
  }
  if(/tekrar et|tekrarla|ne dedin/.test(t)){
    if(lastAiText){ setTranscript(lastAiText,'ai'); speak(lastAiText); }
    else respond('Henüz bir şey söylemedim.');
    return true;
  }

  if(/hesab[ıi]m ne|hangi hesaptay[ıi]m/.test(t)){
    respond(mevcutKullanici ? ('Şu an ' + mevcutKullanici.email + ' hesabıyla giriş yapmış durumdasın.') : 'Bir hesaba giriş yapılmamış.');
    return true;
  }
  if(/çıkış yap|hesab[ıi] değiştir|hesaptan çık/.test(t)){
    cikisYap();
    return true;
  }
  if(/kullan[ıi]c[ıi]lar[ıi] göster|kay[ıi]tl[ıi] kullan[ıi]c[ıi]lar/.test(t)){
    await kullanicilariGoster();
    return true;
  }

  if(t.startsWith('rehbere ekle:') || t.startsWith('rehbere ekle ')){
    const icerik = raw.replace(/^rehbere ekle[:\s]*/i, '').trim();
    const eslesme = icerik.match(/^(.+?)[\s,:-]+([\d\s()+-]{7,20})$/);
    if(eslesme){
      const isim = eslesme[1].trim();
      const numara = eslesme[2].replace(/\s+/g,'').trim();
      rehber = rehber.filter(k => k.isim.toLowerCase() !== isim.toLowerCase());
      rehber.push({ isim, numara });
      await saveRehber();
      respond(isim + ' rehbere eklendi.');
    } else {
      respond('İsim ve numarayı ayırt edemedim. "rehbere ekle: Ahmet 05321234567" şeklinde söyler misin?');
    }
    return true;
  }
  if(/rehberi göster|rehberimde kimler var/.test(t)){
    if(rehber.length === 0) respond('Rehberinde kimse yok.');
    else respond('Rehberinde şunlar var: ' + rehber.map(k => k.isim).join(', '));
    return true;
  }
  if(t.startsWith('rehberden sil:') || t.startsWith('rehberden sil ')){
    const isim = raw.replace(/^rehberden sil[:\s]*/i, '').trim();
    const oncekiUzunluk = rehber.length;
    rehber = rehber.filter(k => k.isim.toLowerCase() !== isim.toLowerCase());
    await saveRehber();
    respond(rehber.length < oncekiUzunluk ? (isim + ' rehberden silindi.') : (isim + ' rehberde bulunamadı.'));
    return true;
  }
  const aramaHaric = /google|youtube|wikipedia|vikipedi/;
  const aramaEslesme = !aramaHaric.test(t) && t.match(/^(.+?)\s+ara(sana)?$/);
  if(aramaEslesme){
    aramaBaslat(aramaEslesme[1].trim());
    return true;
  }

  if(/cihaza bağlan|bluetooth.*bağlan|cihaz bağla/.test(t)){
    await bluetoothBaglan();
    return true;
  }
  if(/pil seviyesi|pilini kontrol|batarya durumu/.test(t)){
    await pilSeviyesiOku();
    return true;
  }
  if(/bağlant[ıi]y[ıi] kes|cihaz[ıi]?dan ayr[ıi]l/.test(t)){
    bluetoothBaglantiKes();
    return true;
  }
  const timerMatch = t.match(/(\d+)\s*(saniye|dakika|dk)\s*(say[aı]ç|zamanlay[ıi]c[ıi])/);
  if(timerMatch){
    let n = parseInt(timerMatch[1]);
    const unit = timerMatch[2];
    const ms = unit.startsWith('s') ? n*1000 : n*60*1000;
    respond(n + ' ' + (unit.startsWith('s') ? 'saniyelik' : 'dakikalık') + ' sayaç kuruldu.');
    startTimer(ms, n, unit);
    return true;
  }

  const birimler = 'kilometre|km|mil|kilogram|kilo|kg|pound|libre|santigrat|derece|fahrenayt|metre|feet|fit|litre|galon';
  const birimEslesme = t.match(new RegExp(`^(\\d+(?:[.,]\\d+)?)\\s*(${birimler})\\s*kaç\\s*(${birimler})$`, 'i'));
  if(birimEslesme){
    const deger = parseFloat(birimEslesme[1].replace(',','.'));
    const sonuc = birimeCevir(deger, birimEslesme[2], birimEslesme[3]);
    if(sonuc !== null) respond(deger + ' ' + birimEslesme[2] + ' yaklaşık ' + Math.round(sonuc*100)/100 + ' ' + birimEslesme[3] + '.');
    else respond('Bu birimleri birbirine çeviremiyorum.');
    return true;
  }

  const kelimeEslesme = t.match(/^(.+?)\s+(?:kelimesinin anlamı(?:\s+ne(?:dir)?)?|ne demek|anlamı nedir)$/);
  if(kelimeEslesme){
    const kelime = kelimeEslesme[1].trim();
    const cevap = await askClaude(kelime + ' kelimesinin kısa ve net Türkçe anlamını tek cümlede söyle.');
    respond(cevap);
    return true;
  }

  if(/^qr kod oluştur[:\s]|^bunu qr yap[:\s]|^qr yap[:\s]/.test(t)){
    const icerik = raw.replace(/^(qr kod oluştur|bunu qr yap|qr yap)[:\s]*/i, '').trim();
    if(icerik) qrGoster(icerik);
    else respond('Neyin QR kodunu oluşturayım?');
    return true;
  }
  if(/son notu qr yap|son notun qr kodu/.test(t)){
    if(notes.length === 0) respond('QR yapılacak bir notun yok.');
    else qrGoster(notes[notes.length-1].text);
    return true;
  }
  if(/^görsel oluştur[:\s]|^resim çiz[:\s]|^bunu çiz[:\s]/.test(t)){
    const aciklama = raw.replace(/^(görsel oluştur|resim çiz|bunu çiz)[:\s]*/i, '').trim();
    if(aciklama) gorselOlustur(aciklama);
    else respond('Ne çizmemi istersin?');
    return true;
  }

  if(/^ış[ıi]ğ[ıi] aç$/.test(t) || /^lamba(y[ıi])? aç$/.test(t)){
    await cihazKomutIsle('lamba', 'acik');
    return true;
  }
  if(/^ış[ıi]ğ[ıi] kapat$/.test(t) || /^lamba(y[ıi])? kapat$/.test(t)){
    await cihazKomutIsle('lamba', 'kapali');
    return true;
  }
  const cihazAcMatch = t.match(/^(.+?)(?:'?[nyi][ıiuü]?)?\s+aç$/);
  if(cihazAcMatch && Object.keys(cihazlar).length > 0 && !/google|youtube|wikipedia|vikipedi|instagram|github|gmail|netflix|spotify|whatsapp|twitch|linkedin|reddit|twitter|sesi|dinlemeyi/.test(t)){
    await cihazKomutIsle(cihazAcMatch[1].trim(), 'acik');
    return true;
  }
  const cihazKapatMatch = t.match(/^(.+?)(?:'?[nyi][ıiuü]?)?\s+kapat$/);
  if(cihazKapatMatch && Object.keys(cihazlar).length > 0 && !/sesi|dinlemeyi|logu|kayd[ıi]/.test(t)){
    await cihazKomutIsle(cihazKapatMatch[1].trim(), 'kapali');
    return true;
  }

  if(/(?:^|\s)çal$/.test(t) && !/google|youtube|wikipedia|vikipedi/.test(t)){
    const tur = raw.replace(/çal$/i,'').trim();
    const janrHaritasi = { 'lofi':'lofi hip hop radio live', 'rock':'rock music mix', 'pop':'pop music mix',
      'klasik':'classical music mix', 'rap':'rap music mix', 'caz':'jazz music mix', 'jazz':'jazz music mix' };
    const sorgu = janrHaritasi[tur.toLowerCase()] || (tur + ' müzik');
    window.open('https://www.youtube.com/results?search_query=' + encodeURIComponent(sorgu), '_blank');
    respond(tur + ' çalıyorum.');
    return true;
  }

  const hatirlatSaat = t.match(/^hat[ıi]rlat[:\s]+(\d{1,2})[:.](\d{2})\s+(.*)$/i);
  const hatirlatYarin = t.match(/^yar[ıi]n\s+hat[ıi]rlat[:\s]+(\d{1,2})[:.](\d{2})\s+(.*)$/i);
  const hatirlatGoreceli = t.match(/^(\d+)\s*(dakika|saat)\s*sonra\s*hat[ıi]rlat[:\s]+(.*)$/i);
  if(hatirlatSaat || hatirlatYarin){
    const m = hatirlatSaat || hatirlatYarin;
    const saat = parseInt(m[1]), dakika = parseInt(m[2]), mesaj = m[3].trim();
    const simdi = new Date();
    const hedef = new Date();
    hedef.setHours(saat, dakika, 0, 0);
    if(hatirlatYarin || hedef <= simdi) hedef.setDate(hedef.getDate() + 1);
    const gecikme = hedef - simdi;
    const gunIfadesi = hatirlatYarin ? 'yarın' : (hedef.getDate() !== simdi.getDate() ? 'yarın' : 'bugün');
    hatirlaticiKur(gecikme, mesaj, gunIfadesi + ' saat ' + m[1] + ':' + m[2] + ' için hatırlatıcı kuruldu.');
    return true;
  }
  if(hatirlatGoreceli){
    const n = parseInt(hatirlatGoreceli[1]);
    const birim = hatirlatGoreceli[2];
    const mesaj = hatirlatGoreceli[3].trim();
    const ms = birim === 'saat' ? n*3600000 : n*60000;
    hatirlaticiKur(ms, mesaj, n + ' ' + birim + ' sonra hatırlatacağım.');
    return true;
  }

  if(/daha hızlı konuş/.test(t)){
    ttsRate = Math.min(2, ttsRate + 0.25);
    respond('Tamam, biraz hızlandım.');
    return true;
  }
  if(/daha yavaş konuş/.test(t)){
    ttsRate = Math.max(0.5, ttsRate - 0.25);
    respond('Tamam, yavaşladım.');
    return true;
  }
  if(/normal h[ıi]zda konuş|normal konuş/.test(t)){
    ttsRate = 1.02;
    respond('Normal hıza döndüm.');
    return true;
  }

  const mathMatch = t.match(/([0-9\.\s\+\-\*\/\(\)%çarp[ıi]böl bölü topla ç[ıi]kar]+)\s*(kaç eder|nedir|hesapla)/) || t.match(/^hesapla[:\s]+(.+)/);
  if(mathMatch){
    const expr = normalizeMath(raw);
    if(expr !== null){
      respond('Sonuç: ' + expr);
      return true;
    }
  }
  const searchMatch = t.match(/(?:google['’]?da\s+)?(.+?)\s+(?:ara|arat)$/) ;
  if(/google['’]?da|google\'da/.test(t) || (searchMatch && /^ara /.test(t)===false && /youtube/.test(t)===false && /google/.test(t))){
    const q = raw.replace(/google['’]?da/i,'').replace(/ara[t]?$/i,'').trim();
    window.open('https://www.google.com/search?q=' + encodeURIComponent(q), '_blank');
    respond('"' + q + '" için Google arattım.');
    return true;
  }
  if(/youtube/.test(t)){
    const q = raw.replace(/youtube['’]?(da|de|'da|'de)?/i,'').replace(/ara|aç/gi,'').trim();
    window.open('https://www.youtube.com/results?search_query=' + encodeURIComponent(q), '_blank');
    respond('"' + q + '" için YouTube açtım.');
    return true;
  }
  if(/dinlemeyi (durdur|kapat)|susturur musun|dur jarvis/.test(t)){
    if(listening) toggleListening();
    respond('Dinlemeyi durdurdum.');
    return true;
  }
  return false;
}

const SITELER = {
  'instagram': 'https://www.instagram.com',
  'twitter': 'https://twitter.com',
  'github': 'https://github.com',
  'gmail': 'https://mail.google.com',
  'netflix': 'https://www.netflix.com',
  'spotify': 'https://open.spotify.com',
  'whatsapp': 'https://web.whatsapp.com',
  'twitch': 'https://www.twitch.tv',
  'linkedin': 'https://www.linkedin.com',
  'reddit': 'https://www.reddit.com'
};

const SAKALAR = [
  'Bilgisayar mühendisi neden dışarı çıkmaz? Çünkü bug\'lardan korkar.',
  'Matematikçi neden hep üzgün? Çünkü problemleri çok.',
  'İki anten evlenmiş, düğün fena olmuş ama resepsiyon harikaymış.',
  'Elektrikçi neden sınavdan kaldı? Çünkü direnç gösterdi.',
  'Bir SQL sorgusu bara girer, iki masaya oturmak ister ama bulamaz.'
];

function havaKoduAcikla(kod){
  if(kod === 0) return 'açık ve gökyüzü net';
  if([1,2,3].includes(kod)) return 'parçalı bulutlu';
  if([45,48].includes(kod)) return 'sisli';
  if([51,53,55,56,57].includes(kod)) return 'çisenti var';
  if([61,63,65,66,67].includes(kod)) return 'yağmurlu';
  if([71,73,75,77].includes(kod)) return 'karlı';
  if([80,81,82].includes(kod)) return 'sağanak yağışlı';
  if([95,96,99].includes(kod)) return 'gök gürültülü fırtına var';
  return 'belirsiz bir hava durumu';
}

function konumAl(){
  return new Promise((resolve, reject) => {
    if(!navigator.geolocation){ reject('no-geo'); return; }
    navigator.geolocation.getCurrentPosition(
      pos => resolve(pos.coords),
      err => reject(err),
      { timeout: 8000 }
    );
  });
}

// ---------------- BİRİM ÇEVİRİCİ ----------------
function birimeCevir(deger, kaynak, hedef){
  // Her şeyi ortak bir taban birime çevirip oradan hedefe çeviriyoruz.
  const normalize = (b) => {
    if(['km','kilometre'].includes(b)) return 'km';
    if(b === 'mil') return 'mil';
    if(['kilogram','kilo','kg'].includes(b)) return 'kg';
    if(['pound','libre'].includes(b)) return 'pound';
    if(['santigrat','derece'].includes(b)) return 'c';
    if(b === 'fahrenayt') return 'f';
    if(b === 'metre') return 'm';
    if(['feet','fit'].includes(b)) return 'feet';
    if(b === 'litre') return 'litre';
    if(b === 'galon') return 'galon';
    return b;
  };
  const k = normalize(kaynak), h = normalize(hedef);
  if(k === 'c' && h === 'f') return deger * 9/5 + 32;
  if(k === 'f' && h === 'c') return (deger - 32) * 5/9;
  const tabanlar = { km:1, mil:1.60934, kg:1, pound:0.453592, m:1, feet:0.3048, litre:1, galon:3.78541 };
  const gruplar = [['km','mil'], ['kg','pound'], ['m','feet'], ['litre','galon']];
  const grup = gruplar.find(g => g.includes(k) && g.includes(h));
  if(!grup) return null;
  const metreCinsi = deger * tabanlar[k];
  return metreCinsi / tabanlar[h];
}

// ---------------- QR KOD ----------------
// ---------------- AKILLI EV ----------------
