// Offline media lifecycle checks for the file and Web Audio paths.
'use strict';
const path=require('node:path');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');

async function main(){
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||undefined,headless:true,args:['--mute-audio']});
 try{
  for(const web of [false,true]){
   const p=await browser.newPage({offline:true,viewport:{width:390,height:844},isMobile:true});
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   // Each test uses the real player and real audio elements in an isolated page.
   await p.addInitScript(()=>{
    window.testPlayers=[];window.testContexts=[];
    window.Audio=class extends Audio{
     constructor(url){super(url);this.plays=0;testPlayers.push(this)}
     play(){this.plays++;return super.play()}
    };
    window.AudioContext=class extends AudioContext{
     constructor(...args){super(...args);testContexts.push(this)}
    };
    localStorage.setItem('ygg.audio',JSON.stringify({mute:true,music:40,fx:20}));
   });
   const root=path.resolve(__dirname,'..');
   if(web){
    await p.route('**/*',route=>{
     const file=new URL(route.request().url()).pathname;
     if(file==='/')return route.fulfill({contentType:'text/html',body:'<input type="range" id="volumemusic"><input type="range" id="volumefx"><input type="checkbox" id="soundMute">'});
     if(!/^\/assets\/audio\/(bgm|se)\/[\w.-]+$/.test(file))return route.abort();
     // A plain 200 response to a range request leaves the stream unseekable in Chrome.
     const range=/^bytes=(\d+)-(\d*)$/.exec(route.request().headers().range);
     if(range&&file.endsWith('.oga')){
      const bytes=fs.readFileSync(path.join(root,file));
      const start=Number(range[1]),end=range[2]?Math.min(Number(range[2]),bytes.length-1):bytes.length-1;
      return route.fulfill({status:206,contentType:'audio/ogg',headers:{
       'Accept-Ranges':'bytes','Content-Range':`bytes ${start}-${end}/${bytes.length}`
      },body:bytes.subarray(start,end+1)});
     }
     return route.fulfill({path:path.join(root,file)});
    });
    await p.goto('http://localhost/');
   }else await p.goto(pathToFileURL(path.join(root,'index.html')).href);
   if(web){
    await p.addScriptTag({path:path.join(root,'assets/audio/player.js')});
    await p.evaluate(()=>{window.sound=createGameAudio(id=>document.getElementById(id))});
   }
   await p.evaluate(async web=>{
    const check=(ok,why)=>{if(!ok)throw Error(why)};
    const mute=document.getElementById('soundMute'),slider=document.getElementById('volumemusic');
    const toggle=()=>mute.click();
    const music=value=>{slider.value=value;slider.dispatchEvent(new Event('input'))};
    const visibility=hidden=>{
     Object.defineProperty(document,'hidden',{value:hidden,configurable:true});
     document.dispatchEvent(new Event('visibilitychange'));
    };
    const bgm=()=>testPlayers.filter(p=>p.src.includes('/bgm/'));
    const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    document.body.click();sound.scene('battle');sound.play('hit');sound.play('reportStamp');
    check(mute.checked&&!testPlayers.length&&!testContexts.length,'saved mute must stay silent');
    toggle();
    const first=bgm()[0];
    check(first&&first.plays===1&&!first.paused,'play on unmute');
    sound.play('start');
    sound.play('reportStamp');
    await wait(80);
    if(!web)check(testPlayers.some(p=>p.src.endsWith('/reportStamp.wav')&&p.plays===1),'report stamp effect');
    toggle();sound.scene('boss');sound.play('hit');visibility(true);visibility(false);
    await wait(80);
    check(first.paused&&!first.src&&first.plays===1&&!bgm().length,'release and suppress restart');
    if(web)check(testContexts[0]?.state==='suspended','suspend Web Audio');
    toggle();
    check(bgm().length===1&&bgm()[0].src.endsWith('168.oga'),'resume current scene once');
    music(0);sound.scene('prep');visibility(true);visibility(false);
    check(!bgm().length,'music zero stops player');
    sound.pause(true);music(30);check(!bgm().length,'battle pause holds');
    sound.pause(false);check(bgm().length===1&&bgm()[0].src.endsWith('172.oga'),'resume after pause');
    visibility(true);check(bgm()[0].paused,'hidden tab');
    toggle();visibility(false);sound.scene('clear');toggle();
    check(!bgm().length,'no belated jingle');
    // Verify all stage and menu selections against the real files, with no network.
    const musicByScene={
     prep:'BGM-172',shop:'BGM-042',clinic:'BGM-164',inquiry:'BGM-091',reunion:'BGM-144',chase:'BGM-125',comedy:'BGM-149',
     roof:'BGM-184',city:'BGM-113',factory:'BGM-196',abandoned:'CT-NV-23',
     plant:'BGM-045',duchamp:'BGM-052',carolLand:'BGM-119',
     sessrumnir:'PKPK-008',sanFimon:'BGM-168',eclipse:'BGM-171',
     carolSummit:'BGM-069',wastelandSummit:'BGM-121'
    };
    const ready=async (player,scene)=>{
     for(let n=0;n<150&&player&&!player.error&&(player.readyState<3||player.seeking);n++)await wait(20);
     check(player&&player.readyState>=3&&!player.paused&&!player.error&&player.loop,'playable '+scene);
    };
    for(const [scene,id] of Object.entries(musicByScene)){
     sound.scene(scene);
     const player=bgm()[0];
     check(bgm().length===1&&player.src.endsWith('MusMus-'+id+'.oga'),'track '+scene);
     await ready(player,scene);
     sound.scene(scene);
     check(bgm()[0]===player&&player.plays===1,'no restart on redraw '+scene);
     if(scene==='shop'||scene==='clinic'){
      player.currentTime=scene==='clinic'?7:12;
      await ready(player,scene);
     }
    }
    sound.scene('shop');
    await ready(bgm()[0],'shop return');
    check(bgm()[0].currentTime>=11.9,'shop continues across visits');
    sound.scene('clinic');
    await ready(bgm()[0],'clinic return');
    check(bgm().length===1&&bgm()[0].src.endsWith('164.oga')&&bgm()[0].currentTime>=6.9&&bgm()[0].currentTime<10,'separate clinic playback position');
    sound.scene('quiet');
    check(!bgm().length,'stop before victory cue');
    if(!web){
     mode='rogue';
     for(const terrain of Object.keys(battleMaps)){
      run={stage:{terrain},level:battleMaps[terrain].bosses?10:1,phase:'prep'};
      check(battleMusic()===terrain&&musicByScene[terrain],'map '+terrain);
     }
     for(const phase of ['shop','prep','starter','route','clear','lost']){
      run.phase=phase;
      check(menuMusic('run')===(['starter','route'].includes(phase)?'prep':phase),'phase '+phase);
     }
     for(const phase of ['shop','joined']){
      run.phase=phase;
      run.stage.shopKind='clinic';
      check(menuMusic('run')==='clinic','clinic '+phase);
      run.stage.shopKind='regular';
      check(menuMusic('run')==='shop','regular '+phase);
     }
     run.phase='event';
     const scenes=new Set();
     for(const {id} of journeyEvents){
      run.event={id};
      if(id.startsWith('beauty'))check(menuMusic('run')==='inquiry','opening '+id);
      scenes.add(menuMusic('run'));
     }
     for(const [id,part,line,key] of [
      ['beauty2','give',0,'reunion'],['beauty2','flee',5,'inquiry'],['beauty2','flee',6,'reunion'],
      ['beauty3','truth',10,'inquiry'],['beauty3','truth',11,'reunion'],['beauty3','alias',1,'inquiry'],
      ['beauty3','found',2,'reunion'],['beauty3','lost',0,'reunion']
     ]){
      run.event={id,part,line};
      check(menuMusic('run')===key,'resume '+id+' '+part+' '+line);
      scenes.add(menuMusic('run'));
     }
     check(scenes.size===4&&[...scenes].every(key=>musicByScene[key]),'event themes');
     sound.scene('title');
     openEventGuide();
     for(const id of ['beauty2','beauty3']){
      document.querySelector('.eventList [data-event='+id+']').click();
      check(sound.currentScene==='inquiry','preview opening '+id);
      const dialog=$('guideBody');
      dialog.querySelector('.skipEvent').click();
      dialog.querySelector('.alleyPanel button').click();
      if(id==='beauty3'){
       dialog.querySelector('.skipEvent').click();
       dialog.querySelectorAll('.alleyPanel button')[1].click();
       for(let i=0;i<11;i++){
        check(sound.currentScene==='inquiry','wait until revelation');
        dialog.querySelector('.alleyLine').click();
       }
       check(dialog.querySelector('.alleyLine').textContent.includes('ロボットを動かしてるのは'),'revelation');
      }
      check(sound.currentScene==='reunion'&&bgm()[0].src.endsWith('144.oga'),'preview '+id);
      if(id==='beauty2')$('guideBack').click();
      else{
       const closed=new Promise(resolve=>$('guide').addEventListener('close',resolve,{once:true}));
       $('guide').close();
       await closed;
      }
      check(sound.currentScene==='title','leave preview '+id);
     }
     mode='training';$('terrain').value='city';
     for(const [id,key] of bossTerrainById){
      roster=[templates[id]];
      check(battleMusic()===key,'boss on city '+key);
     }
    }
   },web);
   assert.deepEqual(errors,[]);
   await p.close();
   console.log((web?'Web Audio':'Local audio')+' all 19 themes, scene changes, mute, pause and tab restoration OK');
  }
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
