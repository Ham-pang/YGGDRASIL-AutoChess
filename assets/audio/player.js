'use strict';

function createGameAudio($) {
  // 各 Ogg の LOOPSTART / LOOPEND は 44.1 kHz のサンプル位置。イントロは初回だけ流す。
  // Per-track trims in dB. Level-match the three stages, then leave jingles 3 dB below them.
  const tracks = {
    title:  {file: 'title.wav', db: 7},
    prep:   {file: 'MusMus-BGM-172.oga', db: -5.9, start: 447637 / 44100, end: 5258744 / 44100},
    battle: {file: 'MusMus-BGM-184.oga', db: -3.7, start: 873240 / 44100, end: 17278435 / 44100},
    boss:   {file: 'MusMus-BGM-196.oga', db: -7.5, start: 3075985 / 44100, end: 8720771 / 44100},
    clear:  {file: 'MusMus-JGL-025.mp3', db: -6.3, jingle: true},
    lost:   {file: 'MusMus-JGL-024.mp3', db: -8, jingle: true}
  };
  const cues = new Set(['start', 'win', 'lose', 'draw', 'reward', 'uiTap', 'uiConfirm']);
  const effects = new Set([
    'diamond', 'pistol', 'shot', 'support', 'robotShot', 'smg', 'kirin', 'tiger',
    'hammer', 'victoria', 'momHammer', 'rod', 'counterRod', 'nightstick', 'bokken',
    'fullbox', 'zeed', 'stomp', 'forcePunch', 'hit', 'grenade', 'rocket', 'pod',
    'revenge', 'blaze', 'incinerate', 'flamer', 'gas', 'icicle', 'blizzard',
    'lightBeam', 'lightRush', 'drugGun', 'blaster', 'baton', 'blade', 'metalBurst',
    'train', 'railHit', 'mental', 'stun', 'strike', 'miss', 'dice'
  ]);
  const levels = {music: 32, fx: 55, mute: false};
  try {
    const saved = JSON.parse(localStorage.getItem('ygg.audio') || '{}');
    for (const k of ['music', 'fx']) {
      if (Number.isFinite(saved[k])) levels[k] = Math.max(0, Math.min(100, saved[k]));
    }
    levels.mute = saved.mute === true;
  } catch {}

  const buffers = new Map(), players = new Set(), voicesPlaying = new Set(), buses = {};
  let context, unlocked = false, scene = 'title', currentTrack, paused = false;
  const volume = key => levels.mute ? 0 : levels[key] / 100;
  function update(save = false) {
    for (const key of ['music', 'fx']) {
      if (context) buses[key].gain.setTargetAtTime(volume(key), context.currentTime, .015);
    }
    if (!context) for (const player of players) player.setVolume();
    if (save) {
      if (!volume('music')) currentTrack?.stop();
      if (!volume('fx')) {
        for (const source of voicesPlaying) source.stop();
        voicesPlaying.clear();
        for (const player of players) if (player !== currentTrack) player.stop();
      }
      if (unlocked) {
        unlock();
        // Muting also releases the media element. Only looped music restarts on unmute.
        if (!currentTrack && !tracks[scene]?.jingle) startMusic();
      }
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

  // 長い曲は全編をメモリに展開せずに再生する。file: では効果音も同じ経路を使う。
  function playMedia(url, track) {
    const audio = new Audio(url);
    audio.loop = !!track && !track.jingle;
    // A one-shot result jingle is music too, independent of the effects slider.
    const bus = track ? 'music' : 'fx';
    const gain = 10 ** ((track?.db ?? 0) / 20);
    const source = context?.createMediaElementSource(audio);
    const trim = context?.createGain();
    function setVolume() { audio.volume = Math.min(1, volume(bus) * gain); }
    if (source) {
      trim.gain.value = gain;
      source.connect(trim);
      trim.connect(buses[bus]);
    } else setVolume();

    let timer;
    function scheduleLoop() {
      clearTimeout(timer);
      if (audio.paused || audio.seeking || !players.has(player)) return;
      const remaining = track.end - audio.currentTime;
      if (remaining <= .005) audio.currentTime = track.start;
      else timer = setTimeout(scheduleLoop, remaining * 1000);
    }
    if (track?.end) {
      audio.onplaying = audio.onseeked = scheduleLoop;
      audio.onpause = () => clearTimeout(timer);
    }
    function stop() {
      if (!players.delete(player)) return;
      clearTimeout(timer);
      audio.pause();
      audio.onended = audio.onerror = null;
      audio.removeAttribute('src');
      audio.load();
      source?.disconnect();
      trim?.disconnect();
      if (currentTrack === player) currentTrack = null;
    }
    function play() {
      if (document.hidden || !volume(bus) || (track && paused) || !players.has(player)) return;
      audio.play().catch(error => { if (error.name !== 'AbortError') stop(); });
    }
    const player = {audio, play, stop, setVolume};
    players.add(player);
    audio.onended = audio.onerror = stop;
    play();
    return player;
  }

  function playEffect(key) {
    const url = 'assets/audio/se/' + key + '.wav';
    if (!context) return playMedia(url);

    // 同じ効果音を重ねて鳴らせるよう、デコード結果だけを共有する。
    if (!buffers.has(url)) {
      const data = fetch(url).then(response => {
        if (!response.ok) throw new Error(url + ' ' + response.status);
        return response.arrayBuffer();
      }).then(bytes => context.decodeAudioData(bytes));
      buffers.set(url, data);
    }
    buffers.get(url).then(buffer => {
      if (document.hidden || !volume('fx')) return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(buses.fx);
      voicesPlaying.add(source);
      source.onended = () => { voicesPlaying.delete(source); source.disconnect(); };
      source.start();
    }).catch(error => {
      buffers.delete(url);
      console.warn('音声を再生できません', url, error);
    });
  }

  function startMusic() {
    const track = tracks[scene];
    if (unlocked && track && volume('music') && !paused && !document.hidden)
      currentTrack = playMedia('assets/audio/bgm/' + track.file, track);
  }
  function changeMusic() {
    currentTrack?.stop();
    paused = false;
    startMusic();
  }
  function unlock() {
    if (document.hidden) return;
    const first = !unlocked;
    unlocked = true;
    if (!volume('music') && !volume('fx')) {
      context?.suspend().catch(() => {});
      return;
    }
    if (!context) {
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
    }
    if (first) startMusic();
    if (context && context.state !== 'running') context.resume().catch(() => {});
  }
  for (const event of ['click', 'keydown']) document.addEventListener(event, unlock, true);
  document.addEventListener('visibilitychange', () => {
    if (!unlocked) return;
    if (document.hidden) {
      context?.suspend().catch(() => {});
      for (const {audio} of players) audio.pause();
    } else {
      unlock();
      for (const player of players) if (!paused || player !== currentTrack) player.play();
      if (!currentTrack && !tracks[scene]?.jingle) startMusic();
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
    pause(value) {
      paused = value;
      if (paused) currentTrack?.audio.pause();
      else if (currentTrack) currentTrack.play();
      else if (!tracks[scene]?.jingle) startMusic();
    },
    play(key, {priority = false} = {}) {
      if (!unlocked || document.hidden || !volume('fx')) return;
      // Keep timed cinematic cues audible even when normal attacks fill the voice limit.
      if (cues.has(key) || (priority && effects.has(key))) { playEffect(key); return; }
      const now = performance.now();
      if (now - (recent.get(key) ?? -2000) < 100) return;
      if (now - windowStart > 95) { windowStart = now; voices = 0; }
      if (voices >= 3) return;
      voices++;
      recent.set(key, now);
      playEffect(effects.has(key) ? key : 'hit');
    }
  };
}
