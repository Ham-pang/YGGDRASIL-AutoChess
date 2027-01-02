'use strict';

function createGameInterface($, sound, eventAdvanceTarget) {
  // The atlas uses eight 16-pixel cells per row, in this order.
  const tiles = [
    'swords', 'target', 'book', 'relic', 'audio', 'silent', 'expand', 'shrink',
    'back', 'forward', 'home', 'close', 'play', 'pause', 'reset', 'map',
    'save', 'folder', 'download', 'cursor', 'log', 'add', 'minus', 'random',
    'heart', 'recruit', 'lock', 'hit', 'evade', 'attack', 'defense', 'star',
    'energy', 'rage', 'factor', 'flag', 'units', 'trophy', 'gear', 'return',
  ];
  // Each row corresponds to five 96 px cells in relics.png.
  const relicTiles = [
    'hp', 'pp', 'rage', 'revive', 'max',
    'box', 'birth', 'creation', 'socrates', 'cursedFace',
    'melee', 'evadeDie', 'ranged', 'hit', 'ability',
    'hitDie', 'evade', 'speed', 'nav', 'scout',
    'drug', 'luck', 'ydf', 'free', 'raider',
    'wallBreaker', 'speedStar', 'essentialism', 'wallMaster', 'unagi',
  ];
  function icon(name) {
    return atlasIcon('icon-' + name, tiles.indexOf(name), 8, 5);
  }
  function relicIcon(key) {
    if(key==='notBrother'){
      const tile=atlasIcon('relicIcon',0,2,2);
      tile.style.background='center / contain no-repeat url(assets/images/sibling-relic.png)';
      return tile;
    }
    if(key==='omikuji'){
      const tile=atlasIcon('relicIcon',0,3,3);
      tile.style.background='left top / 300% 300% no-repeat url(assets/images/sprites/omikuji.png)';
      return tile;
    }
    if(key==='catFood'){
      const tile=atlasIcon('relicIcon',0,2,2);
      tile.style.background='center / contain no-repeat url(assets/images/portraits/beckoningCat.png)';
      return tile;
    }
    if(key==='collector')return atlasIcon('relicIcon collectorIcon',0,2,2);
    if(key==='fearsomeFace')return atlasIcon('relicIcon fearsomeFaceIcon',0,2,2);
    if(key==='halo')return atlasIcon('relicIcon haloIcon',0,2,2);
    const slot = relicTiles.indexOf(key);
    return slot < 0 ? icon('relic') : atlasIcon('relicIcon relic-' + key, slot, 5, 6);
  }
  function atlasIcon(className, slot, columns, rows) {
    const tile = document.createElement('i');
    tile.className = 'icon ' + className;
    tile.setAttribute('aria-hidden', 'true');
    const x = slot % columns, y = Math.floor(slot / columns);
    tile.style.backgroundPosition = (x * 100 / (columns - 1)) + '% ' + (y * 100 / (rows - 1)) + '%';
    return tile;
  }
  for (const element of document.querySelectorAll('[data-icon]')) element.prepend(icon(element.dataset.icon));

  const audio = document.querySelector('.audioControls');
  const setAudioIcon = () => audio.querySelector('summary i').replaceChildren(icon($('soundMute').checked ? 'silent' : 'audio'));
  for (const input of audio.querySelectorAll('input[type="range"]')) {
    const output = audio.querySelector('output[for="' + input.id + '"]');
    const render = () => {
      output.value = input.value;
      input.style.setProperty('--fill', input.value + '%');
    };
    input.addEventListener('input', render);
    render();
  }
  $('soundMute').addEventListener('change', setAudioIcon);
  setAudioIcon();
  document.addEventListener('pointerdown', event => {
    if (!audio.contains(event.target)) audio.open = false;
  });
  const fullscreen = $('fullscreen');
  fullscreen.hidden = !document.fullscreenEnabled;
  fullscreen.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { fullscreen.hidden = !document.fullscreenElement; }
  });
  document.addEventListener('fullscreenchange', () => {
    const on = !!document.fullscreenElement;
    fullscreen.replaceChildren(icon(on ? 'shrink' : 'expand'));
    fullscreen.title = on ? '全画面を解除' : '全画面表示';
    fullscreen.setAttribute('aria-label', fullscreen.title);
  });

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const panel = $('unitPanel');
  const inspector = document.querySelector('.inspector');
  const compact = matchMedia('(max-width: 1020px)');
  $('unitJump').onclick = () => {
    panel.append(inspector);
    panel.showModal();
    panel.scrollTop = 0;
  };
  $('closePanel').onclick = () => panel.close();
  panel.addEventListener('close', () => document.querySelector('.layout').append(inspector));
  compact.addEventListener('change', () => { if (!compact.matches && panel.open) panel.close(); });
  // Fixed coordinates in the 1672 × 941 title background.
  const island = document.querySelector('.islandArt');
  function lights(kind, points) {
    for (const [i, [x, y]] of points.entries()) {
      const light = document.createElement('i');
      light.className = kind;
      light.style.left = (x / 1672 * 100) + '%';
      light.style.top = (y / 941 * 100) + '%';
      light.style.animationDelay = (-i * .67) + 's';
      island.append(light);
    }
  }
  lights('signal', [[1219,88],[994,164],[1371,228],[1082,114],[896,242],[1276,135],[1552,359],[773,330]]);
  lights('reflection', [[810,784],[1356,827],[1555,737],[784,764],[1172,850],[1033,830],[1444,797],[953,814],[1235,840],[1525,760]]);

  // Keep the release effect alive even when a menu is replaced on the same click.
  function flash(target, event = {}, major = false) {
    const box = target.getBoundingClientRect();
    if (!box.width || !box.height || reduced.matches) return;
    const x = event.detail ? event.clientX - box.left : box.width / 2;
    const y = event.detail ? event.clientY - box.top : box.height / 2;
    const layer = document.createElement('div');
    layer.className = 'pressFx' + (major ? ' decisive' : '');
    layer.setAttribute('aria-hidden', 'true');
    layer.style.cssText = 'left:' + box.left + 'px;top:' + box.top + 'px;width:' + box.width + 'px;height:' + box.height + 'px;--x:' + x + 'px;--y:' + y + 'px;--diameter:' + (2 * Math.hypot(box.width,box.height)) + 'px';
    layer.innerHTML = '<span></span><b></b>';
    for (let n = 0; n < (major ? 12 : 6); n++) {
      const ray = document.createElement('i');
      const angle = (n * (major ? 30 : 60) + 15) * Math.PI / 180;
      const radius = (major ? 66 : 32) + Math.random() * 30;
      // Each of seven frames advances the particle by an integral number of pixels.
      ray.style.setProperty('--dx', 7 * Math.round(Math.cos(angle) * radius / 7) + 'px');
      ray.style.setProperty('--dy', 7 * Math.round(Math.sin(angle) * radius / 7) + 'px');
      layer.append(ray);
    }
    (target.closest('dialog[open]') || document.body).append(layer);
    // Keep the flash visible when the click opens or closes a modal.
    requestAnimationFrame(() => {
      const surface = document.querySelector('dialog[open]') || document.body;
      if (layer.isConnected && layer.parentNode !== surface) surface.append(layer);
    });
    setTimeout(() => layer.remove(), 560);
  }

  const controls = 'button, summary, .unitCategories label';
  document.addEventListener('click', event => {
    const direct = event.target.closest(controls);
    const target = direct || eventAdvanceTarget(event);
    if (!target || target.matches(':disabled') || event.target.matches('.unitCategories input')) return;
    // Give feedback once on the original click, before the message replaces itself.
    if (event.isTrusted) {
      const major = target.matches('.primary, .mode, .routeCard, .unitChoice, #runResult');
      flash(target, direct ? event : undefined, major);
      sound.play(major ? 'uiConfirm' : 'uiTap');
    }
    if (!direct) target.click();
  }, true);

  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || $('guide').open || panel.open) return;
    if (event.key === 'Escape' && audio.open) {
      audio.open = false;
      audio.querySelector('summary').focus();
      return;
    }
    if ($('home').hidden || audio.open) return;
    const items = [...document.querySelectorAll('#home button:not([hidden])')];
    const pos = items.indexOf(document.activeElement);
    if (pos < 0 && document.activeElement !== document.body) return;
    if (event.key === 'Enter' && pos < 0 && !event.repeat) {
      event.preventDefault();
      flash(items[0], event, true);
      sound.play('uiConfirm');
      items[0].click();
      return;
    }
    if (!['ArrowDown','ArrowUp','ArrowRight','ArrowLeft'].includes(event.key)) return;
    const dir = ['ArrowDown','ArrowRight'].includes(event.key) ? 1 : -1;
    event.preventDefault();
    items[pos < 0 ? (dir > 0 ? 0 : items.length-1) : (pos + dir + items.length) % items.length].focus();
  });

  function screen(where) {
    if (panel.open) panel.close();
    const title = where === 'title';
    if (document.body.dataset.screen !== where) {
      window.scrollTo(0,0);
      document.body.dataset.screen = where;
    }
    audio.open = false;
    const slot = $(title ? 'librarySlot' : 'navSlot');
    if ($('library').parentElement !== slot) slot.append($('library'));
  }

  function stages(level) {
    const row = document.createElement('div');
    row.className = 'stageRail';
    row.setAttribute('aria-hidden', 'true');
    for (let n = 1; n <= 10; n++) {
      const stop = document.createElement('i');
      stop.className = n < level ? 'complete' : n === level ? 'now' : '';
      row.append(stop);
    }
    return row;
  }
  return {icon, relicIcon, screen, stages, flash};
}

// Names are laid out in the same 1200 x 600 coordinates as the battlefield.
function paintNameplates(ctx, units) {
  const used = units.map(({ p, offset }) => ({
    x:p.x, y:p.y - (offset - 5) / 2, w:54 * p.scale, h:offset + 6
  }));
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '16px DotGothic16, sans-serif';
  for (const {p, unit, hp, pp, rage=0, offset, active} of units) {
    const name = unit.name.replace('（通常）', '');
    const color = unit.homeSuma ? '#ffdb79' : unit.transformed ? '#df8cff' : unit.side ? '#ff8c9e' : '#6bdcff';
    const edge = active ? '#ffda79' : color;
    const flagWidth=unit.order?25:0;
    const w = Math.min(168, Math.max(80, Math.ceil(ctx.measureText(name).width) + 14 + flagWidth));
    const hpOnly=pp===null;
    const h=hpOnly?30:40, top=p.y-offset;
    let x = p.x, y = top - h/2 - 7;
    const side = p.x < 600 ? -1 : 1;
    const outward=w/2+50;
    const shifts = [[0,0],[side*39,0],[-side*39,0],
      [side*outward,26],[-side*outward,26],[0,-45],[0,-90],
      [side*outward,-14],[-side*outward,-14],[side*72,-42],[-side*72,-42],
      [side*outward,67],[-side*outward,67],[0,-135],[side*outward,-80],[-side*outward,-80]];
    for (const [dx,dy] of shifts) {
      const tx = Math.round(Math.min(1196-w/2, Math.max(4+w/2, p.x+dx)));
      const ty = Math.round(top-h/2-7+dy);
      if (ty < 25 || ty > 580 || used.some(r => Math.abs(r.x-tx)*2 < r.w+w+5 && Math.abs(r.y-ty)*2 < r.h+h+4)) continue;
      x=tx; y=ty; break;
    }
    x = Math.round(Math.min(1196-w/2,Math.max(4+w/2,x)));
    y = Math.max(24,Math.round(y));
    used.push({x,y,w,h});
    if (Math.abs(x-p.x)>6 || top-y>32) {
      ctx.strokeStyle=edge+'aa';ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(p.x,top);ctx.lineTo(x,y);ctx.stroke();
    }
    const left=Math.round(x-w/2);
    y-=3;
    ctx.fillStyle='#040b22';
    ctx.fillRect(left+2,y-17,w-4,h);
    ctx.fillRect(left,y-15,w,h-4);
    ctx.fillStyle=active ? '#48322e' : '#142844';
    ctx.fillRect(left+2,y-15,w-4,17);
    ctx.fillStyle=edge;
    ctx.fillRect(left+2,y-17,w-4,2);
    ctx.fillStyle=active ? edge : '#f4f6ff';
    if(flagWidth)drawOrderFlag(ctx,left+7,y+1,1.04);
    ctx.fillText(name,x+flagWidth/2,y-6,w-10-flagWidth);
    const width=w-8, health=Math.round(width*hp), power=Math.round(width*pp);
    ctx.fillStyle='#293751';ctx.fillRect(left+4,y+4,width,6);
    ctx.fillStyle='#38c890';ctx.fillRect(left+4,y+4,health,6);
    ctx.fillStyle='#9efabe';ctx.fillRect(left+4,y+4,health,2);
    if(!hpOnly){
      ctx.fillStyle='#293751';ctx.fillRect(left+4,y+12,width,3);
      ctx.fillStyle='#69baff';ctx.fillRect(left+4,y+12,power,3);
      // 0–150%, with the critical threshold marked at 100%.
      ctx.fillStyle='#293751';ctx.fillRect(left+4,y+17,width,4);
      ctx.fillStyle=rage>=100?'#ff455e':'#ffab47';
      ctx.fillRect(left+4,y+17,Math.round(width*Math.min(150,Math.max(0,rage))/150),4);
      ctx.fillStyle='#ffedcf';ctx.fillRect(left+4+Math.round(width*2/3),y+17,1,4);
    }
    ctx.fillStyle='#07132799';
    for(let j=1;j<5;j++)ctx.fillRect(left+4+Math.round(width*j/5),y+4,1,6);
    if(active){
      ctx.fillStyle=edge;
      ctx.fillRect(x-6,y-26,12,2);ctx.fillRect(x-4,y-24,8,2);ctx.fillRect(x-2,y-22,4,2);
    }
  }
  ctx.restore();
}
