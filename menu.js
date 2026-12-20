/* JARVIS — sol taraftaki ⋮ menüsü (Merkez, Göz, El, Atom Lab, Ses) */
(() => {
const tikla = id => () => { const b = document.getElementById(id); if(b) b.click(); };
const ogeler = [
  ['✦', 'Merkez', tikla('jvDock')],
  ['👁', 'Göz Kontrolü', tikla('gozDock')],
  ['✋', 'El Kontrolü', tikla('elDock')],
  ['🔊', 'Ses Modelleri', () => { const s = document.getElementById('sesAyar'); if(s) s.scrollIntoView({behavior: 'smooth', block: 'center'}); }],
  ['⚛', 'Atom Lab', 'atom.html']
];
document.body.insertAdjacentHTML('beforeend', '<button id="jvMenuBtn" title="Menü">⋮</button><div id="jvMenu" hidden></div>');
const M = document.getElementById('jvMenu'), B = document.getElementById('jvMenuBtn');
ogeler.forEach(([ic, ad, f]) => {
  const e = document.createElement(typeof f === 'string' ? 'a' : 'button');
  e.innerHTML = '<span>' + ic + '</span><span>' + ad + '</span>';
  if(typeof f === 'string') e.href = f; else e.onclick = () => { M.hidden = true; f(); };
  M.append(e);
});
B.onclick = e => { e.stopPropagation(); M.hidden = !M.hidden; };
document.addEventListener('click', e => { if(!M.contains(e.target) && e.target !== B) M.hidden = true; });
})();

/* Üst sekmeler (referanstaki CORE / SYSTEM gibi) */
(() => {
const h = document.querySelector('.app header .brand') || document.querySelector('header .brand'); if(!h) return;
const T = [['Çekirdek', 'anaSohbet'], ['Akıllı Ev', 'akilliEv'], ['Ses', 'sesAyar'], ['Panel', 'genelPanel'], ['Komutlar', 'hizliKomut']];
const n = document.createElement('nav'); n.className = 'jv-tabs';
T.forEach(([ad, id], i) => {
  const b = document.createElement('button'); b.textContent = ad; if(!i) b.className = 'on';
  b.onclick = () => { n.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on');
    const e = document.getElementById(id); if(e) e.scrollIntoView({behavior: 'smooth', block: 'center'}); };
  n.append(b);
});
const a = document.createElement('a'); a.href = 'atom.html'; a.textContent = 'Atom Lab'; n.append(a);
h.insertAdjacentElement('afterend', n);
})();

/* Etkileşim kaydını ayrı sütuna taşı (referanstaki COMMS LOG gibi) */
(() => {
try{
  const gp = document.getElementById('genelPanel'), lg = document.getElementById('log'), main = document.querySelector('.app > main');
  if(!gp || !lg || !main || document.getElementById('commsPanel')) return;
  const bas = [...gp.children].find(e => e !== lg && !e.contains(lg) && /etkileşim/i.test(e.textContent) && e.textContent.length < 40);
  const sec = document.createElement('section'); sec.className = 'panel'; sec.id = 'commsPanel';
  if(bas) sec.append(bas); sec.append(lg); main.append(sec);
}catch(e){ console.warn(e); }
})();
