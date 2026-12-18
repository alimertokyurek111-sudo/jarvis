/* JARVIS — Hava, QR, hatırlatıcı, bluetooth, sayaç */
function gorselOlustur(aciklama){
  speak('Görseli oluşturuyorum, birkaç saniye sürebilir.');
  setTranscript('Görsel oluşturuluyor: ' + aciklama + ' ...', 'ai');
  const url = 'https://image.pollinations.ai/prompt/' + encodeURIComponent(aciklama) + '?width=512&height=512&nologo=true';
  const img = new Image();
  img.onload = () => {
    transcriptBox.innerHTML = '<span class="who">JARVIS</span>İşte görselin:<br><img src="' + url + '" alt="Oluşturulan görsel" style="margin-top:8px; border-radius:8px; border:1px solid var(--line); max-width:100%;">';
    const div = document.createElement('div');
    div.className = 'log-entry ai';
    div.innerHTML = '<span class="tag">JARVIS</span>Görsel oluşturuldu: ' + escapeHtml(aciklama);
    logEl.prepend(div);
  };
  img.onerror = () => {
    respond('Görseli oluşturamadım, tekrar dener misin?');
  };
  img.src = url;
}

function qrGoster(metin){
  const url = 'https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=' + encodeURIComponent(metin);
  transcriptBox.innerHTML = '<span class="who">JARVIS</span>QR kod hazır:<br><img src="' + url + '" alt="QR kod" style="margin-top:8px; border-radius:8px; border:1px solid var(--line);">';
  const div = document.createElement('div');
  div.className = 'log-entry ai';
  div.innerHTML = '<span class="tag">JARVIS</span>QR kod oluşturuldu: ' + escapeHtml(metin);
  logEl.prepend(div);
}

// ---------------- HATIRLATICI (sekme açıkken çalışır) ----------------
function hatirlaticiKur(gecikmeMs, mesaj, aciklamaMetni){
  if('Notification' in window && Notification.permission === 'default'){
    Notification.requestPermission();
  }
  respond(aciklamaMetni);
  aktifHatirlatici++;
  setTimeout(() => {
    aktifHatirlatici--;
    respond('Hatırlatma: ' + mesaj);
    if('Notification' in window && Notification.permission === 'granted'){
      new Notification('JARVIS Hatırlatma', { body: mesaj });
    }
  }, gecikmeMs);
}

function aramaBaslat(isim){
  const kisi = rehber.find(k =>
    k.isim.toLowerCase().includes(isim.toLowerCase()) ||
    isim.toLowerCase().includes(k.isim.toLowerCase())
  );
  if(!kisi){
    respond(isim + ' rehberinde yok. Önce "rehbere ekle: ' + isim + ' numara" diyerek ekler misin?');
    return;
  }
  respond(kisi.isim + ' aranıyor, arama ekranını açıyorum.');
  window.location.href = 'tel:' + kisi.numara;
}

async function havaOzeti(){
  try{
    const coords = await konumAl();
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${coords.latitude}&longitude=${coords.longitude}&current_weather=true`;
    const res = await fetch(url);
    const data = await res.json();
    const cw = data.current_weather;
    if(!cw) return null;
    const aciklama = havaKoduAcikla(cw.weathercode);
    return `sıcaklık ${Math.round(cw.temperature)} derece, ${aciklama}`;
  }catch(e){
    return null;
  }
}

async function havaDurumuSoyle(){
  const ozet = await havaOzeti();
  if(!ozet){
    respond('Konumuna erişemediğim için hava durumunu alamadım. Konum iznini kontrol eder misin?');
    return;
  }
  respond('Şu anda ' + ozet + '.');
}

async function karsilamaYap(){
  const saat = new Date().getHours();
  let selam = 'Merhaba';
  if(saat < 6) selam = 'İyi geceler';
  else if(saat < 11) selam = 'Günaydın';
  else if(saat < 18) selam = 'İyi günler';
  else selam = 'İyi akşamlar';

  let cumle = selam + '.';
  if(notes.length > 0){
    cumle += ` ${notes.length} tane notun var, en sonuncusu: ${notes[notes.length-1].text}.`;
  }
  respond(cumle);
}

// ---------------- BLUETOOTH ----------------
let btDevice = null;
let btServer = null;

async function bluetoothBaglan(){
  if(!navigator.bluetooth){
    respond('Bu tarayıcı Bluetooth\'u desteklemiyor. Bilgisayarda Chrome/Edge, telefonda Android Chrome kullanman gerekiyor - iPhone\'da bu özellik çalışmıyor.');
    return;
  }
  try{
    respond('Yakındaki cihazları arıyorum, birini seç.');
    btDevice = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: ['battery_service']
    });
    respond(btDevice.name ? (btDevice.name + ' cihazına bağlanıyorum.') : 'Cihaza bağlanıyorum.');
    btServer = await btDevice.gatt.connect();
    respond('Bağlandı. Artık "pil seviyesi" diyerek sorabilirsin.');
  }catch(e){
    if(e.name === 'NotFoundError'){
      respond('Hiçbir cihaz seçmedin, bağlantı iptal oldu.');
    } else {
      respond('Bağlanamadım: ' + e.message);
    }
  }
}

async function pilSeviyesiOku(){
  if(!btServer || !btServer.connected){
    respond('Önce bir cihaza bağlanmam lazım. "Cihaza bağlan" de.');
    return;
  }
  try{
    const service = await btServer.getPrimaryService('battery_service');
    const char = await service.getCharacteristic('battery_level');
    const value = await char.readValue();
    const yuzde = value.getUint8(0);
    respond('Pil seviyesi yüzde ' + yuzde + '.');
  }catch(e){
    respond('Bu cihaz pil bilgisini bu şekilde paylaşmıyor, standart batarya servisi yok gibi görünüyor.');
  }
}

function bluetoothBaglantiKes(){
  if(btDevice && btDevice.gatt.connected){
    btDevice.gatt.disconnect();
    respond('Bağlantı kesildi.');
  } else {
    respond('Zaten bağlı bir cihaz yok.');
  }
  btServer = null;
}

function normalizeMath(raw){
  let s = raw.toLowerCase()
    .replace(/kaç eder|nedir|hesapla|eşittir|=/g,'')
    .replace(/çarp[ıi]/g,'*')
    .replace(/bölü|böl/g,'/')
    .replace(/topla|art[ıi]/g,'+')
    .replace(/ç[ıi]kar|eksi/g,'-')
    .replace(/x/g,'*')
    .trim();
  if(!/^[0-9+\-*/(). %]+$/.test(s) || s.length === 0) return null;
  try{
    // eslint-disable-next-line no-eval
    const result = Function('"use strict"; return (' + s + ')')();
    if(typeof result !== 'number' || isNaN(result)) return null;
    return result;
  }catch(e){ return null; }
}

let activeTimer = null;
function startTimer(ms, n, unit){
  if(activeTimer) clearTimeout(activeTimer);
  const endLabel = n + ' ' + (unit.startsWith('s') ? 'saniye' : 'dakika');
  let remaining = ms;
  const interval = setInterval(()=>{
    remaining -= 1000;
    if(remaining <= 0){ timerLine.textContent=''; }
    else { timerLine.textContent = 'Sayaç: ' + Math.ceil(remaining/1000) + 's kaldı (' + endLabel + ')'; }
  }, 1000);
  activeTimer = setTimeout(()=>{
    clearInterval(interval);
    timerLine.textContent = '';
    respond('Süre doldu: ' + endLabel + ' geçti.');
  }, ms);
}

// ---------------- CLAUDE FALLBACK ----------------


// =====================================================================
//  YENİ ÖZELLİKLER: hafıza, belge/görsel, ses seçimi, arama, uyandırma, panel
// =====================================================================
