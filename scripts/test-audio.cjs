// Offline media lifecycle checks for the file and Web Audio paths.
'use strict';
const path=require('node:path');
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
    document.body.click();sound.scene('battle');sound.play('hit');
    check(mute.checked&&!testPlayers.length&&!testContexts.length,'saved mute must stay silent');
    toggle();
    const first=bgm()[0];
    check(first&&first.plays===1&&!first.paused,'play on unmute');
    sound.play('start');
    await wait(80);
    toggle();sound.scene('boss');sound.play('hit');visibility(true);visibility(false);
    await wait(80);
    check(first.paused&&!first.src&&first.plays===1&&!bgm().length,'release and suppress restart');
    if(web)check(testContexts[0]?.state==='suspended','suspend Web Audio');
    toggle();
    check(bgm().length===1&&bgm()[0].src.endsWith('196.oga'),'resume current scene once');
    music(0);sound.scene('prep');visibility(true);visibility(false);
    check(!bgm().length,'music zero stops player');
    sound.pause(true);music(30);check(!bgm().length,'battle pause holds');
    sound.pause(false);check(bgm().length===1&&bgm()[0].src.endsWith('172.oga'),'resume after pause');
    visibility(true);check(bgm()[0].paused,'hidden tab');
    toggle();visibility(false);sound.scene('clear');toggle();
    check(!bgm().length,'no belated jingle');
   },web);
   assert.deepEqual(errors,[]);
   await p.close();
   console.log((web?'Web Audio':'Local audio')+' mute, zero BGM, pause, scene changes and tab restoration OK');
  }
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
