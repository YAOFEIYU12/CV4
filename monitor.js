const soundPreference = 'personal-desk-click-sound';
const bootDuration = 2350;

function configureScreenOptics(computer) {
  const screen = computer.querySelector('.screen');
  const map = document.querySelector('#crt-bend-map');
  const displacement = document.querySelector('#crt-bend-size');
  const canvas = document.createElement('canvas');
  const size = 96;
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) return;

  const field = context.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    const vertical = 2 * y / (size - 1) - 1;
    for (let x = 0; x < size; x++) {
      const horizontal = 2 * x / (size - 1) - 1;
      const offset = (y * size + x) * 4;
      // Move the corners inward more than the center of each edge.
      field.data[offset] = 128 + 117 * horizontal * (.18 + .82 * vertical ** 2);
      field.data[offset + 1] = 128 + 117 * vertical * (.16 + .84 * horizontal ** 2);
      field.data[offset + 2] = 128;
      field.data[offset + 3] = 255;
    }
  }
  context.putImageData(field, 0, 0);
  map.setAttribute('href', canvas.toDataURL('image/png'));

  function resizeOptics() {
    const strength = Math.min(screen.clientWidth * .034, screen.clientHeight * .072, 40);
    displacement.setAttribute('scale', String(Math.round(strength)));
  }

  resizeOptics();
  if (typeof ResizeObserver === 'function') new ResizeObserver(resizeOptics).observe(screen);
  else window.addEventListener('resize', resizeOptics);
  computer.classList.add('has-crt-optics');
}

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
  const bootAudio = document.querySelector('#boot-audio');
  const bootWithSound = document.querySelector('#boot-with-sound');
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

  configureScreenOptics(computer);
  try { soundEnabled = localStorage.getItem(soundPreference) !== 'false'; } catch { /* optional preference */ }

  function displaySoundState() {
    sound.setAttribute('aria-pressed', String(soundEnabled));
    sound.title = soundEnabled ? '关闭音效' : '开启音效';
  }

  function playClickSound(event) {
    if (!soundEnabled || !Audio || event.button !== 0 || sound.contains(event.target)) return;
    if (power.contains(event.target) || bootScreen.contains(event.target)) return;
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

  function stopBootAudio() {
    bootAudio.pause();
    bootAudio.currentTime = 0;
  }

  function finishBoot(restoreFocus = true) {
    if (bootScreen.hidden) return;
    clearTimeout(bootTimer);
    stopBootAudio();
    const focusWasInBoot = bootScreen.contains(document.activeElement);
    bootScreen.hidden = true;
    screenUI.inert = false;
    computer.classList.remove('is-booting');
    if (restoreFocus && focusWasInBoot) screenUI.querySelector('.start').focus({preventScroll: true});
  }

  function startBoot() {
    if (!bootScreen.hidden) return;
    if (menu.open) menu.close();
    const duration = reduced.matches && !soundEnabled ? 520 : bootDuration;
    bootScreen.style.setProperty('--boot-time', duration + 'ms');
    screenUI.inert = true;
    bootWithSound.hidden = true;
    bootScreen.hidden = false;
    computer.classList.add('is-booting');
    bootTimer = setTimeout(finishBoot, duration);
    if (soundEnabled) {
      bootAudio.play().catch(error => {
        if (error.name === 'NotAllowedError' && !bootScreen.hidden && soundEnabled) bootWithSound.hidden = false;
      });
    }
  }

  function replayBoot() {
    if (!bootScreen.hidden) {
      finishBoot(false);
      // Apply the hidden state before showing the screen to restart its CSS animations.
      void bootScreen.offsetWidth;
    }
    startBoot();
  }

  displaySoundState();
  document.addEventListener('click', playClickSound, {capture: true});
  sound.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    displaySoundState();
    try { localStorage.setItem(soundPreference, String(soundEnabled)); } catch { /* optional preference */ }
    if (!soundEnabled) {
      stopBootAudio();
      bootWithSound.hidden = true;
    } else if (!bootScreen.hidden) {
      replayBoot();
    }
  });
  power.addEventListener('click', replayBoot);
  bootWithSound.addEventListener('click', replayBoot);
  skip.addEventListener('click', () => finishBoot());
  window.addEventListener('pagehide', stopBootAudio);
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !bootScreen.hidden) {
      event.preventDefault();
      finishBoot();
    }
  });
  startBoot();
}
