'use strict';

function createGameAudio($) {
  // Ogg の LOOPSTART / LOOPEND は 44.1 kHz のサンプル位置。曲ごとの音量差を補正し、会話中は少し控えめにする。
  const song = (id, db, start, end) => ({
    file: 'MusMus-' + id + '.oga', db, start: start / 44100, end: end / 44100
  });
  const tracks = {
    title:  {file: 'title.wav', db: 7},
    prep:   song('BGM-172', -5.9, 447637, 5258744),  // Lightning Brain
    shop:   song('BGM-042', -3.6, 0, 7266816),       // Gunshot Straight
    clinic: song('BGM-164', 2, 141170, 2653975),    // 朧月
    inquiry: song('BGM-091', -2.1, 1528128, 3452491), // Do you have any evidence?
    reunion: song('BGM-144', 1.2, 1104730, 4937202), // 財布を落とした帰り道（MusMus）
    chase:  song('BGM-125', -9.3, 1699997, 4956569), // ゆっくり急げ！
    comedy: song('BGM-149', -7.0, 2414476, 6817348), // お・し・お・き・た～いむ！

    // 通常戦。戦場のキーをそのまま曲名の代わりに使う。
    roof:      song('BGM-184', -3.7, 873240, 17278435), // 闇夜に駆ける
    city:      song('BGM-113', -6.7, 3962384, 9254443),  // 気分上々ジャズ
    factory:   song('BGM-196', -7.5, 3075985, 8720771), // Archnemesis
    abandoned: song('CT-NV-23', -3.0, 0, 10084608),      // Concecutive Battle
    plant:     song('BGM-045', -4.3, 0, 4360320),        // Edge of the galaxy
    duchamp:   song('BGM-052', -4.9, 27964, 3580788),    // The entrance of Queen of fate
    carolLand: song('BGM-119', -3.6, 136731, 6173499),   // 雪椿

    // ボス戦
    sessrumnir:      song('PKPK-008', -1.1, 732049, 2546542), // MusMus Quest ～戦闘～
    sanFimon:        song('BGM-168', -5.6, 3142126, 9139727),  // Attack of the Cyborg Legion
    eclipse:         song('BGM-171', -7.3, 3124474, 5140423), // Fateful Encounter
    carolSummit:     song('BGM-069', -6.0, 998854, 7172846),   // ハクギン
    wastelandSummit: song('BGM-121', -6.8, 509358, 6122957),  // ロケンロー

    clear:  {file: 'MusMus-JGL-025.mp3', db: -6.3, jingle: true},
    lost:   {file: 'MusMus-JGL-024.mp3', db: -8, jingle: true}
  };
  tracks.battle = tracks.roof;
  tracks.boss = tracks.sanFimon;
  const cues = new Set(['start', 'win', 'lose', 'draw', 'reward', 'uiTap', 'uiConfirm']);
  const effects = new Set([
    'diamond', 'pistol', 'shot', 'support', 'robotShot', 'smg', 'kirin', 'tiger',
    'hammer', 'victoria', 'momHammer', 'rod', 'counterRod', 'nightstick', 'bokken',
    'fullbox', 'zeed', 'stomp', 'forcePunch', 'hit', 'grenade', 'rocket', 'pod',
    'revenge', 'blaze', 'incinerate', 'flamer', 'gas', 'icicle', 'blizzard',
    'lightBeam', 'lightRush', 'drugGun', 'blaster', 'baton', 'blade', 'metalBurst',
    'train', 'railHit', 'mental', 'stun', 'strike', 'miss', 'dice', 'reportStamp'
  ]);
  const levels = {music: 32, fx: 55, mute: false};
  try {
    const saved = JSON.parse(localStorage.getItem('ygg.audio') || '{}');
    for (const k of ['music', 'fx']) {
      if (Number.isFinite(saved[k])) levels[k] = Math.max(0, Math.min(100, saved[k]));
    }
    levels.mute = saved.mute === true;
  } catch {}

  // 短い編成・買い物を繰り返してもイントロだけにならないよう、タイトルに戻るまで再生位置を保持。
  const positions = new Map();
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
    if (positions.has(track)) audio.currentTime = positions.get(track);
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
      if (track === tracks.prep || track === tracks.shop || track === tracks.clinic) positions.set(track, audio.currentTime);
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
    if (scene === 'title') positions.clear();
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
    get currentScene() { return scene; },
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
