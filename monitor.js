const soundPreference = 'personal-desk-click-sound';
const bootDuration = 2350;

function makeClickBuffer(context) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.ceil(rate * .065), rate);
  const samples = buffer.getChannelData(0);
  let seed = 24973;
  let previousNoise = 0;

  for (let i = 0; i < samples.length; i++) {
    const time = i / rate;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    const snap = (noise - previousNoise * .6) * .17 * Math.exp(-310 * time);
    const spring = Math.sin(2 * Math.PI * 1530 * time) * .08 * Math.exp(-118 * time);
    const rebound = time >= .019 ? Math.sin(2 * Math.PI * 890 * (time - .019)) * .025 * Math.exp(-210 * (time - .019)) : 0;
    samples[i] = Math.min(time * 3100, 1) * (snap + spring + rebound);
    previousNoise = noise;
  }
  return buffer;
}

export function initializeMonitor() {
  const computer = document.querySelector('#computer');
  const screenUI = document.querySelector('#screen-ui');
  const bootScreen = document.querySelector('#boot-screen');
  const skip = document.querySelector('#boot-skip');
  const power = document.querySelector('#power-button');
  const sound = document.querySelector('#sound-button');
  const menu = document.querySelector('#search-dialog');
  const Audio = window.AudioContext || window.webkitAudioContext;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let soundEnabled = true;
  let audioContext;
  let clickBuffer;
  let bootTimer;

  try { soundEnabled = localStorage.getItem(soundPreference) !== 'false'; } catch { /* optional preference */ }

  function displaySoundState() {
    sound.setAttribute('aria-pressed', String(soundEnabled));
    sound.title = soundEnabled ? '关闭点击音效' : '开启点击音效';
  }

  function playClickSound(event) {
    if (!soundEnabled || !Audio || event.button !== 0 || sound.contains(event.target)) return;
    if (!computer.contains(event.target) && !menu.contains(event.target)) return;
    try {
      audioContext ??= new Audio();
      const play = () => {
        if (!soundEnabled || audioContext.state !== 'running') return;
        clickBuffer ??= makeClickBuffer(audioContext);
        const source = audioContext.createBufferSource();
        source.buffer = clickBuffer;
        source.connect(audioContext.destination);
        source.onended = () => source.disconnect();
        source.start();
      };
      if (audioContext.state === 'running') play();
      else audioContext.resume().then(play).catch(() => {});
    } catch { /* sound is optional when the audio device is unavailable */ }
  }

  function finishBoot() {
    if (bootScreen.hidden) return;
    clearTimeout(bootTimer);
    const restoreFocus = bootScreen.contains(document.activeElement);
    bootScreen.hidden = true;
    screenUI.inert = false;
    computer.classList.remove('is-booting');
    if (restoreFocus) screenUI.querySelector('.start').focus({preventScroll: true});
  }

  function startBoot() {
    if (!bootScreen.hidden) return;
    if (menu.open) menu.close();
    const duration = reduced.matches ? 520 : bootDuration;
    bootScreen.style.setProperty('--boot-time', duration + 'ms');
    screenUI.inert = true;
    bootScreen.hidden = false;
    computer.classList.add('is-booting');
    bootTimer = setTimeout(finishBoot, duration);
  }

  displaySoundState();
  document.addEventListener('click', playClickSound, {capture: true});
  sound.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    displaySoundState();
    try { localStorage.setItem(soundPreference, String(soundEnabled)); } catch { /* optional preference */ }
  });
  power.addEventListener('click', startBoot);
  skip.addEventListener('click', finishBoot);
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !bootScreen.hidden) {
      event.preventDefault();
      finishBoot();
    }
  });
  startBoot();
}
