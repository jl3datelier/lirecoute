(()=>{
const css=document.createElement('style');
css.textContent='#shelf{display:grid;grid-template-columns:repeat(auto-fill,minmax(6.5rem,1fr));gap:1.5rem .9rem;margin:1.25rem 0}.item{display:flex;flex-direction:column;border-bottom:8px solid var(--line);padding-bottom:.4rem;min-width:0}.cover{aspect-ratio:2/3;padding:0;overflow:hidden;border:0;border-radius:2px 6px 6px 2px}.cover img{width:100%;height:100%;object-fit:cover;display:block}.cover span{display:flex;height:100%;align-items:center;justify-content:center;padding:.5rem;color:#fff;font:1rem/1.25 Georgia,serif;overflow:hidden;overflow-wrap:anywhere}.item small{margin:.35rem 0;height:2.6em;line-height:1.3;overflow:hidden;overflow-wrap:anywhere}.item .del{font-size:.75rem;padding:.2rem}';
document.head.append(css);
const cache=new Map(),colors=['#7a2436','#1f4e5f','#3d4a2a','#4b3268','#7c4a14','#24396b'];
const str=(u,i,n)=>String.fromCharCode(...u.subarray(i,i+n));
const image=b=>new Blob([b],{type:b[0]===0x89?'image/png':'image/jpeg'});
async function mp3(f){
 const h=new Uint8Array(await f.slice(0,10).arrayBuffer());
 if(str(h,0,3)!=='ID3'||h[3]<3)return null;
 const safe=(u,i)=>u[i]<<21|u[i+1]<<14|u[i+2]<<7|u[i+3];
 const t=new Uint8Array(await f.slice(10,10+safe(h,6)).arrayBuffer()),v=new DataView(t.buffer);
 for(let o=0;o+10<t.length;){
  const n=h[3]===4?safe(t,o+4):v.getUint32(o+4);if(!n)break;
  if(str(t,o,4)==='APIC'){
   const d=t.subarray(o+10,o+10+n),enc=d[0];let i=d.indexOf(0,1)+2;
   if(enc===1||enc===2){while(i+1<d.length&&(d[i]||d[i+1]))i+=2;i+=2}else i=d.indexOf(0,i)+1;
   return image(d.slice(i));
  }
  o+=10+n;
 }
 return null;
}
async function mp4(f){
 const M=8e6;
 for(const part of [f.slice(0,M),f.slice(Math.max(0,f.size-M))]){
  const u=new Uint8Array(await part.arrayBuffer());
  for(let i=u.indexOf(99,4);i>=0&&i+20<u.length;i=u.indexOf(99,i+1)){
   if(str(u,i,4)!=='covr'||str(u,i+8,4)!=='data')continue;
   const n=new DataView(u.buffer).getUint32(i+4)-16;
   if(n>0&&i+20+n<=u.length)return image(u.slice(i+20,i+20+n));
  }
 }
 return null;
}
async function cover(k,f){
 if(!cache.has(k)){
  let b=null;
  try{b=/\.epub$/i.test(f.name)?await window.epubCover(f):/\.mp3$/i.test(f.name)?await mp3(f):await mp4(f)}catch(e){}
  cache.set(k,b&&URL.createObjectURL(b));
 }
 return cache.get(k);
}
let run=0,onlyFav=false;
const filter=document.createElement('button'),empty=document.createElement('p');
filter.textContent='Voir les favoris';filter.style.marginLeft='.5rem';
filter.onclick=()=>{onlyFav=!onlyFav;shelf()};
empty.textContent='Aucun favori. Touchez « ☆ Favori » sous un livre.';empty.hidden=true;
document.querySelector('label[for=files]').after(filter);
$('shelf').before(empty);
shelf=async function(){
 const mine=++run,keys=await tx('readonly',o=>o.getAllKeys()),books=await tx('readonly',o=>o.getAll());
 const items=await Promise.all(books.map(async(b,n)=>{
  const title=b[0].name.replace(/\.[^.]+$/,''),src=get('cover:'+keys[n])||await cover(keys[n],b[0]);
  const item=document.createElement('div'),o=document.createElement('button'),t=document.createElement('small'),d=document.createElement('button');
  item.className='item';o.className='cover';d.className='del';o.setAttribute('aria-label','Ouvrir '+title);
  const plain=()=>{const s=document.createElement('span');s.textContent=title;o.style.background=colors[[...title].reduce((x,c)=>x+c.charCodeAt(0),0)%colors.length];o.replaceChildren(s)};
  if(src){const im=new Image();im.alt='';im.onerror=plain;im.src=src;o.append(im)}else plain();
  o.onclick=()=>{openBook(b)};
  t.textContent=title;d.textContent='Retirer';
  d.onclick=async()=>{if(d.textContent==='Retirer'){d.textContent='Confirmer';return}await tx('readwrite',x=>x.delete(keys[n]));shelf()};
  const w=document.createElement('button');w.className='del';w.textContent='Couverture';w.onclick=()=>find(keys[n],title);
  const star=document.createElement('button'),fav=!!get('fav:'+keys[n]);
  star.className='del';star.textContent=fav?'★ Favori':'☆ Favori';star.setAttribute('aria-pressed',fav);
  star.onclick=async()=>{set('fav:'+keys[n],!fav);await shelf()};
  item.fav=fav;item.append(o,t,star,w,d);return item;
 }));
 if(mine!==run)return;
 items.sort((x,y)=>y.fav-x.fav);
 const shown=onlyFav?items.filter(x=>x.fav):items;
 filter.textContent=onlyFav?'Voir tous les livres':'Voir les favoris';
 $('shelf').replaceChildren(...shown);
 empty.hidden=!(onlyFav&&!shown.length);
};
shelf().catch(()=>{});
const dlg=document.createElement('dialog');
dlg.style.cssText='width:min(92vw,30rem);background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:12px';
dlg.innerHTML='<p style="margin-top:0">Titre et auteur</p><input id="q" style="width:100%;font:inherit;padding:.5rem" aria-label="Titre et auteur"><p class="row"><button id="qgo">Chercher</button><button id="qx">Fermer</button></p><small id="qm" role="status"></small><div id="qr" style="display:grid;grid-template-columns:repeat(3,1fr);gap:.5rem"></div>';
document.body.append(dlg);
let bookKey='',req=0;
function find(k,title){bookKey=k;req++;$('q').value=title.replace(/[_-]+/g,' ').replace(/^\d+\s*/,'');$('qr').replaceChildren();$('qm').textContent='';dlg.showModal()}
async function search(){
 const q=$('q').value.trim(),mine=++req;if(!q)return;
 $('qm').textContent='Recherche…';$('qr').replaceChildren();
 try{
  const r=await fetch('https://openlibrary.org/search.json?limit=20&fields=title,cover_i&q='+encodeURIComponent(q));
  if(!r.ok)throw Error();
  const found=(await r.json()).docs.filter(x=>x.cover_i).slice(0,9);
  if(mine!==req)return;
  $('qm').textContent=found.length?'Touchez la bonne couverture.':'Aucune couverture trouvée. Essayez le titre seul.';
  $('qr').replaceChildren(...found.map(x=>{
   const url='https://covers.openlibrary.org/b/id/'+x.cover_i+'-M.jpg',b=document.createElement('button'),im=new Image();
   b.style.padding='0';im.src=url;im.alt=x.title;im.style.cssText='width:100%;display:block';b.append(im);
   b.onclick=async()=>{
    let value=url;
    try{const blob=await(await fetch(url)).blob();value=await new Promise(ok=>{const f=new FileReader();f.onload=()=>ok(f.result);f.readAsDataURL(blob)})}catch(e){}
    set('cover:'+bookKey,value);dlg.close();shelf();
   };
   return b;
  }));
 }catch(e){if(mine===req)$('qm').textContent='Recherche impossible. Vérifiez la connexion internet.'}
}
$('qgo').onclick=search;$('qx').onclick=()=>dlg.close();
$('q').onkeydown=e=>{if(e.key==='Enter')search()};
const look=document.createElement('style');
look.textContent='#shelf{gap:1.25rem 0;grid-template-columns:repeat(auto-fill,minmax(7.5rem,1fr))}.item{border-bottom:0;padding:0}.cover{height:10rem;aspect-ratio:auto;margin:0 .6rem;box-shadow:3px 0 6px #0006}.item small{order:1;padding:0 .6rem;margin-top:.6rem}.cover+small+button{order:2}.item button.del{order:2;margin:.2rem .6rem 0}.cover::after{content:""}.item .cover{position:relative}.item::before{content:"";order:0;height:14px;margin-top:10rem;background:linear-gradient(#b98552,#70482a);box-shadow:0 5px 8px #0005}.item .cover{position:absolute;width:calc(100% - 1.2rem)}.item{position:relative}#shelf:empty{display:block}#shelf:empty::before{content:"Votre bibliothèque est vide. Touchez « Ouvrir un livre » pour poser le premier sur l’étagère.";display:block;padding:5rem 1rem 1rem;text-align:center;border-bottom:14px solid #94653d}body:not(.reading) .book,body:not(.reading) #list,body:not(.reading) #home,body.reading #shelf,body.reading label[for=files],body.reading main>p,body.reading main>button:not(#home){display:none}';
document.head.append(look);
const home=document.createElement('button'),resumeBtn=document.createElement('button');
home.id='home';home.textContent='← Bibliothèque';
resumeBtn.textContent='Revenir au livre en cours';resumeBtn.hidden=true;resumeBtn.style.marginLeft='.5rem';
document.querySelector('h1').after(home);filter.after(resumeBtn);
home.onclick=()=>{document.body.classList.remove('reading');resumeBtn.hidden=false;shelf()};
resumeBtn.onclick=()=>document.body.classList.add('reading');
const open0=openBook;
openBook=l=>{document.body.classList.add('reading');scrollTo(0,0);return open0(l)};
})();
