'use strict';

function createGameAudio($) {
  const musicScenes = new Set(['title', 'prep', 'battle']);
  const cues = new Set(['start', 'win', 'lose', 'draw', 'reward', 'clear', 'uiTap', 'uiConfirm']);
  const effects = new Set([
    'diamond', 'pistol', 'shot', 'support', 'robotShot', 'smg', 'kirin', 'tiger',
    'hammer', 'victoria', 'momHammer', 'rod', 'counterRod', 'nightstick', 'bokken',
    'fullbox', 'zeed', 'stomp', 'forcePunch', 'hit', 'grenade', 'rocket', 'pod',
    'revenge', 'blaze', 'incinerate', 'flamer', 'gas', 'venom', 'icicle', 'blizzard',
    'lightBeam', 'lightRush', 'drugGun', 'blaster', 'baton', 'blade', 'metalBurst',
    'train', 'railHit', 'mental', 'stun', 'strike', 'miss'
  ]);
  const levels = {music: 32, fx: 55, mute: false};
  try {
    const saved = JSON.parse(localStorage.getItem('ygg.audio') || '{}');
    for (const k of ['music', 'fx']) {
      if (Number.isFinite(saved[k])) levels[k] = Math.max(0, Math.min(100, saved[k]));
    }
    levels.mute = saved.mute === true;
  } catch {}

  const buffers = new Map(), players = new Set(), buses = {};
  let context, unlocked = false, scene = 'title', stopMusic;
  const volume = key => levels.mute ? 0 : levels[key] / 100;
  function update(save = false) {
    for (const key of ['music', 'fx']) {
      if (context) buses[key].gain.setTargetAtTime(volume(key), context.currentTime, .015);
    }
    for (const audio of players) audio.volume = volume(audio.loop ? 'music' : 'fx');
    if (save) {
      try { localStorage.setItem('ygg.audio', JSON.stringify(levels)); } catch {}
    }
  }
  for (const key of ['music', 'fx']) {
    const slider = $('volume' + key);
    slider.value = levels[key];
    slider.oninput = () => { levels[key] = Number(slider.value); update(true); };
  }
  $('soundMute').checked = levels.mute;
  $('soundMute').onchange = () => { levels.mute = $('soundMute').checked; update(true); };

  // ブラウザーで直接開いた file: の WAV は fetch を使わず再生する。
  function playMedia(url, loop) {
    const audio = new Audio(url);
    audio.loop = loop;
    audio.volume = volume(loop ? 'music' : 'fx');
    players.add(audio);
    const release = () => players.delete(audio);
    audio.onended = audio.onerror = release;
    audio.play().catch(release);
    return () => { audio.pause(); release(); };
  }

  function playFile(key, loop = false) {
    const url = 'assets/audio/' + (loop ? 'bgm/' : 'se/') + key + '.wav';
    if (!context) return playMedia(url, loop);

    // 同じ効果音を重ねて鳴らせるよう、デコード結果だけを共有する。
    if (!buffers.has(url)) {
      const data = fetch(url).then(response => {
        if (!response.ok) throw new Error(url + ' ' + response.status);
        return response.arrayBuffer();
      }).then(bytes => context.decodeAudioData(bytes));
      buffers.set(url, data);
    }
    let source, stopped = false;
    buffers.get(url).then(buffer => {
      if (stopped || (!loop && (document.hidden || !volume('fx')))) return;
      source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = loop;
      source.connect(loop ? buses.music : buses.fx);
      source.onended = () => source.disconnect();
      source.start();
    }).catch(error => {
      buffers.delete(url);
      console.warn('音声を再生できません', url, error);
    });
    return () => { stopped = true; source?.stop(); };
  }

  function changeMusic() {
    stopMusic?.();
    stopMusic = unlocked && musicScenes.has(scene) ? playFile(scene, true) : null;
  }
  function unlock() {
    if (document.hidden) return;
    if (!unlocked) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (location.protocol !== 'file:' && AudioContext) {
        try {
          context = new AudioContext();
          const master = context.createDynamicsCompressor();
          master.threshold.value = -15;
          master.ratio.value = 5;
          master.connect(context.destination);
          for (const key of ['music', 'fx']) {
            buses[key] = context.createGain();
            buses[key].connect(master);
          }
          update();
        } catch { context = null; }
      }
      unlocked = true;
      changeMusic();
    }
    if (context && context.state !== 'running') context.resume().catch(() => {});
  }
  for (const event of ['click', 'keydown']) document.addEventListener(event, unlock, true);
  document.addEventListener('visibilitychange', () => {
    if (!unlocked) return;
    if (document.hidden) {
      context?.suspend().catch(() => {});
      for (const audio of players) audio.pause();
    } else {
      unlock();
      for (const audio of players) audio.play().catch(() => players.delete(audio));
    }
  });

  const recent = new Map();
  let windowStart = -100, voices = 0;
  return {
    scene(value) {
      if (value !== scene) {
        scene = value;
        changeMusic();
      }
    },
    play(key) {
      if (!unlocked || document.hidden || !volume('fx')) return;
      if (cues.has(key)) { playFile(key); return; }
      const now = performance.now();
      if (now - (recent.get(key) ?? -2000) < 100) return;
      if (now - windowStart > 95) { windowStart = now; voices = 0; }
      if (voices >= 3) return;
      voices++;
      recent.set(key, now);
      playFile(effects.has(key) ? key : 'hit');
    }
  };
}
