// まいにちぽけっと 家族の同期（GitHub の非公開リポジトリに 1ファイルで保存）
// 端末ごとに「管理」で入れた リポジトリ名とアクセストークンが あるときだけ同期する。
window.homeSync=async()=>{
 window.homeSyncError='';
 let c=null;try{c=JSON.parse(localStorage.getItem('dekitakana-gh')||'null')}catch(e){}
 if(!c||!c.repo||!c.token)return null;
 const API='https://api.github.com/repos/'+c.repo,F='mainichi-pocket-data.json';
 const gh=(path,opt={})=>fetch(API+path,{cache:'no-store',...opt,headers:{Authorization:'Bearer '+c.token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'}});
 const info=await gh('');
 if(info.status===401){window.homeSyncError='auth';return null}
 if(info.status===403||info.status===404){window.homeSyncError='repo';return null}
 if(!info.ok)throw new Error('github '+info.status);
 if(!(await info.json()).private){window.homeSyncError='public';return null}
 const enc=t=>{const b=new TextEncoder().encode(t);let x='';for(let i=0;i<b.length;i+=0x8000)x+=String.fromCharCode.apply(null,b.subarray(i,i+0x8000));return btoa(x)};
 const dec=t=>new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\s/g,'')),ch=>ch.charCodeAt(0)));
 let docs={},sha=null;
 async function load(){
  const r=await gh('/contents/'+F);
  if(r.status===404){docs={};sha=null;return}
  if(!r.ok)throw new Error('load '+r.status);
  const j=await r.json();sha=j.sha;let t=j.content;
  if(!t){const b=await gh('/git/blobs/'+j.sha);if(!b.ok)throw new Error('blob '+b.status);t=(await b.json()).content}
  docs=(t&&JSON.parse(dec(t)).docs)||{}}
 await load();
 // 同じ日の記録は 端末どうしで 合わせる（消したものは 画面側で tomb により除く）
 function apply(next,o){
  if(o.del){delete next[o.p];return}
  const old=next[o.p];
  if(old&&o.p.startsWith('days/')){const m=new Map((old.sessions||[]).map(x=>[x.id,x]));(o.d.sessions||[]).forEach(x=>m.set(x.id,x));next[o.p]={...o.d,sessions:[...m.values()].sort((a,b)=>(a.start||0)-(b.start||0))};return}
  if(old&&o.p==='meta/state'){next[o.p]={...o.d,tomb:{...(old.tomb||{}),...(o.d.tomb||{})},sleep:{...(old.sleep||{}),...(o.d.sleep||{})}};return}
  next[o.p]=o.d}
 let q=[],timer=null,busy=false;
 const schedule=()=>{clearTimeout(timer);timer=setTimeout(commit,2000)};
 async function commit(){
  if(busy){schedule();return}busy=true;const batch=q;q=[];
  try{
   for(let tries=0;;tries++){
    const next={...docs};batch.forEach(o=>apply(next,o));
    const body={message:'まいにちぽけっと 記録',content:enc(JSON.stringify({app:'dekitakana',ver:1,docs:next}))};if(sha)body.sha=sha;
    const r=await gh('/contents/'+F,{method:'PUT',body:JSON.stringify(body)});
    if(r.ok){sha=(await r.json()).content.sha;docs=next;batch.forEach(o=>o.ok());break}
    if((r.status===409||r.status===422)&&tries<4){await new Promise(z=>setTimeout(z,800*(tries+1)));await load();continue}
    throw new Error('save '+r.status)}
  }catch(e){batch.forEach(o=>o.ng(e))}
  finally{busy=false}}
 const op=(p,d,del)=>new Promise((ok,ng)=>{q.push({p,d:d==null?null:JSON.parse(JSON.stringify(d)),del,ok,ng});schedule()});
 const doc=p=>({get:async()=>({exists:p in docs,data:()=>docs[p]}),set:d=>op(p,d,false),delete:()=>op(p,null,true)});
 const collection=p=>({get:async()=>({docs:Object.keys(docs).filter(k=>k.startsWith(p+'/')&&!k.slice(p.length+1).includes('/')).map(k=>({id:k.slice(p.length+1),data:()=>docs[k]})),metadata:{fromCache:false}})});
 return {db:{doc,collection},base:''};
};
