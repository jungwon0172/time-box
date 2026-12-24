/* 홈 요약, 달력, 비교, 리포트 */
(function(){
  'use strict';
  const T=TB,{$,$$,esc,hm,day}=T,now=new Date(),td=day(now);

  /* 홈 */
  if($('#home')){
    const a=T.load(),d=T.rec(a,td).done,x=T.sum(d,'actualMin')-T.sum(d,'plannedMin');
    $('#statCount').textContent=d.length;$('#statMin').textContent=hm(T.sum(d,'actualMin'));$('#statRate').textContent=!d.length?'-':x?(x>0?'+':'-')+hm(Math.abs(x)):'딱 맞음';
    const act=T.get(T.K.act,null);if(act){$('#resume').hidden=false;$('#resumeText').textContent=act.kind==='break'?'쉬는 시간이 가고 있어요.':`"${act.name}" 박스가 진행 중이에요.`}
    const btn=$('#installBtn');let ev=null;if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)$('#installOk').hidden=false;
    addEventListener('beforeinstallprompt',e=>{e.preventDefault();ev=e;btn.hidden=false});
    btn.onclick=async()=>{if(!ev)return;ev.prompt();try{await ev.userChoice}catch(e){}ev=null;btn.hidden=true};
    addEventListener('appinstalled',()=>{btn.hidden=true;$('#installOk').hidden=false});
    return}

  const {all,demo}=T.data(),list=T.dones(all),note=$('#demo');
  if(note&&demo){note.hidden=false;note.innerHTML=T.demoNote}

  /* 달력 */
  if($('#calGrid')){
    let m=new Date(now.getFullYear(),now.getMonth(),1);
    const draw=()=>{const y=m.getFullYear(),k=m.getMonth();$('#monthLabel').textContent=`${y}년 ${k+1}월`;
      let h=[...'일월화수목금토'].map(x=>`<span>${x}</span>`).join('')+'<span></span>'.repeat(m.getDay()),mon=[];
      for(let d=1,n=new Date(y,k+1,0).getDate();d<=n;d++){const ds=day(new Date(y,k,d)),l=all[ds]?all[ds].done:[],t=T.sum(l,'actualMin');mon.push(...l);
        h+=`<a href="track.html?date=${ds}" class="${ds===td?'today':''}" aria-label="${k+1}월 ${d}일${t?` ${hm(t)}, ${l.length}개`:' 기록 없음'}">${d}${t?`<em>${t}분</em>`:''}<u>${T.byCat(l).map(c=>`<i style="background:${c.color}"></i>`).join('')}</u></a>`}
      $('#calGrid').innerHTML=h;const t=T.sum(mon,'actualMin');$('#monthSum').textContent=mon.length?`이달에 박스 ${mon.length}개, ${hm(t)}을 채웠어요.`:'이달에는 아직 기록이 없어요.'};
    $('#legend').innerHTML=T.cats().filter(c=>!c.off).map(c=>`<span><i class="dot" style="background:${T.color(c.color)}"></i>${esc(c.label)}</span>`).join('');
    $('#prevMonth').onclick=()=>{m=new Date(m.getFullYear(),m.getMonth()-1,1);draw()};$('#nextMonth').onclick=()=>{m=new Date(m.getFullYear(),m.getMonth()+1,1);draw()};draw()}

  /* 비교 */
  const range=(a,b)=>list.filter(i=>i.date>=day(a)&&i.date<=day(b));
  const mon=T.monday(now),lastMon=T.add(mon,-7);
  if($('#dayChart')){
    const ds=[...Array(7)].map((_,i)=>T.add(now,i-6)),v=ds.map(d=>T.sum(range(d,d),'actualMin')),mx=Math.max(1,...v);
    $('#dayChart').innerHTML=ds.map((d,i)=>`<div class="${i===6?'now':''}"><b>${v[i]||''}</b><i style="height:${Math.max(2,v[i]/mx*128)}px"></i>${d.getMonth()+1}/${d.getDate()}<br>${'일월화수목금토'[d.getDay()]}</div>`).join('');
    const t=T.byCat(range(mon,now)),l=T.byCat(range(lastMon,T.add(mon,-1))),ids=[...new Set([...t,...l].map(c=>c.id))],g=(a,id)=>(a.find(c=>c.id===id)||{v:0}).v,cm=Math.max(1,...t.concat(l).map(c=>c.v));
    $('#cmpCats').innerHTML=ids.length?ids.map(id=>`<h3>${esc(T.cat(id).label)}</h3><div class="bars" style="margin-top:4px">${T.bars([{label:'이번 주',v:g(t,id),color:'#B33951'},{label:'지난주',v:g(l,id),color:'#C89B3C'}],cm)}</div>`).join(''):'<p class="empty">이번 주와 지난주 기록이 아직 없어요.</p>'}

  /* 리포트 */
  if(!$('#report'))return;
  const verdict=r=>r>=1.05?`예상보다 <b>${r.toFixed(1)}배</b> 걸려요`:r<=.95?`예상의 <b>${Math.round(r*100)}%</b> 만에 끝내요`:'예상과 <b>거의 같아요</b>';
  const recent=list.filter(i=>i.date>=day(T.add(now,-55)));
  const cs=T.byCat(recent).map(c=>({...c,l:recent.filter(i=>i.cat===c.id)})).filter(c=>c.l.length>=3);
  $('#ratio').innerHTML=cs.length?cs.map(c=>{const r=T.ratio(c.l),p=T.sum(c.l,'plannedMin')/c.l.length,a=T.sum(c.l,'actualMin')/c.l.length,m=Math.max(p,a);return `<h3><i class="dot" style="background:${c.color}"></i>${esc(c.label)}: ${verdict(r)}</h3><div class="bars" style="margin-top:4px">${T.bars([{label:'예상 평균',v:p,color:'#C9BFA5'},{label:'실제 평균',v:a,color:c.color}],m)}</div><p class="muted">기록 ${c.l.length}개 기준${r>=1.15?`. 25분으로 잡던 일이라면 ${T.up5(25*r)}분으로 잡아 보세요.`:''}</p>`}).join(''):'<p class="empty">분류마다 기록이 3개 이상 쌓이면 예상과 실제의 차이를 알려 드려요.</p>';

  /* 한 주 마무리 */
  let wk=mon;
  function week(){const l=range(wk,T.add(wk,6)),k=day(wk),W=T.get(T.K.week,{}),fit=l.filter(i=>Math.abs(i.actualMin-i.plannedMin)<=Math.max(5,i.plannedMin*.2)),off=l.filter(i=>!fit.includes(i)).sort((a,b)=>Math.abs(b.actualMin-b.plannedMin)-Math.abs(a.actualMin-a.plannedMin)).filter((i,n,a)=>a.findIndex(x=>T.norm(x.name)===T.norm(i.name))===n).slice(0,5),e=T.add(wk,6);
    $('#weekLabel').textContent=`${wk.getMonth()+1}월 ${wk.getDate()}일 ~ ${e.getMonth()+1}월 ${e.getDate()}일`;$('#nextWeek').disabled=day(wk)>=day(mon);
    $('#week').innerHTML=l.length?`<p>박스 ${l.length}개, ${hm(T.sum(l,'actualMin'))}. 그중 <b>${fit.length}개</b>는 계획과 거의 맞았어요.</p>${off.length?`<h3>많이 빗나간 박스</h3><ul class="list">${off.map((i,n)=>`<li class="item"><div><div class="nm">${esc(i.name)}</div><div class="mt">계획 ${hm(i.plannedMin)}, 실제 ${hm(i.actualMin)}</div></div><button class="btn sm" data-n="${n}">다음 주에 ${T.up5(i.actualMin)}분으로</button></li>`).join('')}</ul>`:'<p>크게 빗나간 박스가 없었어요.</p>'}`:'<p class="empty">이 주에는 기록이 없어요.</p>';
    $$('#week [data-n]').forEach(b=>b.onclick=()=>{if(demo)return T.toast('예시 화면에서는 저장하지 않아요.');const i=off[b.dataset.n],a=T.load(),d=day(T.add(mon,7));T.rec(a,d).queue.push({id:T.uid(),name:i.name,cat:i.cat,plannedMin:T.up5(i.actualMin)});if(T.save(a)){b.disabled=true;b.textContent='월요일에 넣었어요'}});
    const c=$('#change');c.value=(W[k]||{}).change||'';c.onchange=()=>{const W=T.get(T.K.week,{});W[k]={change:c.value.trim().slice(0,80)};if(T.put(T.K.week,W))T.toast('저장했어요. 다음 주 기록하기 화면에 보여 드릴게요.')}}
  $('#prevWeek').onclick=()=>{wk=T.add(wk,-7);week()};$('#nextWeek').onclick=()=>{wk=T.add(wk,7);week()};week();

  /* 기록 찾기 */
  $('#q').oninput=e=>{const n=T.norm(e.target.value),o=$('#found');if(!n){o.innerHTML='<p class="muted">할 일 이름의 일부만 적어도 됩니다.</p>';return}
    const l=list.filter(i=>T.norm(i.name).includes(n)||T.norm(i.note||'').includes(n));if(!l.length){o.innerHTML='<p class="empty">맞는 기록이 없어요.</p>';return}
    o.innerHTML=`<p>모두 <b>${l.length}번</b>, 합쳐서 <b>${hm(T.sum(l,'actualMin'))}</b>. 한 번에 평균 ${hm(T.sum(l,'actualMin')/l.length)}이에요.</p><ul class="list">${l.slice(-30).reverse().map(i=>`<li class="item"><div><div class="nm">${esc(i.name)}</div><div class="mt">${i.date} · ${esc(T.cat(i.cat).label)}${i.note?' · '+esc(i.note):''}</div></div><div class="dur"><b>${hm(i.actualMin)}</b><br><a href="track.html?date=${i.date}">그날 보기</a></div></li>`).join('')}</ul>${l.length>30?'<p class="muted">최근 30개만 보여 드려요.</p>':''}`};$('#q').oninput({target:$('#q')});

  /* 월간 이미지 */
  let mo=new Date(now.getFullYear(),now.getMonth(),1);const cv=$('#card'),g=cv.getContext('2d');
  async function card(){const y=mo.getFullYear(),k=mo.getMonth(),n=new Date(y,k+1,0).getDate(),l=range(mo,new Date(y,k,n)),t=T.sum(l,'actualMin'),bc=T.byCat(l).slice(0,5),S="'Nanum Myeongjo',serif",B="'Noto Sans KR',sans-serif";
    $('#cardLabel').textContent=`${y}년 ${k+1}월`;try{await Promise.all([document.fonts.load(`800 60px ${S}`,'가'),document.fonts.load(`500 30px ${B}`,'가')])}catch(e){}
    const tx=(s,x,y,f,c,al,mw)=>{g.font=f;g.fillStyle=c;g.textAlign=al||'left';g.fillText(s,x,y,mw)};
    g.fillStyle='#1B2430';g.fillRect(0,0,1080,1350);g.fillStyle='#F4EFE3';g.fillRect(50,50,980,1250);
    tx(`${y}년 ${k+1}월`,110,150,`500 36px ${B}`,'#5F5747');tx(t?hm(t):'기록 없음',110,250,`800 92px ${S}`,'#96293F','left',620);tx(t?`박스 ${l.length}개를 끝냈어요`:'첫 박스를 만들어 보세요',110,312,`500 34px ${B}`,'#241F17');
    g.save();g.translate(880,205);g.rotate(-.2);g.strokeStyle='#B33951';g.lineWidth=8;g.beginPath();g.arc(0,0,92,0,7);g.stroke();g.lineWidth=2;g.beginPath();g.arc(0,0,80,0,7);g.stroke();tx('완료',0,20,`800 58px ${S}`,'#B33951','center');g.restore();
    const cw=122,x0=110,y0=400,mx=Math.max(1,...[...Array(n)].map((_,i)=>T.sum(range(new Date(y,k,i+1),new Date(y,k,i+1)),'actualMin')));[...'일월화수목금토'].forEach((c,i)=>tx(c,x0+i*cw+55,y0-14,`500 24px ${B}`,'#5F5747','center'));
    for(let d=1;d<=n;d++){const p=mo.getDay()+d-1,dt=new Date(y,k,d),v=T.sum(range(dt,dt),'actualMin'),x=x0+p%7*cw,yy=y0+Math.floor(p/7)*80;g.fillStyle='#E2D8BE';g.fillRect(x,yy,112,70);if(v){g.fillStyle=`rgba(179,57,81,${.25+.75*v/mx})`;g.fillRect(x,yy,112,70)}tx(String(d),x+10,yy+28,`500 22px ${B}`,v/mx>.45?'#fff':'#241F17')}
    const by=930,bm=Math.max(1,...bc.map(c=>c.v));bc.forEach((c,i)=>{const yy=by+i*62;tx(c.label,110,yy+26,`500 30px ${B}`,'#241F17','left',190);g.fillStyle='#E2D8BE';g.fillRect(310,yy,470,32);g.fillStyle=c.color;g.fillRect(310,yy,470*c.v/bm,32);tx(hm(c.v),970,yy+26,`500 28px ${B}`,'#241F17','right')});
    tx(demo?'타임박스 · 예시 화면':'타임박스',110,1262,`800 30px ${S}`,'#5F5747');$('#cardAlt').textContent=`${y}년 ${k+1}월: 박스 ${l.length}개, ${hm(t)}. ${bc.map(c=>c.label+' '+hm(c.v)).join(', ')}`}
  $('#prevCard').onclick=()=>{mo=new Date(mo.getFullYear(),mo.getMonth()-1,1);card()};$('#nextCard').onclick=()=>{mo=new Date(mo.getFullYear(),mo.getMonth()+1,1);card()};card();
  const fname=()=>`타임박스-${mo.getFullYear()}-${T.pad(mo.getMonth()+1)}.png`;
  $('#saveCard').onclick=()=>cv.toBlob(b=>T.download(fname(),b));
  const sh=$('#shareCard');cv.toBlob(b=>{try{if(navigator.canShare&&navigator.canShare({files:[new File([b],'a.png',{type:'image/png'})]}))sh.hidden=false}catch(e){}});
  sh.onclick=()=>cv.toBlob(b=>navigator.share({files:[new File([b],fname(),{type:'image/png'})]}).catch(()=>{}));

  /* 2주 요약 글 */
  $('#copy').onclick=async()=>{const l=range(T.add(now,-13),now),r=T.ratio(l);if(demo||!l.length)return T.toast('최근 2주 기록이 있어야 만들 수 있어요.');
    const days=new Set(l.map(i=>i.date)).size,big=[...l].sort((a,b)=>(b.actualMin-b.plannedMin)-(a.actualMin-a.plannedMin))[0];
    const s=`최근 2주 타임박스 기록 (${day(T.add(now,-13))} ~ ${td})\n- 기록한 날 ${days}일, 박스 ${l.length}개, 합계 ${hm(T.sum(l,'actualMin'))}\n- 계획 대비 실제 ${r.toFixed(2)}배\n${T.byCat(l).map(c=>{const x=l.filter(i=>i.cat===c.id);return `- ${c.label}: ${x.length}개, ${hm(c.v)}, 계획의 ${T.ratio(x).toFixed(2)}배`}).join('\n')}${big.actualMin>big.plannedMin?`\n- 가장 많이 넘긴 박스: ${big.name} (계획 ${big.plannedMin}분, 실제 ${big.actualMin}분)`:''}`;
    try{await navigator.clipboard.writeText(s);T.toast('복사했어요. 메모나 블로그에 붙여 넣어 보세요.')}catch(e){T.toast('복사하지 못했어요. 브라우저 권한을 확인해 주세요.')}};
})();
