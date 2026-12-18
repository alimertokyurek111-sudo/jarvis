/* JARVIS — Akıllı Ev cihaz paneli (ESP32 / Firebase) */
let cihazlar = {}; // { cihazId: { isim: 'Salon Lambası', durum: 'kapali' } }

function cihazIdUret(isim){
  return isim.toLowerCase()
    .replace(/ç/g,'c').replace(/ğ/g,'g').replace(/ı/g,'i').replace(/ö/g,'o').replace(/ş/g,'s').replace(/ü/g,'u')
    .replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'');
}

function renderCihazlar(){
  const el = document.getElementById('cihazListesi');
  if(!el) return;
  const idler = Object.keys(cihazlar);
  if(idler.length === 0){
    el.innerHTML = '<div class="cihaz-bos">Henüz cihaz eklenmedi. Aşağıdan bir tane ekle (örn. "Salon Lambası").</div>';
    return;
  }
  el.innerHTML = idler.map(id => {
    const c = cihazlar[id];
    const acik = c.durum === 'acik';
    return `
      <div class="cihaz-kart">
        <div>
          <div class="cihaz-isim">${escapeHtml(c.isim)}</div>
          <span class="cihaz-durum">${acik ? 'AÇIK' : 'KAPALI'}</span>
        </div>
        <div class="cihaz-toggle ${acik ? 'on' : ''}" data-id="${id}"></div>
      </div>`;
  }).join('');
  el.querySelectorAll('.cihaz-toggle').forEach(t => {
    t.addEventListener('click', () => cihazDurumDegistir(t.dataset.id));
  });
}

async function cihazEkle(isim){
  const id = cihazIdUret(isim);
  if(!id) return;
  cihazlar[id] = { isim: isim, durum: 'kapali' };
  if(cihazlarRef) await cihazlarRef.set(cihazlar);
  renderCihazlar();
}

async function cihazDurumDegistir(id){
  if(!cihazlar[id]) return;
  cihazlar[id].durum = cihazlar[id].durum === 'acik' ? 'kapali' : 'acik';
  if(cihazlarRef) await cihazlarRef.set(cihazlar);
  renderCihazlar();
}

async function cihazKomutIsle(anahtarKelime, hedefDurum){
  const idler = Object.keys(cihazlar);
  const eslesen = idler.find(id =>
    cihazlar[id].isim.toLowerCase().includes(anahtarKelime.toLowerCase()) ||
    anahtarKelime.toLowerCase().includes(cihazlar[id].isim.toLowerCase())
  );
  if(!eslesen){
    respond(anahtarKelime + ' adında bir cihaz bulamadım. Sol taraftan "Akıllı Ev" bölümüne ekleyebilirsin.');
    return;
  }
  cihazlar[eslesen].durum = hedefDurum;
  if(cihazlarRef) await cihazlarRef.set(cihazlar);
  renderCihazlar();
  respond(cihazlar[eslesen].isim + (hedefDurum === 'acik' ? ' açıldı.' : ' kapatıldı.'));
}

document.getElementById('cihazEkleBtn').addEventListener('click', () => {
  const input = document.getElementById('cihazEkleInput');
  const isim = input.value.trim();
  if(isim){ cihazEkle(isim); input.value=''; }
});
document.getElementById('cihazEkleInput').addEventListener('keydown', (e) => {
  if(e.key === 'Enter') document.getElementById('cihazEkleBtn').click();
});

// ---------------- GÖRSEL OLUŞTURMA ----------------
