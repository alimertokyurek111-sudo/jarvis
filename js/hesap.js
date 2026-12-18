/* JARVIS — Firebase, giriş/kayıt, notlar, rehber */

// ---------------- FIREBASE (CİHAZLAR ARASI SENKRON) ----------------
// AŞAĞIYA KENDİ FIREBASE PROJENİN BİLGİLERİNİ YAPIŞTIR.
// Nasıl alacağını README-hosting.md dosyasında adım adım anlattım.
const firebaseConfig = {
  apiKey: "AIzaSyCQpoqTIwXR1aVbexjWa70XzIFnOAUNjN0",
  authDomain: "jarvis-asistan-6fe51.firebaseapp.com",
  databaseURL: "https://jarvis-asistan-6fe51-default-rtdb.firebaseio.com",
  projectId: "jarvis-asistan-6fe51",
  storageBucket: "jarvis-asistan-6fe51.firebasestorage.app",
  messagingSenderId: "336683185570",
  appId: "1:336683185570:web:e4d417c6b6c7fd07a62efb"
};

// ---------------- KULLANICI GİRİŞİ (e-posta + şifre) ----------------
// Bunu kendi e-postanla değiştir - "admin" olarak sadece bu e-posta ile
// giriş yapan kişi "kullanıcıları göster" diyerek kayıtlı herkesi görebilir.
const ADMIN_EMAIL = 'alimertokyurek111@gmail.com';

let notesRef = null;
let rehberRef = null;
let rehber = [];
let firebaseHazir = false;
let mevcutKullanici = null;

try{
  if(firebaseConfig.apiKey && firebaseConfig.apiKey.length > 5){
    firebase.initializeApp(firebaseConfig);
    firebaseHazir = true;
  }
}catch(e){ console.warn('Firebase başlatılamadı', e); }

let cihazlarRef = null;
let hafizaRef = null;
function veriYollariniKur(uid){
  const YOL = 'jarvis-kullanicilar/' + uid + '/';
  notesRef = firebase.database().ref(YOL + 'notes');
  rehberRef = firebase.database().ref(YOL + 'rehber');
  cihazlarRef = firebase.database().ref(YOL + 'cihazlar');
  hafizaRef = firebase.database().ref(YOL + 'hafiza');
}

// ---------------- REHBER (isim + numara, senkron) ----------------
async function loadRehber(){
  if(!firebaseHazir){
    try{ rehber = JSON.parse(localStorage.getItem('jarvis-rehber-local') || '[]'); }catch(e){ rehber = []; }
    return;
  }
  return new Promise((resolve) => {
    rehberRef.once('value', snap => {
      rehber = snap.val() || [];
      resolve();
    }, () => { rehber = []; resolve(); });
  });
}
async function saveRehber(){
  if(!firebaseHazir){
    localStorage.setItem('jarvis-rehber-local', JSON.stringify(rehber));
    return;
  }
  try{ await rehberRef.set(rehber); }
  catch(e){ console.error('rehber kaydedilemedi', e); }
}

// ---------------- NOTES (senkron ya da yerel yedek) ----------------
async function loadNotes(){
  if(!firebaseHazir){
    try{ notes = JSON.parse(localStorage.getItem('jarvis-notes-local') || '[]'); }catch(e){ notes = []; }
    return;
  }
  return new Promise((resolve) => {
    notesRef.once('value', snap => {
      notes = snap.val() || [];
      resolve();
    }, () => { notes = []; resolve(); });
  });
}
async function saveNotes(){
  if(!firebaseHazir){
    localStorage.setItem('jarvis-notes-local', JSON.stringify(notes));
  } else {
    try{ await notesRef.set(notes); }
    catch(e){ console.error('not kaydedilemedi', e); }
  }
  renderNotesList();
}

// ---------------- NOT LİSTESİ + PAYLAŞ ----------------
function renderNotesList(){
  const el = document.getElementById('notesList');
  if(!el) return;
  if(!notes || notes.length === 0){
    el.innerHTML = '<div class="note-empty">Henüz not yok. "not al: ..." de.</div>';
    return;
  }
  el.innerHTML = notes.map((n, i) => `
    <div class="note-row">
      <span class="note-text">${escapeHtml(n.text)}</span>
      <button class="share-btn" data-i="${i}">Paylaş</button>
    </div>
  `).join('');
  el.querySelectorAll('.share-btn').forEach(btn => {
    btn.addEventListener('click', () => paylasNot(parseInt(btn.dataset.i)));
  });
}

async function paylasNot(i){
  const not = notes[i];
  if(!not) return;
  const metin = not.text;
  if(navigator.share){
    try{ await navigator.share({ text: metin, title: 'JARVIS Not' }); }
    catch(e){ /* kullanıcı paylaşımı iptal etti, sorun değil */ }
  } else if(navigator.clipboard){
    try{
      await navigator.clipboard.writeText(metin);
      respond('Notu panoya kopyaladım: ' + metin);
    }catch(e){
      respond('Kopyalayamadım, tarayıcı izin vermedi.');
    }
  } else {
    respond('Bu tarayıcı paylaşım/kopyalamayı desteklemiyor.');
  }
}

async function verileriBaslat(){
  await Promise.all([loadNotes(), loadRehber(), hafizaYukle()]);
  renderNotesList();
  karsilamaYap();
  havaPanel(); haberlerYukle();
  const dotSync = document.getElementById('dotSync');
  const syncStatus = document.getElementById('syncStatus');
  if(firebaseHazir){
    dotSync.classList.add('on');
    syncStatus.textContent = 'GİRİŞ YAPILDI: ' + (mevcutKullanici ? mevcutKullanici.email : '');
    notesRef.on('value', snap => {
      const val = snap.val();
      if(val) notes = val;
      renderNotesList();
    });
    rehberRef.on('value', snap => {
      const val = snap.val();
      if(val) rehber = val;
    });
    cihazlarRef.on('value', snap => {
      cihazlar = snap.val() || {};
      renderCihazlar();
    });
  } else {
    renderCihazlar();
    syncStatus.textContent = 'SENKRON KAPALI (SADECE BU CİHAZ)';
  }
}

// ---------------- GİRİŞ / KAYIT ----------------
const authOverlay = document.getElementById('authOverlay');
const appEl = document.querySelector('.app');
const authForm = document.getElementById('authForm');
const authEmail = document.getElementById('authEmail');
const authPass = document.getElementById('authPass');
const authError = document.getElementById('authError');
const authTitle = document.getElementById('authTitle');
const authSubmitBtn = document.getElementById('authSubmitBtn');
const authToggleBtn = document.getElementById('authToggleBtn');
let authModu = 'giris'; // 'giris' | 'kayit'

function authHataMesaji(kod){
  const map = {
    'auth/email-already-in-use': 'Bu e-posta zaten kayıtlı, giriş yapmayı dener misin?',
    'auth/invalid-email': 'E-posta adresi geçersiz görünüyor.',
    'auth/weak-password': 'Şifre en az 6 karakter olmalı.',
    'auth/user-not-found': 'Bu e-postayla kayıtlı bir hesap bulamadım.',
    'auth/wrong-password': 'Şifre yanlış.',
    'auth/invalid-credential': 'E-posta veya şifre yanlış.',
    'auth/too-many-requests': 'Çok fazla deneme yapıldı, biraz bekleyip tekrar dene.'
  };
  return map[kod] || 'Bir hata oldu: ' + kod;
}

authToggleBtn.addEventListener('click', () => {
  authModu = authModu === 'giris' ? 'kayit' : 'giris';
  authTitle.textContent = authModu === 'giris' ? 'Giriş Yap' : 'Kayıt Ol';
  authSubmitBtn.textContent = authModu === 'giris' ? 'GİRİŞ YAP' : 'KAYIT OL';
  authToggleBtn.textContent = authModu === 'giris' ? 'Hesabın yok mu? Kayıt ol' : 'Zaten hesabın var mı? Giriş yap';
  authError.textContent = '';
});

authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  authError.textContent = '';
  const email = authEmail.value.trim();
  const sifre = authPass.value;
  if(!firebaseHazir){
    authError.textContent = 'Firebase bağlantısı kurulamadı, sayfayı yenileyip tekrar dener misin?';
    return;
  }
  authSubmitBtn.disabled = true;
  try{
    if(authModu === 'kayit'){
      const cred = await firebase.auth().createUserWithEmailAndPassword(email, sifre);
      await firebase.database().ref('kullanici-index/' + cred.user.uid).set({
        email: email,
        kayitTarihi: new Date().toISOString()
      });
    } else {
      await firebase.auth().signInWithEmailAndPassword(email, sifre);
    }
  }catch(err){
    authError.textContent = authHataMesaji(err.code);
  }
  authSubmitBtn.disabled = false;
});

function authBaslat(){
if(firebaseHazir){
  firebase.auth().onAuthStateChanged((user) => {
    if(user){
      mevcutKullanici = user;
      veriYollariniKur(user.uid);
      authOverlay.style.display = 'none';
      appEl.style.display = 'grid';
      verileriBaslat();
    } else {
      mevcutKullanici = null;
      authOverlay.style.display = 'flex';
      appEl.style.display = 'none';
    }
  });
} else {
  authOverlay.style.display = 'none';
  appEl.style.display = 'grid';
}
}

function cikisYap(){
  if(firebaseHazir && firebase.auth().currentUser){
    firebase.auth().signOut();
  }
}

async function kullanicilariGoster(){
  if(!mevcutKullanici || mevcutKullanici.email !== ADMIN_EMAIL){
    respond('Bu bilgiyi görme yetkin yok.');
    return;
  }
  try{
    const snap = await firebase.database().ref('kullanici-index').once('value');
    const veri = snap.val() || {};
    const liste = Object.values(veri).map(k => k.email);
    if(liste.length === 0) respond('Henüz kayıtlı kullanıcı yok.');
    else respond('Kayıtlı kullanıcılar: ' + liste.join(', '));
  }catch(e){
    respond('Kullanıcı listesini alamadım: ' + e.message);
  }
}

// ---------------- LOG UI ----------------
