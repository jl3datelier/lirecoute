(()=>{
const audioOpen=openBook,syn=window.speechSynthesis;
const box=document.createElement('section');box.className='book';box.hidden=true;
box.innerHTML='<p id="et" style="font:1.25rem Georgia,serif;margin-right:2.5rem"></p><select id="ech" aria-label="Chapitre" style="width:100%"></select><p id="ep" aria-live="off"></p><div class="row ctl"><button id="eb">Précédent</button><button id="eplay">Lire à voix haute</button><button id="ef">Suivant</button></div><label>Vitesse <select id="es"><option>0.8</option><option selected>1</option><option>1.2</option><option>1.5</option></select></label> <small id="em" role="status"></small>';
document.querySelector('.book').before(box);
const audioBox=box.nextElementSibling,list=$('list');
let ch=[],c=0,p=0,on=false,id='',turn=0;

async function unzip(file){
 const buf=await file.arrayBuffer(),v=new DataView(buf),dec=new TextDecoder();
 let e=buf.byteLength-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;
 if(e<0)throw Error('zip');
 const map={};let o=v.getUint32(e+16,true);
 for(let n=v.getUint16(e+10,true);n>0;n--){
  const method=v.getUint16(o+10,true),size=v.getUint32(o+20,true),nl=v.getUint16(o+28,true),loc=v.getUint32(o+42,true);
  map[dec.decode(new Uint8Array(buf,o+46,nl))]={method,size,loc};
  o+=46+nl+v.getUint16(o+30,true)+v.getUint16(o+32,true);
 }
 return async(name,raw)=>{
  const f=map[name];if(!f)return null;
  const start=f.loc+30+v.getUint16(f.loc+26,true)+v.getUint16(f.loc+28,true);
  const blob=new Blob([new Uint8Array(buf,start,f.size)]);
  const r=new Response(f.method?blob.stream().pipeThrough(new DecompressionStream('deflate-raw')):blob);
  return raw?r.blob():r.text();
 };
}
window.epubCover=async file=>{
 const get=await unzip(file);
 const path=xml(await get('META-INF/container.xml')).getElementsByTagNameNS('*','rootfile')[0].getAttribute('full-path');
 const d=xml(await get(path)),all=[...d.getElementsByTagNameNS('*','item')];
 const id=[...d.getElementsByTagNameNS('*','meta')].find(m=>m.getAttribute('name')==='cover')?.getAttribute('content');
 const it=all.find(i=>(i.getAttribute('properties')||'').includes('cover-image'))||all.find(i=>i.getAttribute('id')===id)||all.find(i=>/^image/.test(i.getAttribute('media-type'))&&/cover|couv/i.test(i.getAttribute('href')));
 if(!it)return null;
 const b=await get(decodeURIComponent(new URL(it.getAttribute('href'),'http://x/'+path).pathname.slice(1)),true);
 return b&&new Blob([b],{type:it.getAttribute('media-type')});
};
const xml=t=>new DOMParser().parseFromString(t,'application/xml');
const tags=(d,n)=>[...d.getElementsByTagNameNS('*',n)];
function pieces(t){
 const out=[];let cur='';
 for(const w of t.replace(/\s+/g,' ').trim().split(' ')){
  cur+=(cur?' ':'')+w;
  if(cur.length>220||(cur.length>80&&/[.!?…»]$/.test(w))){out.push(cur);cur=''}
 }
 if(cur)out.push(cur);return out;
}
async function read(file){
 const get=await unzip(file);
 const path=tags(xml(await get('META-INF/container.xml')),'rootfile')[0].getAttribute('full-path');
 const opf=xml(await get(path)),items={};
 tags(opf,'item').forEach(i=>items[i.getAttribute('id')]=i.getAttribute('href'));
 const chapters=[];
 for(const r of tags(opf,'itemref')){
  const href=items[r.getAttribute('idref')];if(!href)continue;
  const full=decodeURIComponent(new URL(href,'http://x/'+path).pathname.slice(1));
  const html=await get(full);if(!html)continue;
  const d=new DOMParser().parseFromString(html,'text/html');
  d.querySelectorAll('script,style').forEach(x=>x.remove());
  d.querySelectorAll('p,div,h1,h2,h3,h4,li,br').forEach(x=>x.append(' '));
  const parts=pieces(d.body.textContent);
  if(parts.length)chapters.push({name:(d.querySelector('h1,h2,h3')?.textContent.trim()||'Partie '+(chapters.length+1)).slice(0,60),parts});
 }
 if(!chapters.length)throw Error('vide');
 return{title:tags(opf,'title')[0]?.textContent||file.name,lang:tags(opf,'language')[0]?.textContent||'fr',chapters};
}
let lang='fr';
function show(){$('ech').value=c;$('ep').textContent=ch[c].parts[p];set(id,{c,p})}
function stop(){on=false;turn++;syn&&syn.cancel();$('eplay').textContent='Lire à voix haute'}
function speak(){
 if(!syn){$('em').textContent='Ce navigateur n’a pas de voix de synthèse.';return}
 syn.cancel();const mine=++turn;on=true;$('eplay').textContent='Pause';$('em').textContent='';show();
 const u=new SpeechSynthesisUtterance(ch[c].parts[p]);u.lang=lang;u.rate=+$('es').value;
 u.onend=()=>{if(mine===turn&&on){if(step(1))speak();else stop()}};
 u.onerror=()=>{if(mine===turn){stop();$('em').textContent='La voix n’a pas démarré. Vérifiez la synthèse vocale dans les réglages Android.'}};
 syn.speak(u);
}
function step(d){
 if(p+d>=0&&p+d<ch[c].parts.length)p+=d;
 else if(d>0&&c<ch.length-1){c++;p=0}
 else if(d<0&&c>0){c--;p=ch[c].parts.length-1}
 else return false;
 return true;
}
const move=d=>{if(!step(d))return;on?speak():show()};
$('eplay').onclick=()=>on?stop():speak();
$('eb').onclick=()=>move(-1);$('ef').onclick=()=>move(1);
$('ech').onchange=e=>{c=+e.target.value;p=0;on?speak():show()};
$('es').onchange=()=>{if(on)speak()};
addEventListener('pagehide',stop);

openBook=async function(l){
 const f=l[0];stop();
 if(!/\.epub$/i.test(f.name)){box.hidden=true;audioBox.hidden=list.hidden=false;audioOpen(l);return}
 a.pause();files=[f];key='epub:'+f.name+':'+f.size;ready=false;
 box.hidden=false;audioBox.hidden=list.hidden=true;$('et').textContent='Ouverture…';ch=[];
 try{
  const b=await read(f);ch=b.chapters;lang=b.lang;id=key;$('et').textContent=b.title;
  $('ech').replaceChildren(...ch.map((x,n)=>new Option(x.name,n)));
  const s=get(id);c=s&&ch[s.c]?s.c:0;p=s&&ch[c].parts[s.p]?s.p:0;show();$('em').textContent='';
 }catch(x){$('et').textContent='Impossible d’ouvrir cet EPUB';$('ep').textContent='Il est peut-être protégé ou abîmé.'}
};
})();
