(function(){
  'use strict';
  const T=TB,{$,$$,esc,hm,day}=T;
  let all=T.load(), view=T.parse(new URLSearchParams(location.search).get('date'))||new Date();
  let act=T.get(T.K.act,null), calM=null, panelKey='', small=false, ctx=null, lock=null;
  const today=()=>day(new Date()), R=ds=>T.rec(all,ds), save=()=>T.save(all);
  const isToday=()=>day(view)===today();

  /* ---------- 창 ---------- */
  const dlg=$('#dlg');
  function modal(html,onOk){
    return new Promise(res=>{dlg.innerHTML=`<form method="dialog">${html}</form>`;let out=null;
      dlg.onclose=()=>res(out);
      $('form',dlg).onsubmit=e=>{const v=e.submitter?e.submitter.value:'ok';if(v==='no'){out=null;return}const r=onOk?onOk(v):v;if(r===false){e.preventDefault();return}out=r};
      dlg.showModal()});
  }
  const confirmBox=(h,p,ok)=>modal(`<h2>${esc(h)}</h2><p class="muted">${esc(p)}</p><div class="row"><button class="btn" value="no">아니요</button><button class="btn red" value="ok">${esc(ok)}</button></div>`);
  const catOpts=sel=>T.cats().filter(c=>!c.off||c.id===sel).map(c=>`<option value="${esc(c.id)}"${c.id===sel?' selected':''}>${esc(c.label)}</option>`).join('');

  /* ---------- 새 박스 ---------- */
  const F={name:$('#taskName'),cat:$('#taskCat'),min:$('#taskMin'),at:$('#taskAt'),rep:$('#taskRep')};
  const minOf=()=>Math.min(600,Math.max(1,parseInt(F.min.value,10)||25));
  const setMin=m=>{F.min.value=m;paintMin()};
  function paintMin(){$$('.presets button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.min===String(F.min.value))));$('#goMin').textContent=minOf()}
  $('.presets').onclick=e=>{const b=e.target.closest('button');if(b){setMin(b.dataset.min);hint()}};
  F.min.oninput=()=>{paintMin();hint()};F.name.oninput=hint;F.cat.onchange=hint;
  function hint(){const h=$('#hint'),s=T.suggest(T.dones(all),F.name.value,F.cat.value,minOf());
    if(!s||s.min===minOf()){h.hidden=true;return}
    h.hidden=false;h.innerHTML=`<span>${esc(s.text)}</span><button type="button" class="btn sm">${s.min}분으로 잡기</button>`;$('button',h).onclick=()=>{setMin(s.min);h.hidden=true}}
  function chips(){const seen=new Set(),mine=T.dones(all).reverse().filter(i=>{const n=T.norm(i.name);if(!n||seen.has(n))return false;seen.add(n);return true}).slice(0,5);
    const l=mine.length?mine.map(i=>[i.name,i.cat,i.plannedMin]):[['책 읽기','etc',25],['방 정리','etc',15],['영어 단어','task',15],['메일 정리','focus',15],['과제 초안','task',50]];
    $('#chipLab').textContent=mine.length?'최근에 한 일':'예시를 눌러 보세요';
    $('#chips').innerHTML=l.map((x,i)=>`<button type="button" data-i="${i}">${esc(x[0])}</button>`).join('');
    $('#chips').onclick=e=>{const b=e.target.closest('button');if(!b)return;const x=l[b.dataset.i];F.name.value=x[0];if(T.cats().some(c=>c.id===x[1]&&!c.off))F.cat.value=x[1];setMin(x[2]);hint()}}
  function readForm(){
    const name=F.name.value.trim();if(!name){F.name.focus();T.toast('할 일을 먼저 적어 주세요.');return null}
    const it={id:T.uid(),name,cat:F.cat.value,plannedMin:minOf()};if(F.at.value)it.at=toMin(F.at.value);
    if(F.rep.value){const reps=T.get(T.K.rep,[]),w=view.getDay(),days={all:[0,1,2,3,4,5,6],wd:[1,2,3,4,5],we:[0,6],one:[w]}[F.rep.value];
      const r={id:T.uid(),name,cat:it.cat,plannedMin:it.plannedMin,days,from:day(view)};if(it.at!=null)r.at=it.at;reps.push(r);T.put(T.K.rep,reps);
      it.rep=r.id;const d=R(day(view));(d.rep=d.rep||[]).push(r.id)}
    return it}
  const toMin=s=>{const p=s.split(':');return p[0]*60+ +p[1]};
  function clearForm(){F.name.value='';F.at.value='';F.rep.value='';$('#hint').hidden=true}
  $('#addForm').onsubmit=e=>{e.preventDefault();const it=readForm();if(!it)return;R(day(view)).queue.push(it);save();clearForm();render();T.toast('목록에 넣었어요.')};
  $('#goBtn').onclick=async()=>{if(!F.name.value.trim()){readForm();return}unlock();if(!await canStart())return;const it=readForm();if(!it)return;save();clearForm();begin(it)};

  /* ---------- 반복 ---------- */
  function fillRepeat(){const ds=day(view);if(ds<today())return;let n=0;
    T.get(T.K.rep,[]).forEach(r=>{if(ds<r.from||!r.days.includes(view.getDay()))return;const d=R(ds);d.rep=d.rep||[];if(d.rep.includes(r.id))return;
      d.rep.push(r.id);const it={id:T.uid(),name:r.name,cat:r.cat,plannedMin:r.plannedMin,rep:r.id};if(r.at!=null)it.at=r.at;d.queue.push(it);n++});
    if(n)save()}

  /* ---------- 못 한 일 ---------- */
  function carry(){const el=$('#carry');el.hidden=true;if(!isToday()||T.settings().carry===today())return;
    const list=[];for(let i=1;i<=14;i++){const ds=day(T.add(new Date(),-i));if(all[ds])all[ds].queue.forEach(q=>{if(!q.rep)list.push([ds,q])})}
    if(!list.length)return;el.hidden=false;
    el.innerHTML=`<span>지난 날에 못 한 박스가 <b>${list.length}개</b> 있어요. ${esc(list.slice(0,2).map(x=>x[1].name).join(', '))}${list.length>2?' 외':''}</span><span class="row"><button class="btn sm" data-y>오늘로 가져오기</button><button class="btn txt sm" data-n>그대로 두기</button></span>`;
    $('[data-y]',el).onclick=()=>{list.forEach(([ds,q])=>{all[ds].queue=all[ds].queue.filter(x=>x!==q);delete q.at;R(today()).queue.push(q)});save();render()};
    $('[data-n]',el).onclick=()=>{T.setting('carry',today());el.hidden=true}}

  /* ---------- 대기 목록 ---------- */
  function renderQueue(){
    const q=R(day(view)).queue,l=$('#queueList');q.sort((a,b)=>(a.at==null?1e4:a.at)-(b.at==null?1e4:b.at));
    l.innerHTML=q.length?q.map(i=>{const c=T.cat(i.cat);return `<li class="item"><div><div class="nm"><i class="dot" style="background:${c.color}"></i>${esc(i.name)}</div><div class="mt">${i.at!=null?T.at(i.at)+' 시작 · ':''}${esc(c.label)} · ${hm(i.plannedMin)}${i.rep?' · 반복':''}</div></div>
      <div class="acts"><button class="btn sm ink" data-go="${esc(i.id)}">시작</button><button class="btn sm" data-ed="${esc(i.id)}" aria-label="${esc(i.name)} 수정">수정</button><button class="btn sm" data-mv="${esc(i.id)}" aria-label="${esc(i.name)} 다음 날로 옮기기">내일로</button></div></li>`}).join(''):'<li class="empty">기다리는 박스가 없어요. 위에서 하나 만들어 보세요.</li>';
    const plan=T.sum(q,'plannedMin'),done=T.sum(R(day(view)).done,'actualMin'),lim=T.settings().limit,tot=plan+done,m=$('#load');
    m.hidden=!q.length;
    m.innerHTML=`<div class="load"><span>${done?`한 일 ${hm(done)} + `:''}남은 계획 ${hm(plan)}${done?` = <b>${hm(tot)}</b>`:''}</span><span class="${tot>lim?'over':''}">${tot>lim?`하루 기준보다 ${hm(tot-lim)} 많아요. 하나를 내일로 옮겨 보세요.`:`하루 기준 ${hm(lim)}`}</span></div><div class="meter${tot>lim?' full':''}"><i style="width:${Math.min(100,tot/lim*100)}%"></i></div>`}
  $('#queueList').onclick=async e=>{const b=e.target.closest('button');if(!b)return;const d=R(day(view)),id=b.dataset.go||b.dataset.ed||b.dataset.mv,i=d.queue.find(x=>x.id===id);if(!i)return;
    if(b.dataset.go){unlock();if(!await canStart())return;d.queue=d.queue.filter(x=>x!==i);save();begin(i)}
    else if(b.dataset.mv){d.queue=d.queue.filter(x=>x!==i);const n={...i};delete n.at;delete n.rep;R(day(T.add(view,1))).queue.push(n);save();render();T.toast('다음 날 목록으로 옮겼어요.')}
    else{const r=await modal(`<h2>박스 수정</h2><div class="form"><div><label for="eN">할 일</label><input type="text" id="eN" value="${esc(i.name)}"></div><div class="grid2"><div><label for="eC">분류</label><select id="eC">${catOpts(i.cat)}</select></div><div><label for="eM">시간(분)</label><input type="number" id="eM" min="1" max="600" value="${i.plannedMin}"></div></div><div><label for="eA">시작 시각 (비워도 돼요)</label><input type="time" id="eA" value="${i.at!=null?T.at(i.at):''}"></div></div><div class="row"><button class="btn txt" value="del">삭제</button><button class="btn" value="no">닫기</button><button class="btn red" value="ok">저장</button></div>`,
      v=>{if(v==='del')return'del';const n=$('#eN').value.trim();if(!n)return false;i.name=n;i.cat=$('#eC').value;i.plannedMin=Math.min(600,Math.max(1,+$('#eM').value||25));$('#eA').value?i.at=toMin($('#eA').value):delete i.at;return'ok'});
      if(r==='del')d.queue=d.queue.filter(x=>x!==i);if(r){save();render()}}};

  /* ---------- 소리와 알림 ---------- */
  function unlock(){try{ctx=ctx||new(window.AudioContext||window.webkitAudioContext)();if(ctx.state==='suspended')ctx.resume()}catch(e){}}
  function ring(rest){const s=T.settings();
    if(s.sound&&ctx)try{(rest?[523,659]:[659,784,988]).forEach((f,i)=>[0,1].forEach(k=>{const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+i*.22+k*1.1;o.frequency.value=f;o.type='sine';g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.35,t+.03);g.gain.exponentialRampToValueAtTime(.0001,t+.5);o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+.55)}))}catch(e){}
    if(s.vibrate&&navigator.vibrate)navigator.vibrate([300,120,300])}
  function notify(title,body){if(!T.settings().notify||!('Notification'in window)||Notification.permission!=='granted')return;
    const o={body,icon:'/icon-192.png',tag:'timebox'};
    if(navigator.serviceWorker&&navigator.serviceWorker.controller)navigator.serviceWorker.ready.then(r=>r.showNotification(title,o)).catch(()=>{});else try{new Notification(title,o)}catch(e){}}
  async function wake(on){try{if(on&&T.settings().wake!==false&&navigator.wakeLock&&!document.hidden)lock=await navigator.wakeLock.request('screen');else if(!on&&lock){lock.release();lock=null}}catch(e){}}
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&act&&!act.pauseStartedAt)wake(true)});

  /* ---------- 타이머 ---------- */
  const el=a=>Math.max(0,Math.floor((Date.now()-a.startTs-a.pausedAccumMs-(a.pauseStartedAt?Date.now()-a.pauseStartedAt:0))/1000));
  const saveAct=()=>act?T.put(T.K.act,act):T.del(T.K.act);
  async function canStart(){if(!act)return true;if(act.kind==='break'){stop();return true}
    if(!await confirmBox('이미 진행 중인 박스가 있어요','지금 박스는 목록으로 돌려놓고 새로 시작할까요? 지금까지 잰 시간은 기록되지 않아요.','새로 시작'))return false;giveBack();return true}
  function begin(i,set){act={kind:'box',id:i.id,name:i.name,cat:i.cat,plannedMin:i.plannedMin,startTs:Date.now(),totalSec:i.plannedMin*60,pausedAccumMs:0,pauseStartedAt:null,set:set||1};if(i.rep)act.rep=i.rep;saveAct();small=false;panelKey='';wake(true);render();tick();$('#focus').focus()}
  function rest(min,next){act={kind:'break',name:'쉬는 시간',plannedMin:min,startTs:Date.now(),totalSec:min*60,pausedAccumMs:0,pauseStartedAt:null,next:next||null};saveAct();panelKey='';tick()}
  function stop(){act=null;saveAct();panelKey='';wake(false);document.title=TITLE;$('#focus').hidden=true;$('#mini').hidden=true;render()}
  function giveBack(){const i={id:act.id,name:act.name,cat:act.cat,plannedMin:act.plannedMin};if(act.rep)i.rep=act.rep;R(today()).queue.unshift(i);save();stop()}
  const TITLE=document.title;

  function record(min,endTs){const a=act,ds=day(new Date(a.startTs));min=Math.max(1,Math.round(min));
    all=T.load();R(ds).done.push({id:a.id,name:a.name,cat:a.cat,plannedMin:a.plannedMin,actualMin:min,autoExtraMin:Math.max(0,min-a.plannedMin),autoConfirmed:true,startTs:a.startTs,endTs:endTs||Date.now(),note:''});save();stamp(min);return a}
  function stamp(min){$$('.stamp').forEach(x=>x.remove());const e=document.createElement('div');e.className='stamp';e.innerHTML=`<div>완료<small>${esc(hm(min))}</small></div>`;document.body.append(e);setTimeout(()=>e.remove(),1300);if(T.settings().vibrate&&navigator.vibrate)navigator.vibrate(60)}
  const restMin=()=>{const s=T.settings(),n=R(today()).done.length;return s.rest?(n&&n%4===0?s.longRest:s.rest):0};
  function finish(min,endTs){const a=record(min,endTs);const n=R(today()).queue[0],r=restMin();
    act=null;saveAct();document.title=TITLE;wake(false);render();
    const f=$('#focus');f.hidden=false;f.className='focus';$('#mini').hidden=true;panelKey='done';
    f.innerHTML=`<div class="ask"><h2><span class="seal">완료</span>${esc(a.name)}</h2><p>${esc(diffText(a.plannedMin,Math.max(1,Math.round(min))))}</p>${r?`<button class="btn red" data-a="rest">${r}분 쉬기</button>`:''}${n?`<button class="btn" data-a="next">다음 박스 시작: ${esc(n.name)} ${hm(n.plannedMin)}</button>`:''}<button class="btn" data-a="close">기록 보기</button></div>`;
    f.onclick=e=>{const b=e.target.closest('[data-a]');if(!b)return;const k=b.dataset.a;
      if(k==='rest')rest(r);else if(k==='next'){const d=R(today()),i=d.queue.find(x=>x.id===n.id);if(!i)return stop();d.queue=d.queue.filter(x=>x!==i);save();begin(i)}else{stop();$('#logPanel').scrollIntoView()}};$('.ask .btn',f).focus()}
  const diffText=(p,a)=>a===p?`계획한 ${hm(p)}에 딱 맞췄어요.`:a>p?`계획 ${hm(p)}, 실제 ${hm(a)}. ${hm(a-p)} 더 걸렸어요.`:`계획 ${hm(p)}, 실제 ${hm(a)}. ${hm(p-a)} 일찍 끝났어요.`;

  function tick(){
    if(!act)return;
    const a=act,e=el(a),left=a.totalSec-e,box=a.kind!=='break',s=T.settings();
    if(left<=0&&!a.rang){a.rang=true;saveAct();const late=-left;
      if(late<90){ring(!box);notify(box?`${a.name}, 시간이 다 됐어요`:'쉬는 시간이 끝났어요',box?'마칠지 더 할지 골라 주세요.':'다음 박스를 시작해 볼까요?');
        if(box&&s.end==='loop'){const set=a.set||1;record(a.totalSec/60);rest(set%4===0?s.longRest:s.rest||5,{name:a.name,cat:a.cat,plannedMin:a.plannedMin,set:set+1});render();return}
        if(!box&&a.next){const n=a.next;begin({id:T.uid(),name:n.name,cat:n.cat,plannedMin:n.plannedMin},n.set);return}}}
    const over=left<0,sec=Math.abs(left),h=Math.floor(sec/3600),txt=(over?'+':'')+(h?h+':':'')+T.pad(Math.floor(sec/60)%60)+':'+T.pad(sec%60);
    document.title=(a.pauseStartedAt?'멈춤 ':'')+txt+' '+a.name;
    const state=over&&!box?'restEnd':over&&sec>=3600?'forgot':over&&s.end!=='flow'?'ask':'run',key=[a.id||a.startTs,state,!!a.pauseStartedAt,over&&sec>=60&&state==='ask',small].join('|');
    if(key!==panelKey){panelKey=key;paint(state)}
    const t=$('#dialTime');if(t){t.textContent=txt;t.className=txt.length>6?'long':''}const p=$('#dialP');if(p)p.style.strokeDashoffset=over?0:439.8*(1-Math.max(0,left/a.totalSec));
    const mt=$('#miniTime');if(mt)mt.textContent=txt;const nb=$('#nowOpt');if(nb)nb.textContent=hm(Math.max(1,Math.round(e/60)));
  }
  function paint(state){
    const a=act,f=$('#focus'),m=$('#mini'),box=a.kind!=='break',plan=Math.round(a.totalSec/60);
    m.hidden=!small;f.hidden=small;
    if(small){m.innerHTML=`<span><b id="miniTime"></b> ${esc(a.name)}</span><button class="btn sm">타이머 크게 보기</button>`;$('button',m).onclick=()=>{small=false;tick()};return}
    f.className='focus'+(box?'':' rest')+(state==='forgot'||state==='ask'?' late':'');
    let ask='';
    if(state==='ask')ask=`<div class="ask"><h2>정한 시간이 끝났어요</h2><p>상자는 여기서 닫는 게 기본이에요. 어떻게 할까요?</p><button class="btn red" data-a="end">마치기 (${hm(plan)}으로 기록)</button>${el(a)-a.totalSec>=60?'<button class="btn" data-a="now">지금까지 한 만큼 기록 (<span id="nowOpt"></span>)</button>':''}<button class="btn" data-a="more">10분 더 하기</button><button class="btn" data-a="new">25분 새 박스로 이어가기</button></div>`;
    else if(state==='forgot')ask=`<div class="ask"><h2>실제로 언제까지 했나요?</h2><p>정한 시간이 한 시간 넘게 지났어요. 타이머를 잊었다면 맞는 시간으로 기록해 두세요.</p><button class="btn red" data-a="end">정한 시간까지 (${hm(plan)})</button><button class="btn" data-a="now">지금까지 계속 했어요 (<span id="nowOpt"></span>)</button><div class="row" style="margin-top:12px;flex-wrap:nowrap"><label class="vh" for="endAt">끝낸 시각</label><input type="time" id="endAt" value="${T.clock(a.startTs+a.totalSec*1e3)}"><button class="btn" style="margin:0;white-space:nowrap" data-a="at">이 시각까지</button></div></div>`;
    else if(state==='restEnd'){const n=R(today()).queue[0];ask=`<div class="ask"><h2>쉬는 시간이 끝났어요</h2>${n?`<button class="btn red" data-a="next">다음 박스 시작: ${esc(n.name)} ${hm(n.plannedMin)}</button>`:'<p>다음에 할 일을 하나 골라 보세요.</p>'}<button class="btn" data-a="stop">쉬는 시간 닫기</button></div>`}
    const c=box?T.cat(a.cat):null;
    f.innerHTML=`<div class="nm">${esc(a.name)}</div><div class="dial"><svg viewBox="0 0 160 160" aria-hidden="true"><circle cx="80" cy="80" r="70"/><circle class="p" id="dialP" cx="80" cy="80" r="70" stroke-dasharray="439.8"/></svg><div role="timer"><b id="dialTime"></b><span class="mt">${a.pauseStartedAt?'멈춤':state==='run'?(el(a)>a.totalSec?'더 하는 중':'남음'):'지났어요'}</span></div></div>
      <div class="mt">${box?`${esc(c.label)} · 계획 ${hm(a.plannedMin)}${plan!==a.plannedMin?` · 늘려서 ${hm(plan)}`:''}`:'물을 마시거나 잠깐 걸어 보세요'}</div>${ask||`<div class="row">${box?'<button class="btn red big" data-a="stamp">지금 도장 찍기</button>':'<button class="btn red big" data-a="stop">그만 쉬기</button>'}<button class="btn big" data-a="pause">${a.pauseStartedAt?'다시 시작':'일시정지'}</button></div>`}
      <div class="row">${state==='run'||state==='ask'?'<button class="btn txt" data-a="small">화면 줄이기</button>':''}${box?'<button class="btn txt" data-a="cancel">취소하고 목록으로</button>':''}</div>`;
    f.onclick=act_;
  }
  async function act_(e){const b=e.target.closest('[data-a]');if(!b||!act)return;unlock();const a=act,sec=el(a),k=b.dataset.a;
    if(k==='stamp')finish(sec/60);
    else if(k==='end')finish(a.totalSec/60,a.startTs+a.pausedAccumMs+a.totalSec*1e3);
    else if(k==='now')finish(sec/60);
    else if(k==='at'){const v=$('#endAt').value;if(!v)return;const d=new Date();const p=toMin(v);d.setHours(Math.floor(p/60),p%60,59,0);if(d>Date.now()+6e4)d.setDate(d.getDate()-1);const m=Math.floor((d-a.startTs-a.pausedAccumMs)/6e4);if(m<1||+d<a.startTs){T.toast(`시작한 ${T.clock(a.startTs)} 뒤의 시각을 골라 주세요.`);return}finish(m,+d)}
    else if(k==='more'){a.totalSec=sec+600;a.rang=false;saveAct();tick()}
    else if(k==='new'){record(a.totalSec/60,a.startTs+a.pausedAccumMs+a.totalSec*1e3);begin({id:T.uid(),name:a.name,cat:a.cat,plannedMin:25})}
    else if(k==='pause'){if(a.pauseStartedAt){a.pausedAccumMs+=Date.now()-a.pauseStartedAt;a.pauseStartedAt=null;wake(true)}else{a.pauseStartedAt=Date.now();wake(false)}saveAct();tick()}
    else if(k==='small'){small=true;tick()}
    else if(k==='next'){const n=R(today()).queue.shift();save();n?begin(n):stop()}
    else if(k==='stop')stop();
    else if(k==='cancel'){if(await confirmBox('이 박스를 취소할까요?','잰 시간은 기록되지 않고, 할 일은 목록으로 돌아가요.','취소하기')&&act)giveBack()}}

  /* ---------- 오늘 시간표 ---------- */
  const W=64;
  function lanes(l){const end=[];l.sort((a,b)=>a.s-b.s).forEach(x=>{let i=end.findIndex(e=>e<=x.s);if(i<0)i=end.length;end[i]=x.e;x.l=i});return Math.max(1,end.length)}
  function renderTL(){
    const ds=day(view),base=+new Date(view.getFullYear(),view.getMonth(),view.getDate()),D=1440,prev=all[day(T.add(view,-1))];
    const done=[...(prev?prev.done:[]),...R(ds).done].map(i=>{const s=(i.startTs-base)/6e4;return{i,s,e:s+i.actualMin}}).filter(x=>x.e>0&&x.s<D).map(x=>({...x,s:Math.max(0,x.s),e:Math.min(D,x.e)}));
    const plan=R(ds).queue.filter(i=>i.at!=null).map(i=>({i,s:i.at,e:Math.min(D,i.at+i.plannedMin)}));
    const lo=Math.floor(Math.min(360,...done.map(x=>x.s),...plan.map(x=>x.s))/60),np=lanes(plan),nd=lanes(done),x=m=>(m-lo*60)/60*W,y0=26,yd=y0+np*34+8,H=yd+nd*34+4;
    let h='';for(let i=lo;i<24;i++)h+=`<div class="tl-h" style="left:${(i-lo)*W}px">${T.pad(i)}</div>`;
    const blk=(o,p)=>{const c=T.cat(o.i.cat).color;return `<button class="tl-b${p?' plan':''}" style="left:${x(o.s)}px;width:${Math.max(8,(o.e-o.s)/60*W-1)}px;top:${(p?y0:yd)+o.l*34}px;${p?'border-color':'background'}:${c}" data-${p?'q':'d'}="${esc(o.i.id)}" title="${esc(o.i.name)} · ${hm(p?o.i.plannedMin:o.i.actualMin)}" aria-label="${p?'계획':'한 일'} ${esc(o.i.name)}">${esc(o.i.name)}</button>`};
    h+=plan.map(o=>blk(o,1)).join('')+done.map(o=>blk(o)).join('');
    const now=(Date.now()-base)/6e4;if(ds===today())h+=`<div class="tl-now" style="left:${x(now)}px"></div>`;
    const t=$('#tl');t.innerHTML=`<div class="tl-in" style="width:${(24-lo)*W}px;height:${H}px">${h}</div>`;
    const first=Math.min(...done.map(o=>o.s),...plan.map(o=>o.s),ds===today()?now:1e4);t.scrollLeft=Math.max(0,x(first===1e4?540:first)-W);
    t.onclick=e=>{const b=e.target.closest('.tl-b');if(b){if(b.dataset.d){const k=[...(prev?prev.done:[]),...R(ds).done].find(i=>i.id===b.dataset.d);T.toast(`${k.name} · ${T.clock(k.startTs)}부터 ${hm(k.actualMin)}`)}else{const s=$$('[data-ed]').find(s=>s.dataset.ed===b.dataset.q);if(s)s.click()}return}
      const r=$('.tl-in',t).getBoundingClientRect();if(e.clientY-r.top>yd)return;const m=Math.min(1410,Math.floor(((e.clientX-r.left)/W*60+lo*60)/30)*30);F.at.value=T.at(m);$('#more').open=true;$('#newBox').scrollIntoView();F.name.focus({preventScroll:true});T.toast(`${T.at(m)}에 시작할 박스를 만들어요.`)}}

  /* ---------- 완료 기록 ---------- */
  function renderLog(){const l=$('#logList'),d=[...R(day(view)).done].sort((a,b)=>b.startTs-a.startTs);
    l.innerHTML=d.length?d.map(i=>{const x=i.actualMin-i.plannedMin;return `<li class="item"><div><div class="nm"><span class="seal" aria-hidden="true">완료</span>${esc(i.name)}</div><div class="mt">${T.clock(i.startTs)} 시작 · <i class="dot" style="background:${T.cat(i.cat).color};margin-right:4px"></i>${esc(T.cat(i.cat).label)}</div></div><div class="dur"><b>${hm(i.actualMin)}</b><br>${x>0?`<span class="over">계획보다 ${hm(x)} 더</span>`:x<0?`<span class="under">계획보다 ${hm(-x)} 덜</span>`:'계획대로'}<br><button class="btn sm" data-e="${esc(i.id)}" aria-label="${esc(i.name)} 기록 수정">수정</button></div><input class="note" data-n="${esc(i.id)}" value="${esc(i.note||'')}" placeholder="한 줄 메모 (선택)" aria-label="${esc(i.name)} 메모"></li>`}).join(''):'<li class="empty">아직 도장이 없어요. 첫 박스를 끝내면 여기에 남아요.</li>'}
  $('#logList').onchange=e=>{const n=e.target.dataset.n;if(!n)return;const i=R(day(view)).done.find(x=>x.id===n);if(i){i.note=e.target.value;save()}};
  $('#logList').onclick=e=>{const b=e.target.closest('[data-e]');if(b)editDone(R(day(view)).done.find(x=>x.id===b.dataset.e))};
  $('#addDone').onclick=()=>editDone(null);
  async function editDone(i){const nw=!i,ds=day(view),n=new Date();i=i||{id:T.uid(),name:'',cat:T.cats()[0].id,plannedMin:25,actualMin:25,startTs:isToday()?+n-25*6e4:+new Date(view.getFullYear(),view.getMonth(),view.getDate(),9),note:''};
    if(nw&&day(new Date(i.startTs))!==ds)i.startTs=+new Date(view.getFullYear(),view.getMonth(),view.getDate());
    let nd=null;const r=await modal(`<h2>${nw?'놓친 기록 넣기':'기록 수정'}</h2><div class="form"><div><label for="eN">한 일</label><input type="text" id="eN" value="${esc(i.name)}"></div><div class="grid2"><div><label for="eD">날짜</label><input type="date" id="eD" value="${ds}" max="${today()}"></div><div><label for="eS">시작 시각</label><input type="time" id="eS" value="${T.clock(i.startTs)}"></div><div><label for="eP">계획(분)</label><input type="number" id="eP" min="1" max="1440" value="${i.plannedMin}"></div><div><label for="eA">실제(분)</label><input type="number" id="eA" min="1" max="1440" value="${i.actualMin}"></div></div><div><label for="eC">분류</label><select id="eC">${catOpts(i.cat)}</select></div></div><div class="row">${nw?'':'<button class="btn txt" value="del">삭제</button>'}<button class="btn" value="no">닫기</button><button class="btn red" value="ok">저장</button></div>`,
      v=>{if(v==='del')return'del';const nm=$('#eN').value.trim(),dd=T.parse($('#eD').value),s=$('#eS').value;if(!nm||!dd||!s){T.toast('한 일, 날짜, 시각을 채워 주세요.');return false}
        const lim=x=>Math.min(1440,Math.max(1,Math.round(+x)||1));dd.setHours(0,toMin(s),0,0);nd=day(dd);Object.assign(i,{name:nm,cat:$('#eC').value,plannedMin:lim($('#eP').value),actualMin:lim($('#eA').value),startTs:+dd});i.endTs=i.startTs+i.actualMin*6e4;i.autoExtraMin=Math.max(0,i.actualMin-i.plannedMin);i.autoConfirmed=true;return'ok'});
    if(!r)return;if(r==='del'){if(!await confirmBox('이 기록을 지울까요?','지운 기록은 되돌릴 수 없어요.','지우기'))return;R(ds).done=R(ds).done.filter(x=>x!==i)}
    else{R(ds).done=R(ds).done.filter(x=>x!==i);R(nd).done.push(i)}save();render()}

  /* ---------- 집계·달력 ---------- */
  function renderStats(){const d=R(day(view)).done,a=T.sum(d,'actualMin'),x=a-T.sum(d,'plannedMin');$('#statCount').textContent=d.length;$('#statMin').textContent=hm(a);$('#statRate').textContent=!d.length?'-':x?(x>0?'+':'-')+hm(Math.abs(x)):'딱 맞음';$('#catBars').innerHTML=T.bars(T.byCat(d))}
  function renderCal(){calM=calM||new Date(view.getFullYear(),view.getMonth(),1);const y=calM.getFullYear(),m=calM.getMonth();$('#calLabel').textContent=`${y}년 ${m+1}월`;
    let h=[...'일월화수목금토'].map(x=>`<span>${x}</span>`).join('')+'<span></span>'.repeat(calM.getDay());
    for(let d=1,n=new Date(y,m+1,0).getDate();d<=n;d++){const ds=day(new Date(y,m,d)),k=all[ds]?all[ds].done:[],t=T.sum(k,'actualMin');h+=`<button type="button" data-d="${ds}" class="${ds===today()?'today ':''}${ds===day(view)?'sel':''}" aria-label="${m+1}월 ${d}일${t?' '+hm(t):''}">${d}${t?`<em>${t}분</em>`:''}</button>`}
    $('#miniGrid').innerHTML=h}
  $('#miniGrid').onclick=e=>{const b=e.target.closest('[data-d]');if(b){view=T.parse(b.dataset.d);render()}};
  $('#calPrev').onclick=()=>{calM=new Date(calM.getFullYear(),calM.getMonth()-1,1);renderCal()};
  $('#calNext').onclick=()=>{calM=new Date(calM.getFullYear(),calM.getMonth()+1,1);renderCal()};
  const go=n=>()=>{view=n?T.add(view,n):new Date();calM=null;render()};
  $('#prevDay').onclick=go(-1);$('#nextDay').onclick=go(1);$('#todayBtn').onclick=go(0);

  /* ---------- 설정 ---------- */
  function renderSet(){const s=T.settings();
    $$('[data-set]').forEach(i=>{const k=i.dataset.set;if(i.type==='checkbox')i.checked=k==='wake'?s.wake!==false:!!s[k];else i.value=String(s[k])});
    $('#catList').innerHTML=T.cats().map((c,i)=>c.off?'':`<div class="set"><input type="color" value="${T.color(c.color)}" data-cc="${i}" aria-label="${esc(c.label)} 색"><input type="text" value="${esc(c.label)}" data-cl="${i}" maxlength="12" aria-label="분류 이름"><button type="button" class="btn sm" data-cx="${i}">지우기</button></div>`).join('');
    const W7='일월화수목금토',rl=T.get(T.K.rep,[]);$('#repList').innerHTML=rl.length?rl.map(r=>`<div class="set"><span>${esc(r.name)}<small>${r.days.length===7?'매일':r.days.map(d=>W7[d]).join('·')} · ${hm(r.plannedMin)}${r.at!=null?' · '+T.at(r.at):''}</small></span><button type="button" class="btn sm" data-rx="${esc(r.id)}">그만 반복</button></div>`).join(''):'<p class="muted">새 박스를 만들 때 "시각·반복 정하기"에서 반복을 고르면 여기에 나와요.</p>';
    const cur=F.cat.value;F.cat.innerHTML=catOpts();if(T.cats().some(c=>c.id===cur&&!c.off))F.cat.value=cur}
  $('#settings').onchange=async e=>{const t=e.target,k=t.dataset.set;
    if(k){let v=t.type==='checkbox'?t.checked:/^\d+$/.test(t.value)?+t.value:t.value;
      if(k==='notify'&&v){if(!('Notification'in window)){v=false;T.toast('이 브라우저는 알림을 지원하지 않아요. 아이폰은 홈 화면에 추가한 뒤 켤 수 있어요.')}else if(await Notification.requestPermission()!=='granted'){v=false;T.toast('브라우저 설정에서 알림을 허용해 주세요.')}t.checked=v}
      T.setting(k,v);panelKey='';render();tick()}
    const c=T.cats();if(t.dataset.cc!=null){c[t.dataset.cc].color=t.value;T.put(T.K.cat,c);render()}
    if(t.dataset.cl!=null){const n=t.value.trim();if(n)c[t.dataset.cl].label=n;T.put(T.K.cat,c);render()}};
  $('#settings').onclick=async e=>{const t=e.target.closest('button');if(!t)return;const c=T.cats();
    if(t.dataset.cx!=null){if(c.filter(x=>!x.off).length<2)return T.toast('분류는 하나 이상 있어야 해요.');c[t.dataset.cx].off=true;T.put(T.K.cat,c);render();T.toast('지웠어요. 이 분류로 남긴 예전 기록은 그대로 있어요.')}
    if(t.id==='catAdd'){const p=['#3F6E9A','#8A5A9E','#A3632B','#3F7D5A','#A8485A'];c.push({id:'c'+T.uid(),label:'새 분류',color:p[c.length%p.length]});T.put(T.K.cat,c);render();const x=$$('[data-cl]').pop();x.focus();x.select()}
    if(t.dataset.rx){T.put(T.K.rep,T.get(T.K.rep,[]).filter(r=>r.id!==t.dataset.rx));Object.keys(all).forEach(ds=>{if(ds>=today())all[ds].queue=all[ds].queue.filter(q=>q.rep!==t.dataset.rx||ds===today())});save();render()}
    if(t.id==='testRing'){unlock();ring();notify('타임박스 알림 시험','이렇게 알려 드려요.')}
    if(t.id==='saveFile'){const o={app:'timebox',version:1,savedAt:new Date().toISOString(),data:{}};['rec','cat','rep','set','week'].forEach(k=>{const v=T.get(T.K[k],null);if(v)o.data[k]=v});T.download(`타임박스-백업-${today()}.json`,new Blob([JSON.stringify(o)],{type:'application/json'}));T.setting('backup',today());render()}
    if(t.id==='saveCsv'){const q=s=>{s=String(s);if(/^[=+\-@]/.test(s))s="'"+s;return'"'+s.replace(/"/g,'""')+'"'};T.download(`타임박스-기록-${today()}.csv`,new Blob(['\ufeff날짜,시작,할 일,분류,계획(분),실제(분),메모\n'+T.dones(all).map(i=>[i.date,T.clock(i.startTs),q(i.name),q(T.cat(i.cat).label),i.plannedMin,i.actualMin,q(i.note||'')].join(',')).join('\n')],{type:'text/csv'}))}
    if(t.id==='openFile')$('#file').click()};
  $('#file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;let o;try{o=JSON.parse(await f.text())}catch(x){}
    if(!o||o.app!=='timebox'||!o.data||typeof o.data!=='object')return T.toast('타임박스 백업 파일이 아니에요.');
    const {n,recs}=clean(o.data.rec);
    if(!await confirmBox('백업을 불러올까요?',`기록 ${n}개를 지금 기록과 합쳐요. 같은 기록은 한 번만 남아요.`,'불러오기'))return;
    all=T.load();for(const ds in recs){const d=R(ds);['queue','done'].forEach(k=>recs[ds][k].forEach(i=>{if(!d.queue.some(x=>x.id===i.id)&&!d.done.some(x=>x.id===i.id))d[k].push(i)}));if(recs[ds].rep)d.rep=[...new Set([...(d.rep||[]),...recs[ds].rep])]}
    const c=T.cats();(Array.isArray(o.data.cat)?o.data.cat:[]).forEach(x=>{if(!x||typeof x.id!=='string')return;const y={id:x.id,label:String(x.label||'분류').slice(0,12),color:T.color(x.color)};if(x.off)y.off=true;const k=c.findIndex(z=>z.id===y.id);k<0?c.push(y):c[k]=y});T.put(T.K.cat,c);
    const rp=T.get(T.K.rep,[]);(Array.isArray(o.data.rep)?o.data.rep:[]).forEach(x=>{if(x&&typeof x.name==='string'&&Array.isArray(x.days)&&!rp.some(r=>r.id===x.id)){const r={id:String(x.id),name:x.name,cat:String(x.cat),plannedMin:+x.plannedMin||25,days:x.days.filter(d=>d>=0&&d<7),from:T.parse(x.from)?x.from:today()};if(Number.isFinite(x.at))r.at=x.at;rp.push(r)}});T.put(T.K.rep,rp);
    if(o.data.week&&typeof o.data.week==='object')T.put(T.K.week,{...o.data.week,...T.get(T.K.week,{})});
    if(save())T.toast(`기록 ${n}개를 불러왔어요.`);render()};
  function clean(r){const recs={};let n=0;const one=(i,done)=>{if(!i||typeof i.name!=='string'||!(+i.plannedMin>0))return null;const o={id:String(i.id||T.uid()),name:i.name,cat:String(i.cat||'etc'),plannedMin:+i.plannedMin};if(done){if(!(+i.actualMin>0)||!(+i.startTs>0))return null;Object.assign(o,{actualMin:+i.actualMin,startTs:+i.startTs,endTs:+i.endTs||+i.startTs,note:String(i.note||''),autoExtraMin:+i.autoExtraMin||0,autoConfirmed:true})}else{if(Number.isFinite(i.at))o.at=i.at;if(i.rep)o.rep=String(i.rep)}return o};
    for(const ds in r||{}){if(!T.parse(ds)||!r[ds])continue;const l=(a,d)=>(Array.isArray(a)?a:[]).map(i=>one(i,d)).filter(Boolean);recs[ds]={queue:l(r[ds].queue),done:l(r[ds].done,1)};if(Array.isArray(r[ds].rep))recs[ds].rep=r[ds].rep.map(String);n+=recs[ds].done.length}return{recs,n}}

  /* ---------- 첫 방문 안내 ---------- */
  const STEP=[['#stepName','1. 할 일을 하나 적어요','아래 예시를 눌러도 돼요.'],['#stepMin','2. 시간을 골라요','처음이라면 25분이 무난해요.'],['#goBtn','3. 바로 시작을 눌러요','끝나면 도장이 찍히고 기록이 남아요.']];
  function coach(n){const c=$('#coach');$$('.coach-on').forEach(x=>x.classList.remove('coach-on'));if(n>=STEP.length){c.hidden=true;T.setting('coach',true);return}
    const s=STEP[n];c.hidden=false;$(s[0]).classList.add('coach-on');c.innerHTML=`<span><b>${s[1]}</b><br><span class="muted">${s[2]}</span></span><span class="row"><button type="button" class="btn sm ink">${n<2?'다음':'알겠어요'}</button><button type="button" class="btn sm txt">건너뛰기</button></span>`;
    const b=$$('button',c);b[0].onclick=()=>coach(n+1);b[1].onclick=()=>coach(9)}
  $('#coachAgain').onclick=()=>{coach(0);$('#newBox').scrollIntoView()};

  function weekNote(){const w=T.get(T.K.week,{})[day(T.add(T.monday(new Date()),-7))],e=$('#weekNote');e.hidden=!(isToday()&&w&&w.change);if(!e.hidden)e.innerHTML=`<span>이번 주에 바꿔 볼 것: <b>${esc(w.change)}</b></span>`;
    const dw=new Date().getDay(),n=T.dones(all).filter(i=>i.date>=day(T.monday(new Date()))).length;$('#wrapUp').hidden=!(isToday()&&(dw===5||dw===6||dw===0)&&n)}
  function render(){
    fillRepeat();const n=T.add(new Date(),0),d=Math.round((T.add(view,0)-n)/864e5),nm={'-1':'어제','0':'오늘','1':'내일'}[d];
    $('#dayLabel').textContent=(nm?nm+' · ':'')+view.toLocaleDateString('ko-KR',{month:'long',day:'numeric',weekday:'short'});$('#todayBtn').hidden=d===0;$('#goBtn').hidden=d!==0;
    $('#addBtn').classList.toggle('red',d!==0);$('#dayWord').textContent=d===0?'오늘':'이날';
    const s=T.settings();$('#backupInfo').textContent=s.backup?`마지막 백업 ${s.backup}`:'아직 백업한 적이 없어요.';
    renderSet();carry();renderQueue();renderTL();renderLog();renderStats();renderCal();chips();weekNote();paintMin()}
  addEventListener('storage',e=>{if(e.key===T.K.rec){all=T.load();render()}if(e.key===T.K.act){act=T.get(T.K.act,null);panelKey='';if(act)tick();else{document.title=TITLE;$('#focus').hidden=true;$('#mini').hidden=true}}});

  /* 뒤에 있는 탭에서도 초가 밀리지 않게 작업자(worker)로 셉니다. */
  try{const w=new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),1000)'],{type:'text/javascript'})));w.onmessage=tick;w.onerror=()=>setInterval(tick,1000)}catch(e){setInterval(tick,1000)}
  let last=today();setInterval(()=>{if(today()!==last){const was=day(view)===last;last=today();if(was)view=new Date();render()}else if(!document.hidden&&isToday()&&!dlg.open){const n=$('.tl-now');if(n)n.style.left=parseFloat(n.style.left)+W/60+'px'}},60000);
  if(act&&!act.kind)act.kind='box';
  render();if(act){small=false;tick()}
  if(!T.settings().coach&&!T.dones(all).length&&!act)coach(0);
  if(navigator.storage&&navigator.storage.persist&&T.dones(all).length)navigator.storage.persist().catch(()=>{});
})();
