/* 타임박스 공통 코드. 기록은 이 브라우저의 localStorage에만 저장합니다. */
(function(){
  'use strict';
  const K={rec:'timebox_records_v1',act:'timebox_active_v1',cat:'timebox_cats_v1',rep:'timebox_repeat_v1',set:'timebox_settings_v1',week:'timebox_week_v1',theme:'timebox_theme'};
  const get=(k,d)=>{try{const r=localStorage.getItem(k);return r?JSON.parse(r):d}catch(e){return d}};
  const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){toast('저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.');return false}};
  const del=k=>{try{localStorage.removeItem(k)}catch(e){}};
  const pad=n=>String(n).padStart(2,'0');
  const day=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  const parse=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s||'');if(!m)return null;const d=new Date(+m[1],+m[2]-1,+m[3]);return day(d)===s?d:null};
  const add=(d,n)=>{const x=new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);return x};
  const monday=d=>add(d,-((d.getDay()+6)%7));
  const hm=m=>{m=Math.round(m);return m>=60?Math.floor(m/60)+'시간'+(m%60?' '+m%60+'분':''):m+'분'};
  const clock=ms=>{const d=new Date(ms);return pad(d.getHours())+':'+pad(d.getMinutes())};
  const at=m=>pad(Math.floor(m/60))+':'+pad(m%60);
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const uid=()=>Date.now()+Math.random().toString(16).slice(2);
  const $=(s,r)=>(r||document).querySelector(s), $$=(s,r)=>[...(r||document).querySelectorAll(s)];
  const color=c=>/^#[0-9a-f]{6}$/i.test(c)?c:'#6B7280';

  const CATS=[['focus','집중업무','#557876'],['task','과제/공부','#A3632B'],['run','러닝','#647638'],['insta','콘텐츠','#A45C8C'],['etc','기타','#6B7280']].map(c=>({id:c[0],label:c[1],color:c[2]}));
  const cats=()=>{const c=get(K.cat,null);return Array.isArray(c)&&c.length?c:CATS.map(x=>({...x}))};
  const cat=id=>{const c=cats().find(c=>c.id===id);return c?{...c,color:color(c.color)}:{id,label:'지운 분류',color:'#6B7280'}};
  const DEF={sound:true,vibrate:true,notify:false,end:'ask',rest:5,longRest:15,limit:240};
  const settings=()=>({...DEF,...get(K.set,{})});
  const setting=(k,v)=>{const s=get(K.set,{});s[k]=v;put(K.set,s)};

  const load=()=>{const a=get(K.rec,{});for(const k in a){const r=a[k];if(!r||typeof r!=='object'){delete a[k];continue}r.queue=Array.isArray(r.queue)?r.queue:[];r.done=Array.isArray(r.done)?r.done:[]}return a};
  const save=a=>{const o={};for(const k in a){const r=a[k];if(r.queue.length||r.done.length||(r.rep&&r.rep.length))o[k]=r}return put(K.rec,o)};
  const rec=(a,ds)=>a[ds]||(a[ds]={queue:[],done:[]});
  const dones=a=>Object.keys(a).sort().flatMap(ds=>a[ds].done.map(i=>({...i,date:ds})));
  const sum=(l,k)=>l.reduce((s,i)=>s+(+i[k]||0),0);

  /* 예상과 실제 */
  const norm=s=>String(s).toLowerCase().replace(/[\s\d.,!?~()·\-_/]+/g,'');
  const same=(list,name)=>{const n=norm(name);return n?list.filter(i=>norm(i.name)===n):[]};
  const ratio=l=>{const p=sum(l,'plannedMin');return p?sum(l,'actualMin')/p:0};
  const up5=m=>Math.max(5,Math.ceil(m/5)*5);
  const suggest=(list,name,catId,min)=>{
    const s=same(list,name).slice(-5);
    if(s.length){const avg=sum(s,'actualMin')/s.length;return{min:up5(avg),text:s.length>1?`지난 ${s.length}번은 평균 ${hm(avg)} 걸렸어요.`:`지난번에는 ${hm(avg)} 걸렸어요.`}}
    const c=list.filter(i=>i.cat===catId).slice(-20);
    if(name.trim()&&c.length>=5){const r=ratio(c);if(r>=1.15)return{min:up5(min*r),text:`'${cat(catId).label}'은 보통 예상보다 ${r.toFixed(1)}배 걸렸어요.`}}
    return null;
  };

  /* 기록이 없을 때 보여 주는 예시 */
  const sample=()=>{
    const a={},t=new Date(),N=[['focus','기획서 초안',50,68],['task','영어 단어',15,14],['task','기출 풀이',50,63],['etc','방 정리',15,18],['focus','메일 정리',25,22],['run','저녁 달리기',25,27]];
    for(let i=40;i>=0;i--){const d=add(t,-i);if((i*7)%5===3)continue;const n=1+(i*3)%4,r=rec(a,day(d));
      for(let j=0;j<n;j++){const x=N[(i+j*2)%N.length],s=new Date(d);s.setHours(9+j*3,(i*13)%50,0,0);r.done.push({id:'s'+i+'_'+j,name:x[1],cat:x[0],plannedMin:x[2],actualMin:x[3]+(i%4)-1,startTs:+s,endTs:+s+x[3]*6e4,note:''})}}
    return a;
  };
  const data=()=>{const a=load();return dones(a).length?{all:a,demo:false}:{all:sample(),demo:true}};
  const demoNote='<b>예시</b>아직 기록이 없어 견본을 보여 드려요. <a href="track.html">첫 박스를 끝내면</a> 내 기록으로 바뀝니다.';

  function toast(t){$$('.toast').forEach(e=>e.remove());const e=document.createElement('div');e.className='toast';e.setAttribute('role','status');e.textContent=t;document.body.append(e);setTimeout(()=>e.remove(),3600)}
  function bars(list,max){max=max||Math.max(1,...list.map(x=>x.v));return list.map(x=>`<div class="b"><span>${esc(x.label)}</span><span class="track"><i style="width:${x.v/max*100}%;background:${x.color}"></i></span><span>${x.text||hm(x.v)}</span></div>`).join('')}
  const byCat=l=>{const m={};l.forEach(i=>m[i.cat]=(m[i.cat]||0)+i.actualMin);return Object.keys(m).map(k=>({id:k,label:cat(k).label,color:cat(k).color,v:m[k]})).sort((a,b)=>b.v-a.v)};
  function download(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}

  window.TB={K,get,put,del,pad,day,parse,add,monday,hm,clock,at,esc,uid,$,$$,color,CATS,cats,cat,settings,setting,load,save,rec,dones,sum,norm,same,ratio,up5,suggest,data,demoNote,toast,bars,byCat,download};

  /* 화면 밝기 */
  const root=document.documentElement,tb=$('#theme');
  if(tb){const paint=()=>{const l=root.dataset.theme==='light';tb.textContent=l?'어둡게':'밝게';tb.setAttribute('aria-label',l?'어두운 화면으로 바꾸기':'밝은 화면으로 바꾸기')};paint();
    tb.onclick=()=>{const l=root.dataset.theme!=='light';l?root.dataset.theme='light':delete root.dataset.theme;try{localStorage.setItem(K.theme,l?'light':'dark')}catch(e){}paint()}}

  /* 시계 */
  const nc=$('#nowClock');if(nc){const t=()=>{const n=new Date();nc.textContent=pad(n.getHours())+':'+pad(n.getMinutes());$('#nowDate').textContent=`${n.getFullYear()}.${pad(n.getMonth()+1)}.${pad(n.getDate())}`};t();setInterval(t,1000)}

  /* 광고 안내: 광고 코드가 있는 페이지에서만 */
  const ck=$('#cookie');
  if(ck){let ok;try{ok=localStorage.getItem('timebox_ads_choice')}catch(e){}if(!ok)ck.hidden=false;
    $$('[data-ads]',ck).forEach(b=>b.onclick=()=>{try{localStorage.setItem('timebox_ads_choice',b.dataset.ads)}catch(e){}ck.hidden=true})}
  const pv=$('#adsChoice');
  if(pv){let v;try{v=localStorage.getItem('timebox_ads_choice')}catch(e){}pv.value=v||'';pv.onchange=()=>{try{pv.value?localStorage.setItem('timebox_ads_choice',pv.value):localStorage.removeItem('timebox_ads_choice')}catch(e){}toast('저장했어요. 다음에 여는 페이지부터 적용됩니다.')}}

  if('serviceWorker'in navigator)addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
})();
