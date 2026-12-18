/* JARVIS — Orb, mikrofon tanıma, giriş ve cevap akışı */
function addLog(text, who){
  const div = document.createElement('div');
  div.className = 'log-entry ' + (who === 'user' ? 'user' : 'ai');
  div.innerHTML = '<span class="tag">' + (who === 'user' ? 'SEN' : 'JARVIS') + '</span>' + escapeHtml(text);
  logEl.prepend(div);
}
function setTranscript(text, who){
  transcriptBox.innerHTML = '<span class="who">' + (who === 'user' ? 'SEN' : 'JARVIS') + '</span>' + escapeHtml(text);
}
function escapeHtml(s){
  return s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

// ---------------- SPEECH SYNTHESIS ----------------

// ---------------- MIC VISUAL (pseudo ring — no separate getUserMedia) ----------------
// NOT: Burada bilerek ayrı bir getUserMedia çağrısı YOK. SpeechRecognition zaten
// kendi mikrofon erişimini yönetiyor; ikinci bir ses akışı açmaya çalışmak
// Chrome'da izin isteğinin tekrar tekrar çıkmasına / çakışmaya sebep oluyordu.
let pseudoLevel = 0;
function drawRing(){
  requestAnimationFrame(drawRing);
  ringCtx.clearRect(0,0,230,230);
  let level = 0;
  if(listening){
    pseudoLevel += (Math.random()*0.5 - 0.2);
    pseudoLevel = Math.max(0.15, Math.min(1, pseudoLevel));
    level = pseudoLevel;
  }
  const bars = 40;
  const baseR = 78;
  for(let i=0;i<bars;i++){
    const angle = (i / bars) * Math.PI * 2;
    const amp = listening ? (6 + level * 46 * (0.5 + Math.random()*0.5)) : 4;
    const r1 = baseR;
    const r2 = baseR + amp;
    const x1 = 115 + Math.cos(angle)*r1;
    const y1 = 115 + Math.sin(angle)*r1;
    const x2 = 115 + Math.cos(angle)*r2;
    const y2 = 115 + Math.sin(angle)*r2;
    ringCtx.strokeStyle = listening ? 'rgba(255,180,84,0.8)' : 'rgba(79,216,255,0.45)';
    ringCtx.lineWidth = 2;
    ringCtx.beginPath();
    ringCtx.moveTo(x1,y1);
    ringCtx.lineTo(x2,y2);
    ringCtx.stroke();
  }
  // static outer ring
  ringCtx.strokeStyle = 'rgba(79,216,255,0.25)';
  ringCtx.lineWidth = 1;
  ringCtx.beginPath();
  ringCtx.arc(115,115,102,0,Math.PI*2);
  ringCtx.stroke();
}

// ---------------- SPEECH RECOGNITION ----------------
function initRecognition(){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!SR){
    micStatus.textContent = 'TARAYICI DESTEKLEMİYOR';
    return null;
  }
  const r = new SR();
  r.lang = 'tr-TR';
  r.continuous = true;
  r.interimResults = true;
  r.onresult = (e) => {
    for(let i = e.resultIndex; i < e.results.length; i++){
      const res = e.results[i], text = res[0].transcript.trim();
      if(!text) continue;
      if(sesKonusuyorMu() && !yankiMi(text)) susturKonusma(); // sen konuşunca sus
      if(res.isFinal) sesGirdisi(text);
    }
  };
  r.onerror = (e) => { console.warn('recognition error', e.error); };
  r.onend = () => { if(listening){ try{ r.start(); }catch(e){} } };
  return r;
}

async function toggleListening(){
  if(!recognition){ recognition = initRecognition(); }
  if(!recognition){
    respond('Bu tarayıcı ses tanımayı desteklemiyor. Chrome veya Edge kullanmayı dene, ya da alttaki yazı kutusunu kullan.');
    return;
  }
  if(!listening){
    listening = true; // onend handler'ının otomatik yeniden başlatması için önce bunu set ediyoruz
    try{
      recognition.start();
      orbCore.classList.add('active');
      stateLabel.textContent = 'DİNLİYORUM...';
      stateLabel.classList.add('active');
      dotMic.classList.add('listening');
      micStatus.textContent = 'DİNLENİYOR';
    }catch(e){
      listening = false;
      micStatus.textContent = 'MİKROFON BAŞLATILAMADI';
      respond('Mikrofonu başlatamadım. Sayfayı yenileyip tekrar dener misin?');
    }
  } else {
    listening = false;
    try{ recognition.stop(); }catch(e){}
    orbCore.classList.remove('active');
    stateLabel.textContent = 'BEKLEMEDE — ORBA TIKLA';
    stateLabel.classList.remove('active');
    dotMic.classList.remove('listening');
    micStatus.textContent = 'MİKROFON HAZIR';
  }
}
orbCore.addEventListener('click', toggleListening);
document.getElementById('logoutBtn').addEventListener('click', () => {
  if(confirm('Çıkış yapmak istediğine emin misin?')){
    cikisYap();
  }
});

// ---------------- INPUT HANDLING ----------------
sendBtn.addEventListener('click', () => {
  const val = textInput.value.trim();
  if(val){ handleInput(val); textInput.value=''; }
});
textInput.addEventListener('keydown', (e) => {
  if(e.key === 'Enter'){ sendBtn.click(); }
});
document.querySelectorAll('.chip').forEach(btn=>{
  btn.addEventListener('click', ()=> handleInput(btn.dataset.cmd));
});

async function handleInput(text){
  setTranscript(text, 'user');
  addLog(text, 'user');
  const handled = await runCommand(text);
  if(!handled){
    const reply = await akilliCevap(text);
    respond(reply);
  }
}
function respond(text){
  lastAiText = text;
  setTranscript(text, 'ai');
  addLog(text, 'ai');
  speak(text);
}

// ---------------- WHATSAPP MESAJ TASLAGI ----------------
