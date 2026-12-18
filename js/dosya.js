/* JARVIS — Dosya/resim/PDF okuma */
function ekGoster(){
  const a = document.getElementById('ekAlan');
  let h = '';
  if(ekDoc) h += '<span class="ek-chip">📄 ' + escapeHtml(ekDoc.ad) + ' <button data-k="doc">✕</button></span>';
  if(ekResim) h += '<span class="ek-chip"><img src="' + ekResim + '" alt=""> görsel <button data-k="img">✕</button></span>';
  a.innerHTML = h;
  a.querySelectorAll('button').forEach(b => b.onclick = () => {
    if(b.dataset.k === 'doc') ekDoc = null; else ekResim = null;
    ekGoster();
  });
}
function resimKucult(dosya){
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(dosya);
    img.onload = () => {
      const o = Math.min(1, 1024 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * o); c.height = Math.round(img.height * o);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => rej(new Error('Görsel açılamadı'));
    img.src = url;
  });
}

// ---------------- PDF TABLO / SÜTUN ANALİZİ ----------------
// PDF.js düz metni çoğu zaman sütunları soldan sağa değil, çizim sırasına göre verir.
// Bu yüzden ders programı gibi tablolarda x/y koordinatlarını kullanarak
// günü satır, dersi sütun olarak yeniden kuruyoruz.
async function pdfPrograminiYapilandir(pdf){
  const gunler = ['Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi','Pazar'];
  const gunRegex = new RegExp('^(' + gunler.join('|') + ')$', 'i');

  let tumMetin = '';
  const bolumler = {};
  let programBulundu = false;

  for(let pageNo = 1; pageNo <= Math.min(pdf.numPages, 80); pageNo++){
    const page = await pdf.getPage(pageNo);
    const content = await page.getTextContent();

    const items = content.items.map(x => ({
      text: (x.str || '').trim(),
      x: x.transform ? x.transform[4] : (x.x || 0),
      y: x.transform ? x.transform[5] : (x.y || 0),
      width: x.width || 0,
      height: x.height || 0
    })).filter(x => x.text);

    // Normal metin yedeği.
    const ham = items
      .slice()
      .sort((a,b) => b.y - a.y || a.x - b.x)
      .map(x => x.text)
      .join(' ');
    tumMetin += (pageNo > 1 ? '\n\n' : '') + ham;

    // Gün başlıklarını bul.
    const gunItemleri = items.filter(x => gunRegex.test(x.text));
    const gunKonumlari = gunItemleri.map(x => ({
      ad: gunler.find(g => g.toLowerCase() === x.text.toLowerCase()) || x.text,
      y: x.y,
      x: x.x
    }));

    // 1..7 ders numaralarını aynı sayfada bul.
    const dersNumaralari = items
      .filter(x => /^[1-7]$/.test(x.text) && x.y > 100 && x.y < 180)
      .map(x => ({
        no: parseInt(x.text,10),
        x: x.x + x.width / 2,
        y: x.y
      }));

    const dersler = {};
    for(const d of dersNumaralari){
      if(!dersler[d.no] || Math.abs(d.y - 140) < Math.abs(dersler[d.no].y - 140)){
        dersler[d.no] = d;
      }
    }

    const dersListesi = Object.values(dersler)
      .sort((a,b) => a.no - b.no);

    if(gunKonumlari.length >= 2 && dersListesi.length >= 3){
      programBulundu = true;

      // Saatleri başlıkta arıyoruz.
      const saatler = {};
      for(const d of dersListesi){
        const aday = items
          .filter(x => x.y > d.y && x.y < d.y + 35)
          .sort((a,b) =>
            Math.abs((a.x + a.width/2) - d.x) -
            Math.abs((b.x + b.width/2) - d.x)
          )
          .find(x => /^\d{1,2}:\d{2}$/.test(x.text));

        if(aday) saatler[d.no] = aday.text;
      }

      for(const gun of gunKonumlari){
        const hucreler = {};

        for(const ders of dersListesi){
          const kelimeler = items.filter(x => {
            const xc = x.x + x.width / 2;
            return (
              x.x > 55 &&
              Math.abs(x.y - gun.y) <= 12 &&
              Math.abs(xc - ders.x) <= 30
            );
          });

          // Aynı hücredeki kelimeleri önce satıra, sonra x konumuna göre sırala.
          kelimeler.sort((a,b) => b.y - a.y || a.x - b.x);

          const satirlar = [];
          for(const k of kelimeler){
            let satir = satirlar.find(r => Math.abs(r.y - k.y) <= 2.5);
            if(!satir){
              satir = {y:k.y, kelimeler:[]};
              satirlar.push(satir);
            }
            satir.kelimeler.push(k.text);
          }

          const hucre = satirlar
            .sort((a,b) => b.y - a.y)
            .map(r => r.kelimeler.join(' '))
            .filter(Boolean)
            .join(' / ');

          hucreler[ders.no] = hucre;
        }

        const gunAdi = gun.ad;
        const satir = [];
        satir.push('Gün: ' + gunAdi);

        for(const ders of dersListesi){
          const dersNo = ders.no;
          const saat = saatler[dersNo] ? ' (' + saatler[dersNo] + ')' : '';
          const hucre = hucreler[dersNo] || '—';
          satir.push(dersNo + '. ders' + saat + ': ' + hucre);
        }

        bolumler[gunAdi.toLowerCase()] = satir.join('\n');
      }
    }
  }

  // Eğer ders programı algılandıysa yapılandırılmış metni başa koy.
  if(programBulundu && Object.keys(bolumler).length){
    const programMetni = [
      'BELGE TÜRÜ: HAFTALIK DERS PROGRAMI',
      'ÖNEMLİ: Bu belgede GÜNLER SATIR, DERSLER SÜTUN şeklindedir. Bir gün sorulursa sadece o günün satırındaki dersleri kullan.',
      ...Object.values(bolumler)
    ].join('\n\n');

    return {
      metin: programMetni + '\n\nBELGENİN DİĞER METNİ:\n' + tumMetin,
      bolumler,
      yapisal: true
    };
  }

  return {
    metin: tumMetin.trim(),
    bolumler: {},
    yapisal: false
  };
}

async function dosyaIsle(f){
  if(!f) return;
  try{
    if(f.type.startsWith('image/')){
      ekResim = await resimKucult(f); ekGoster();
      respond('Görseli aldım. Ne öğrenmek istersin? Örneğin "bu ne" ya da "üstündeki yazıları oku" de.');
      return;
    }
    setTranscript('"' + f.name + '" okunuyor...', 'ai');
    const uz = f.name.split('.').pop().toLowerCase();
    let metin = '';
    if(uz === 'pdf'){
      if(!window.pdfjsLib) throw new Error('PDF okuyucu yüklenemedi');
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      const pdf = await pdfjsLib.getDocument({data: await f.arrayBuffer()}).promise;

      const pdfSonuc = await pdfPrograminiYapilandir(pdf);

      metin = pdfSonuc.metin;
    } else if(uz === 'docx'){
      if(!window.mammoth) throw new Error('Word okuyucu yüklenemedi');
      metin = (await mammoth.extractRawText({arrayBuffer: await f.arrayBuffer()})).value;
    } else if(['txt','md','csv','json','log','html','xml'].includes(uz)){
      metin = await f.text();
    } else {
      respond('Bu dosya türünü okuyamıyorum. PDF, Word (.docx), TXT, CSV, JSON ve görseller çalışır.');
      return;
    }
    metin = metin.replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
    if(metin.length < 20){
      respond('Dosyada okunabilir metin bulamadım. Taranmış bir PDF olabilir; onun fotoğrafını görsel olarak yükleyip dene.');
      return;
    }
    ekDoc = {
      ad: f.name,
      metin,
      yapisal: uz === 'pdf' && /haftalık ders programı|ders programı/i.test(metin)
    };
    ekGoster();
    respond('"' + f.name + '" okundu, yaklaşık ' + metin.length + ' karakter. Belgedeki tablo düzenini de koruyarak sorularını cevaplayabilirim. Örneğin "Perşembe günü ne var?" diyebilirsin.');
  }catch(e){ respond('Dosyayı okuyamadım: ' + e.message); }
}

// ---------------- 4) SES SEÇİMİ ----------------
