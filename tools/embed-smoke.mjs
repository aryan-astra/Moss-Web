// Host a consumer page on its own loopback origin and load the deployed module.
import assert from 'node:assert/strict';
import http from 'node:http';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';

const {chromium, firefox, webkit} = createRequire(import.meta.url)('playwright');
const {dependencies} = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)));
const site = new URL(process.argv[2] || 'https://getmoss.pages.dev/');
const prefix = new URL('/v' + dependencies.getmoss + '/', site);
const assets = new URL('moss-pet.js',prefix);
const html = `<!doctype html><html><head><meta charset="utf-8"><title>Customer page</title></head>
<body><button id="target">Press</button><div style="position:relative;width:500px;height:340px">
<moss-pet mode="local" eye-color="#99F4A2" ear-size="1.19" size="100" yarn sound></moss-pet></div>
<script>window.ready = []; addEventListener('moss-ready',ev=>window.ready.push(ev.detail.pet));</script>
<script type="module" src="${assets}"></script></body></html>`;
const server = http.createServer((req,res)=>{
  if(req.url!=='/')return res.writeHead(204).end();
  res.writeHead(200,{'Content-Type':'text/html'}); res.end(html);
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try{
    for(const engine of [chromium,firefox,webkit]){
      const browser=await engine.launch();
      try{
        const page=await browser.newPage({viewport:{width:760,height:550},deviceScaleFactor:2});
        const errors=[];
        page.on('pageerror',e=>errors.push(e.message));
        page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
        await page.goto('http://127.0.0.1:'+server.address().port+'/');
        await page.waitForFunction(()=>window.ready.length>0);
        assert.deepEqual(await page.evaluate(()=>[...window.ready]),['midnight']);
        const pet = page.locator('moss-pet');
        const runtime=await pet.evaluate(el=>({eye:el.look.eyeColor,ear:el.look.earSize,
            pixels:el.shadowRoot.querySelector('canvas').width}));
        assert.equal(runtime.eye,'#99f4a2');assert.equal(runtime.ear,1.19);assert.ok(runtime.pixels>=200);
        await page.click('#target');
        await pet.evaluate(el=>{el.play('speak');el.toss();});
        await page.waitForFunction(() => document.querySelector('moss-pet').shadowRoot.querySelector('canvas').width >= 200);
        const body=await pet.evaluate(async (el,src)=>{
          el.pause();el.removeAttribute('sound');
          const {petNames,petGroups,petLabels}=await import(src);
          const canvas=el.shadowRoot.querySelector('canvas');
          let seen=0;
          for(const variant of ['original','anime']){
              el.setAttribute('variant',variant);
              for(const id of petNames){
                  el.setAttribute('pet',id);
                  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
                  if(!canvas.hidden && canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some(n=>n>0))seen++;
              }
          }
          el.look = null;
          return {names:Object.keys(petLabels).length,seen,groups:Object.keys(petGroups).length,reset:el.look.earSize};
        },assets.href);
        assert.deepEqual(body,{names:40,seen:80,groups:5,reset:1});
        const audio=await page.evaluate(async url=>{const r=await fetch(url);return [r.status,(await r.arrayBuffer()).byteLength]},new URL('sounds/duck.mp3',prefix).href);
        assert.equal(audio[0],200);assert.ok(audio[1]>1000);
        assert.deepEqual(errors,[]);
        console.log(engine.name(),'independent origin, default, settings, 80 frames, voice fetch OK');
      } finally {await browser.close()}
    }
  } finally {server.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
