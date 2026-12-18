/* JARVIS — "JARVIS" deyince uyanma */
// ---------------- 7) "JARVIS" DİYİNCE UYANMA ----------------
const UYAN_RE = /jarvis|jarvıs|carvis|çarvis|harvis|jarviz/i;
function sesGirdisi(text){
  if(/^(sus|dur|yeter|tamam|sessiz ol|bekle)[\s.!]*$/i.test(text.trim())){ susturKonusma(); return; }
  if(sesKonusuyorMu() && yankiMi(text)) return; // kendi sesini duymasın
  if(!wakeMode) return handleInput(text);
  if(Date.now() < wakePencere){ wakePencere = Date.now() + 8000; return handleInput(text); }
  if(!UYAN_RE.test(text)) return;
  const kalan = text.replace(UYAN_RE, '').replace(/^[\s,.:;!?-]+/, '').trim();
  if(kalan.length > 2) handleInput(kalan);
  else { wakePencere = Date.now() + 8000; setTranscript('Dinliyorum...', 'ai'); }
}
async function wakeDegistir(ac){
  wakeMode = (typeof ac === 'boolean') ? ac : !wakeMode;
  const b = document.getElementById('wakeBtn');
  b.textContent = wakeMode ? '🎙 UYANDIRMA: AÇIK' : '🎙 UYANDIRMA: KAPALI';
  b.classList.toggle('on', wakeMode);
  if(wakeMode && !listening) await toggleListening();
  if(wakeMode){
    stateLabel.textContent = 'UYKUDA — İSMİMLE SESLEN';
    setTranscript('Uyandırma açık. Sekme açıkken adımı söylemen yeterli, orba tıklamana gerek yok.', 'ai');
  } else if(listening){ stateLabel.textContent = 'DİNLİYORUM...'; }
}

