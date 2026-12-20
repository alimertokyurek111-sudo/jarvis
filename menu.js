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
