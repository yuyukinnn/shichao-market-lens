'use strict'
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const {names,daily}=archive,{short,sign,ruleNotes,labels}=lens
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const table=(cols,rows)=>'<table><tr>'+cols.map(c=>'<th>'+c+'</th>').join('')+'</tr>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</table>'
const link=(url,label)=>url?'<a target="_blank" rel="noreferrer" href="'+url+'">'+label+' ↗</a>':''
const opt=(a)=>a.map((x,i)=>'<option value="'+i+'">'+x+'</option>').join('')
const ref=i=>'<button class="ref" data-id="'+i+'">[0'+(i+1)+']</button>'
const pill=s=>'<span class="status '+(s==='正常'?'':'affected')+'">'+s+'</span>'
const scenarios={normal:'历史档案',missing:'模拟家数缺失',fail:'模拟接口失败',stale:'模拟数据过期'}
let report,mode='normal',ctx={index:0,start:0,end:8},text=''
$('#index').innerHTML=opt(names)
$('#start').innerHTML=$('#end').innerHTML=opt(daily.map(r=>r.date.replaceAll('-','/')))
$('#quick').innerHTML=['市场宽度','风格轮动','行业表现','风险变量','历史阶段'].map(q=>'<button type="button">'+q+'</button>').join('')
function openBox(title,body){
  $('#dt').textContent=title
  $('#body').innerHTML=body
  if(!$('#drawer').open)$('#drawer').showModal()
  $('#drawer').scrollTop=0
}
$('#close').onclick=()=>$('#drawer').close()
$('#drawer').onclick=e=>{if(e.target===$('#drawer')&&e.clientX<$('#drawer').getBoundingClientRect().left)$('#drawer').close()}
function research(q='',options=ctx){
  try{
    const p=lens.parse(q,options)
    const result=lens.run(p,mode)
    ctx={index:p.index,start:p.start,end:p.end}
    report=result;text=q
    for(const k in ctx)$('#'+k).value=ctx[k]
    $('#question').value=''
    $('#warn').hidden=true
    $('#export').disabled=false
    $('#report').hidden=false
    render()
  }catch(err){
    $('#warn').textContent=err.message
    $('#warn').hidden=false
    $('#export').disabled=true
    $('#report').hidden=true
    $('#asof').textContent='未生成结果'
  }
}
function controls(){return {index:+$('#index').value,start:+$('#start').value,end:+$('#end').value}}
$('#query').onsubmit=e=>{e.preventDefault();research($('#question').value,controls())}
$('#quick').onclick=e=>{if(e.target.tagName==='BUTTON')research(e.target.textContent,controls())}
for(const k in ctx)$('#'+k).onchange=()=>research('',controls())
function render(){
  const r=report, {p,rows}=r
  const raw=rows.at(-1),c=r.cards
  const disabled=!!r.blocked
  $('#asof').textContent=r.date+' 收盘 · 非实时'
  $('#report').innerHTML=`
    <button id="plan"><span class="dot" style="${disabled?'background:#ef8c39':''}"></span>本地 AI · ${p.topic}研究　/　${p.end-p.start+1} 个交易日　/　${8-r.issues.length} 项正常 · ${r.issues.length} 项待核　 查看取数计划 ›</button>
    ${mode==='normal'?'':'<div class="notice">'+scenarios[mode]+' · 故障演练中 <button id="restore" class="link">恢复历史数据 ↻</button></div>'}
    ${text?'<div class="answer"><b>'+esc(text)+'</b>'+r.insight+ref(r.order[0])+'</div>':''}
    <div class="split"><section class="panel">
      <div class="row charttitle"><h2>指数走势与市场宽度</h2><div class="flex"></div><button class="link" id="raw">逐日数据 ↗</button></div>
      <div id="graph"></div><div class="row chartbottom"><span>首日收盘为基准 · 下方柱形为三市上涨占比</span><span>点击日期回看当日</span></div>
    </section>
    <section class="panel hero">
      <div class="row"><span class="kicker">市场状态 · 归纳</span><div class="flex"></div><button class="tag" id="confidence">置信度　${r.confidence} ⓘ</button></div>
      <h2>${r.state}</h2><p>${r.detail}${ref(0)+ref(1)}</p>
      <h3>主要矛盾</h3><p>${r.tension}${ref(2)+ref(3)}</p>
      <div class="foot">不确定性 · ${disabled?'先补齐同日有效数据。':(r.state==='方向未明'?'单日表现尚未得到宽度确认。':'单日共振或分化未必持续。')} <a href="#switch">查看切换条件 →</a></div>
    </section></div>
    ${r.skipped.length||disabled?'<div class="notice">'+(disabled?r.problems.join(' · ')+'。':'')+(r.skipped.length?'宽度已隔离 '+r.skipped.map(short).join('、')+'，图中留空。':'')+' <button class="link" id="why">核查原因 ↗</button></div>':''}
    <div class="section row" id="evidence"><h2>证据库</h2><span class="sub">事实与计算 · 点击查看口径和原文</span><div class="flex"></div><select id="scenario" aria-label="数据异常演练">${Object.entries(scenarios).map(([k,v])=>'<option value="'+k+'" '+(mode===k?'selected':'')+'>'+v+'</option>').join('')}</select></div>
    <div class="cards">${r.order.map(j=>c[j]).map(a=>`<button data-id="${a.id}" class="card ${[5,7].includes(a.id)?'long':''}"><div class="row"><span class="id">0${a.id+1}</span>${a.title}<div class="flex"></div>${a.status==='正常'?'↗':pill(a.status)}</div><strong>${a.value}</strong><small>${a.note}</small><div class="sub">${a.asof?short(a.asof)+' · '+a.src:'无匹配时点'}</div></button>`).join('')}</div>
    <div class="section row" id="switch"><h2>状态切换条件</h2><span class="sub">仅为规则假设，不预测后市</span></div>
    <div class="panel switcher"><div>${labels.map((l,j)=>'<div class="rule '+(r.state===l?'current':'')+'"><b>'+l+'</b>'+ruleNotes[j]+'</div>').join('')}</div>
    <div class="sliders">${disabled?'输入异常，已暂停推演。请切换回历史档案或选择其他日期。':`<label>收涨指数数量 <b id="nv"></b></label><input aria-label="假设收涨数量" type="range" id="n" min="0" max="4" value="${r.n}"><label>上涨家数占比 <b id="wv"></b></label><input aria-label="假设上涨占比" type="range" id="w" min="0" max="100" step=".01" value="${r.w.toFixed(2)}"><div class="out row">假设状态 <b id="sim"></b><div class="flex"></div><button id="reset" class="link">恢复原值 ↻</button></div>`}</div></div>`
  graph()
  $('#scenario').onchange=e=>{mode=e.target.value;research(text);window.scrollTo(0,0)}
  if($('#restore'))$('#restore').onclick=()=>{mode='normal';research(text)}
  $('#plan').onclick=$('#confidence').onclick=plan
  $('#raw').onclick=rawTable
  if($('#why'))$('#why').onclick=rawTable
  if(!disabled){
    const simulate=()=>{
      $('#nv').textContent=$('#n').value+' / 4'
      $('#wv').textContent=$('#w').value+'%'
      $('#sim').textContent=lens.regime(+$('#n').value,+$('#w').value)
    }
    $('#n').oninput=$('#w').oninput=simulate
    $('#reset').onclick=()=>{$('#n').value=r.n;$('#w').value=r.w.toFixed(2);simulate()}
    simulate()
  }
}
function graph(){
  const {rows,path,p}=report
  if(!rows.length){$('#graph').innerHTML='<div class="empty">行情不可用，已停止绘图。<br>请恢复历史数据后重试。</div>';return}
  const mobile=window.innerWidth<680
  const W=mobile?470:690,H=mobile?320:274,L=44,R=W-25
  const focus=p.index,comp=focus===0?2:0
  const lines=[focus,comp].map(j=>rows.map(r=>100*(r.close[j]/rows[0].close[j]-1)))
  const lo=Math.floor(Math.min(0,...lines.flat())/5)*5,hi=Math.max(5,Math.ceil(Math.max(...lines.flat())/5)*5)
  const x=j=>rows.length===1?(L+R)/2:L+j*(R-L)/(rows.length-1)
  const y=v=>14+(hi-v)/(hi-lo)*(H-138)
  const colors=['#2c5be4','#10a398']
  const legend=lines.map((l,k)=>'<span><i style="background:'+colors[k]+'"></i>'+names[k?comp:focus]+'<b>'+sign(l.at(-1))+'%</b></span>').join('')
  let svg=''
  for(let j=0;j<=4;j++){
    const v=lo+j*(hi-lo)/4
    svg+='<path d="M'+L+' '+y(v)+'H'+R+'" stroke="#e4eaf4" stroke-dasharray="4 4"/><text text-anchor="end" x="37" y="'+(y(v)+4)+'">'+(+v.toFixed(1))+'%</text>'
  }
  lines.forEach((l,k)=>{
    const points=l.map((v,j)=>x(j)+','+y(v)).join(' ')
    if(!k)svg+='<polygon points="'+points+' '+R+','+(H-124)+' '+L+','+(H-124)+'" fill="url(#shade)"/>'
    svg+='<polyline points="'+points+'" stroke="'+colors[k]+'" stroke-width="2.8" stroke-linejoin="round" fill="none"/>'
    svg+=l.map((v,j)=>'<circle cx="'+x(j)+'" cy="'+y(v)+'" r="3.6" stroke-width="2" stroke="'+colors[k]+'" fill="white"/>').join('')
  })
  svg+='<text x="37" y="'+(H-82)+'" text-anchor="end">100%</text><text x="37" y="'+(H-31)+'" text-anchor="end">0%</text><path stroke="#d9e1ee" d="M'+L+' '+(H-35)+'H'+R+'"/>'
  path.forEach((r,j)=>{
    const a=x(j),h=r.width*.53
    svg+=r.width===null?'<text x="'+a+'" y="'+(H-45)+'" text-anchor="middle" style="fill:#be750c">!</text>':'<rect x="'+(a-10)+'" y="'+(H-35-h)+'" width="20" height="'+h+'" rx="3" fill="'+(j===rows.length-1?'#456de2':'#b8cbf8')+'"/>'
    svg+='<text x="'+a+'" y="'+(H-8)+'" text-anchor="middle">'+short(r.date)+'</text><rect class="hit" data-day="'+j+'" x="'+(a-21)+'" y="0" width="42" height="'+H+'" fill="transparent" tabindex="0" role="button" aria-label="回看'+r.date+'"/>'
  })
  $('#graph').innerHTML=`<div class="legend">${legend}</div><svg class="plot" viewBox="0 0 ${W} ${H}"><defs><linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#4266ec" stop-opacity=".14"/><stop offset="1" stop-color="#4266ec" stop-opacity=".01"/></linearGradient></defs>${svg}</svg><div class="tooltip" hidden></div>`
  const tip=$('.tooltip')
  all('.hit').forEach(el=>{
    const j=+el.dataset.day,d=path[j]
    el.onfocus=el.onmouseenter=()=>{
      tip.hidden=false
      tip.style.left=Math.min(53,Math.max(1,x(j)*100/W-12))+'%'
      tip.innerHTML=d.date+' · '+d.regime+'<br>'+names[focus]+' '+sign(lines[0][j])+'%<br>'+names[comp]+' '+sign(lines[1][j])+'%<br>上涨占比 '+(d.width===null?'隔离':d.width.toFixed(2)+'%')
    }
    el.onblur=el.onmouseleave=()=>tip.hidden=true
    el.onclick=()=>research('',{...ctx,end:p.start+j})
    el.onkeydown=e=>{if(e.key==='Enter'||e.key===' ')el.click()}
  })
}
function rawTable(){
  const r=report
  openBox('逐日核对 · '+names[r.p.index],r.rows.length?'<p>收盘单位为点，成交额单位为亿元。涨 / 跌 / 平为三市家数，点击日期跳转原文。</p>'+table(['日期','收盘','涨 / 跌 / 平','成交额','状态'],r.rows.map((x,j)=>[link(x.url,short(x.date)),x.close[r.p.index],(x.up??'缺')+' / '+x.down+' / '+x.flat,x.amount,r.path[j].regime]))+'<p>区间涨跌幅 =（当日收盘 ÷ 首日收盘 − 1）× 100%。不含首日自身涨跌。估值、事件与行业记录不参与状态分类。</p>'+(r.skipped.length?'<div class="notice">家数合计应在 4,000 至 6,000 只内。'+r.skipped.join('、')+' 出现缺项或异常合计，已跳过宽度与状态，不修补原文。</div>':''):'行情工具无可用输出。'+r.detail)
}
function plan(){
  const r=report
  openBox('取数计划与置信度','<h3>01　识别研究问题</h3><p>'+esc(text||'按控件选择综合研究')+' → '+r.p.topic+' · '+names[r.p.index]+' · '+daily[r.p.start].date+' 至 '+r.date+'</p><p class="muted">本地文本相似度 '+r.p.similarity+'，仅用于选择研究主题。首个识别的指数作为图表主线。</p><h3>02　调用本地历史数据工具</h3><p>优先提取问题相关证据，再交叉核查其余维度。没有请求实时接口。</p>'+table(['顺序','工具输出','证据时点','校验'],r.order.map((j,k)=>[k+1,ref(j)+r.cards[j].title,r.cards[j].asof||'—',pill(r.cards[j].status)]))+'<h3>03　判断状态 · 置信度 '+r.confidence+'</h3><p>'+r.detail+'</p><p>'+confidenceNote()+'</p><p class="muted">置信度反映本次归纳的证据完整性，不表示涨跌概率。仅对末日作分类。'+(r.issues.join('，')||'已完成各项核验')+'。</p>')
}
function confidenceNote(){return '行情或末日宽度异常时暂停判断。方向未明或辅助市场字段异常为低。其余存在分化、区间隔离、估值或事件缺口时为中，其余为高。'}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-id]')
  if(!b)return
  const c=report.cards[+b.dataset.id]
  openBox('0'+(c.id+1)+'　'+c.title,'<h2>'+c.value+'　'+pill(c.status)+'</h2><p>'+c.note+'</p>'+table(['原始字段','值'],c.fields)+'<h3>统计口径</h3><p>'+c.method+'</p><h3>来源与时点</h3><p>'+(c.asof?c.asof+' · '+(c.id<6?'收盘 · 北京时间':'历史记录'):'暂无可用记录')+'</p>'+(c.id===7?report.ev.map(x=>link(x.url,x.date+' '+x.source)).join('<br>'):link(c.url,c.src+' · 阅读原文'))+(c.id===3?'<p>'+report.rows.map(x=>link(x.url,short(x.date))).join('　')+'</p>':'')+(mode!=='normal'?'<div class="notice">正在演练异常，模拟异常不来自原文。</div>':''))
})
$('#about').onclick=()=>openBox('研判方法','<h3>先看指数，再核对个股</h3><p>样本为 2024/09/23 至 10/10 的 9 个交易日。以收盘报道为依据，按报道所属交易日复盘。数据不实时更新。改变指数只切换观察视角，全市场分类始终使用四指和三市宽度。</p>'+table(['状态','条件'],labels.map((l,i)=>[l,ruleNotes[i]]))+'<p>35% 和 65% 是用于区分少数和多数的产品阈值，未经历史收益拟合。'+confidenceNote()+'</p><h3>AI 做了什么</h3><p>浏览器内用中文字符和双字词的 TF-IDF 余弦相似度识别九类问题，安排取数顺序。计算和状态判断使用固定规则，不调用外部大模型。可问“10月8日至10月10日创业板指的历史阶段”。</p><p>数据来源包括澎湃新闻、中国证券报、新华社和证监会。所有计算均可回查原文。未接入实时行情，不提供投资建议。</p>')
$('#export').onclick=()=>{
  const r=report
  const content=['# 市潮 · A 股市场研判',daily[r.p.start].date+' 至 '+r.date+' 收盘（北京时间） · 历史档案 · '+scenarios[r.mode],names[r.p.index]+' · '+r.p.topic,'## 归纳　'+r.state+' / 置信度 '+r.confidence,r.detail,r.tension,r.insight,confidenceNote(),'待核：'+r.issues.join('、')+'　宽度隔离：'+r.skipped.join('、'),'## 证据',...r.cards.map(c=>'### 0'+(c.id+1)+' '+c.title+' · '+c.status+' · '+(c.asof||'未收录')+'\n'+c.value+' '+c.note+'\n'+c.fields.map(a=>a.join(' ')).join(' / ')+'\n'+c.method+'\n'+(c.url?c.src+' '+c.url:'')),...r.ev.map(e=>e.date+' '+e.url),'## 每日原始记录（收盘点位 / 日涨跌幅 %，顺序为 '+names.join('、')+'，家数单位为只，成交额为亿元）',...r.rows.map(x=>JSON.stringify(x)),'## 不确定性及切换条件',...labels.map((l,i)=>l+'：'+ruleNotes[i]),'证据只反映历史截面，无法推出未来走势，不构成投资建议。'].join('\n\n')
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob(['\ufeff',content],{type:'text/markdown;charset=utf-8'}))
  a.download='Market-Lens-'+r.date+'-'+mode+'.md';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function nav(){all('nav a').forEach(a=>a.classList.toggle('active',a.hash===(location.hash||'#top')))}
window.onhashchange=nav
nav();research()
