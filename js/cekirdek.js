/* JARVIS — Temel durum, DOM referansları, saat */
let listening = false;
let recognition = null;
let notes = [];
let history = []; // {role, content} for Claude context
let ttsEnabled = true;
let ttsRate = 1.02;
let lastAiText = '';
const NOTES_KEY = 'jarvis-notes-v1';

const orbCore = document.getElementById('orbCore');
const stateLabel = document.getElementById('stateLabel');
const transcriptBox = document.getElementById('transcriptBox');
const logEl = document.getElementById('log');
const dotMic = document.getElementById('dotMic');
const micStatus = document.getElementById('micStatus');
const textInput = document.getElementById('textInput');
const sendBtn = document.getElementById('sendBtn');
const ringCanvas = document.getElementById('ring');
const ringCtx = ringCanvas.getContext('2d');
const timerLine = document.getElementById('timerLine');

// ---------------- CLOCK ----------------
function tickClock(){
  const d = new Date();
  document.getElementById('clock').textContent = d.toLocaleTimeString('tr-TR');
}
setInterval(tickClock, 1000); tickClock();
