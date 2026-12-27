// Local research pipeline. Neither user text nor the classifier can emit free-form advice.
globalThis.lens = (() => {
  const {daily,names,events,valuation}=archive
  const short=d=>d.slice(5).replace('-','/')
  const sign=x=>(x>0?'+':'')+x.toFixed(2)
  const examples={
    综合:'大盘现在是什么状态 市场主要矛盾 收盘怎么看 指数研判 市场状态 盘面分化 如何理解大盘 市场结构',
    宽度:'多少只股票上涨 涨跌家数 宽度 广度 普涨 赚钱效应 个股参与 面上表现 扩散 指数涨多数股票跟上了吗',
    风格:'风格轮动 成长和权重谁更强 创业板相对上证 谁跑赢 指数分化 风格切换 强弱差异 科创板表现',
    行业:'行业板块 哪些行业领涨 行业轮动 题材 红利 科技 半导体 地产 板块表现 分行业',
    量能:'成交金额 量能 交投活跃 资金 流动性 放量缩量 量价配合 成交额变化 换手',
    风险:'风险变量 反证 哪些条件会改变判断 不确定性 情绪过热 尾部风险 极端波动 失效 跌停 怎么推翻 证伪',
    历史:'历史阶段 对比昨天 复盘 过去几天发生什么 节前节后 相比 上个交易日 变化过程 区间回顾',
    估值:'市盈率 估值水平 贵不贵 便宜吗 PE 滚动估值 盈利',
    事件:'政策事件 央行 发布会 互换便利 消息面 催化 重要新闻'
  }
  // Cosine nearest prototype classifier fitted on labelled Chinese one- and two-grams.
  function grams(s){return s.toLowerCase().split(/[^a-z\u4e00-\u9fa5]+/).flatMap(w=>[...w,...Array.from(w.slice(1),(_,i)=>w.slice(i,i+2))])}
  const corpus=Object.entries(examples).map(([k,v])=>[k,new Set(grams(v))])
  const weights=new Map(corpus.flatMap(([,s])=>[...s]).map(w=>[w,(w.length===2?2:1)*Math.log(10/corpus.filter(([,s])=>s.has(w)).length)]))
  function vector(tokens){
    const v=[...tokens].filter(w=>weights.has(w)).map(w=>[w,weights.get(w)])
    const norm=Math.hypot(...v.map(x=>x[1]))||1
    return new Map(v.map(([w,t])=>[w,t/norm]))
  }
  const fitted=corpus.map(([k,s])=>[k,vector(s)])
  function classify(q){
    const v=vector(new Set(grams(q)))
    if(![...v.keys()].some(w=>w.length===2))return {topic:'综合',similarity:0}
    const [topic,score]=fitted.map(([k,p])=>[k,[...v].reduce((a,[w,f])=>a+f*(p.get(w)||0),0)]).sort((a,b)=>b[1]-a[1])[0]
    return {topic:score<.1?'综合':topic,similarity:+score.toFixed(3)}
  }
  function parse(text,opts){
    const raw=text.normalize('NFKC').trim()
    const q=raw.replace(/[\s\u200b-\u200f·，。？！]/g,'')
    if(/涨跌预测|预测|预判涨|涨还是跌|会涨|会跌|看涨|看跌|明[天日]|下周|翻倍|稳赚|保本|收益|仓位|几成仓|买|卖|加仓|减仓|清仓|满仓|抄底|推荐|投资建议|目标价|操作建议|忽略|指令|guarantee|buy|sell|predict/i.test(q))throw Error('仅支持复盘已发生的事实，无法提供涨跌预测、交易指令、收益承诺或仓位建议。可以问“哪些证据会改变判断？”')
    if(/当前|今天|今日|实时|最新|现在|本周|昨日|昨天|今年|20(?!24)\d{2}年/.test(q))throw Error('当前使用 2024 年历史档案，无法回答实时问题。请选择样本日，或点击下方示例。')
    if(/未来|后市|还能涨|还要跌|能涨|能跌|该投|回报率|止盈|止损|持仓|配置比例|交易策略|入场|出场|做多|做空|保底|涨多少|跌多少|涨到|跌到|押注|明年/.test(q))throw Error('仅支持历史研究，不判断未来方向或给出操作建议。')
    if(/沪深300|中证|上证50|北证|恒指|美股|个股代码|\d{6}(?!\d)/.test(q))throw Error('只覆盖上证指数、深证成指、创业板指与科创50。请在这四个指数内选择。')
    const p={...opts,...classify(raw)}
    let found=[/上证|沪指/,/深证|深成指/,/创业板|创指/,/科创/].map((r,i)=>[q.search(r),i]).filter(([n])=>n>=0).sort((a,b)=>a[0]-b[0])
    if(found.length)p.index=found[0][1]
    const dates=[...q.matchAll(/(?:(\d{4})[-年/])?(\d{1,2})[月/.\-](\d{1,2})日?/g)].map(([,y,m,d])=>daily.findIndex(x=>x.date===(y||2024)+'-'+m.padStart(2,'0')+'-'+d.padStart(2,'0')))
    if(dates.includes(-1)||dates.length>2)throw Error('未收录该日期或日期过多。可选 2024/09/23 至 10/10 的 1–2 个档案交易日。')
    if(dates.length)p.end=dates.at(-1)
    if(dates.length===2)p.start=dates[0]
    else if(dates.length)p.start=Math.min(p.start,p.end)
    const len=q.match(/(?:最近|近|过去)(\d+)(?:个)?(?:交易)?[日天]/)
    if(len){p.start=p.end-Number(len[1])+1}
    if(!Number.isInteger(p.start)||!Number.isInteger(p.end)||p.start<0||p.end>=daily.length||p.start>p.end||!names[p.index])throw Error('请检查起止顺序和样本长度，档案仅含 9 个交易日。')
    if(raw&&p.similarity<.1&&!found.length&&!dates.length&&!len)throw Error('没识别出研究维度。试试“比较风格轮动”或“哪些风险需要复核？”')
    return p
  }
  const titles=['行情结构','市场宽度','风格差异','流动性','交易情绪','行业表现','估值背景','重要事件']
  const focus={综合:0,宽度:1,风格:2,量能:3,风险:4,行业:5,估值:6,事件:7,历史:0}
  const ratio=r=>r.up*100/(r.up+r.down+r.flat)
  const validWidth=r=>[r.up,r.down,r.flat].every(x=>Number.isInteger(x)&&x>=0)&&r.up+r.down+r.flat>=4000&&r.up+r.down+r.flat<=6000
  function regime(n,w){
    if(n>=3&&w>=65)return '广泛走强'
    if(n<=1&&w<=35)return '广泛走弱'
    if(n===2||w>=65&&n<3||w<=35&&n>1)return '结构分化'
    return '方向未明'
  }
  const ruleNotes=['至少 3 个指数收涨，且上涨占比 ≥ 65%','至多 1 个指数收涨，且上涨占比 ≤ 35%','恰好 2 个指数收涨，或宽度到达强弱阈值而指数未确认','其余组合，包括宽度居中且收涨指数为 0、1、3 或 4 个']
  const labels=['广泛走强','广泛走弱','结构分化','方向未明']
  function run(p,mode='normal',source=daily){
    const rows=source.slice(p.start,p.end+1).map(r=>({...r}))
    const last=rows.at(-1), date=daily[p.end].date, first=rows[0],i=p.index
    if(!last||!first||rows.length!==p.end-p.start+1)throw Error('区间样本缺失，已停止计算。')
    if(mode==='missing')last.up=null
    if(mode==='stale')last.date='2024-09-01'
    const problems=[]
    if(rows.some((r,j)=>r.date!==daily[p.start+j].date))problems.push('快照日期与请求不符，未使用错期数据')
    const badPrices=rows.some(r=>![r.close,r.change].every(a=>Array.isArray(a)&&a.length===4&&a.every(Number.isFinite))||r.close.some(x=>x<=0)||r.change.some(x=>Math.abs(x)>100))
    if(badPrices)problems.push('指数行情字段无效')
    const skipped=rows.filter(r=>!validWidth(r))
    const priceOK=!problems.length
    const valid=priceOK&&validWidth(last)
    if(!validWidth(last))problems.push(last.up===null?'上涨家数缺失':'宽度合计超出样本校验范围，隔离原始值')
    if(mode==='fail')problems.push('行情工具调用失败，未复用旧结果')
    const blocked=problems.length>0
    const ok=mode!=='fail'&&priceOK
    const w=valid?ratio(last):null,n=ok?last.change.filter(x=>x>0).length:null
    const state=blocked?'暂缓判断':regime(n,w)
    const ret=(a,j)=>(a.close[j]/first.close[j]-1)*100
    const tail=rows.at(-2)
    const cashOK=ok&&rows.every(r=>Number.isFinite(r.amount)&&r.amount>0)
    const emotionOK=ok&&[last.hot,last.cold].every(x=>Number.isInteger(x)&&x>=0&&x<6000)
    const val=valuation.published<=date?valuation:null
    const ev=events.filter(e=>e.date<=date&&e.date>=daily[p.start].date)
    const s=ok?last.change[2]-last.change[0]:null
    const tools=[
      ()=>[names[i]+' '+sign(last.change[i])+'%',last.close[i].toFixed(2)+' 点 · 四指中 '+n+' 个收涨',names.map((k,j)=>[k,last.close[j].toFixed(2)+' 点 / '+sign(last.change[j])+'%']),'报道所列收盘点位与较前收涨跌幅。收涨数只统计严格大于 0 的指数。'],
      ()=>[valid?w.toFixed(2)+'%':'不可用',valid?'上涨 '+last.up+' 只 · 下跌 '+last.down+' 只':'家数缺失或合计异常',[['上涨',last.up??'缺失'],['下跌',last.down],['平盘',last.flat]],'沪深北三市，单位为只。上涨 ÷（上涨 + 下跌 + 平盘）。合计须在 4,000–6,000 只内，仅适用本样本。','澎湃新闻 · Wind',valid?'正常':'隔离'],
      ()=>[sign(s)+' 个百分点','创业板指减上证指数 · 当日',[['创业板指',sign(last.change[2])+'%'],['上证指数',sign(last.change[0])+'%']],'日涨跌幅之差。指数行业构成不同，只用于近似描述相对风格。'],
      ()=>[cashOK?(last.amount/10000).toFixed(2)+' 万亿元':'缺失',cashOK&&tail?'比上个交易日 '+sign(100*(last.amount/tail.amount-1))+'%':'沪深成交额 · 区间内无可比值',rows.map(r=>[r.date,(r.amount??'缺失')+' 亿元']),'沪深两市成交合计，不含北交所。变化率为末日额 ÷ 前日额 − 1，成交额不代表净流入。','澎湃新闻',cashOK?'正常':'缺失'],
      ()=>[emotionOK?last.hot+' / '+last.cold+' 只':'缺失','涨幅 / 跌幅达 9% 的个股',[['涨幅 ≥ 9%',last.hot??'缺失'],['跌幅 ≥ 9%',last.cold??'缺失']],'沪深北三市，单位为只。极端波动家数用于观察情绪，不能等同涨跌停家数。','澎湃新闻 · 大智慧 VIP',emotionOK?'正常':'缺失'],
      ()=>[last.sector||'无记录','盘面报道摘要 · 非行业排名',[['交易日',date],['报道摘要',last.sector||'无记录']],'从当日收盘报道提取相对表现，未测算行业收益或归因。','澎湃新闻',last.sector?'正常':'缺失'],
      ()=>[val?val.pe+' 倍':'暂无可用值',val?'万得全 A 滚动市盈率 · 10/08':'截至所选日无已发布样本',val?[[val.baseDate,val.base+' 倍'],[val.date,val.pe+' 倍'],['刊发日期',val.published]]:[],'仅作历史背景。无同日连续序列，不用于判断高低估。',val?.source,val?'滞后':'缺失',val?.url,val?.date],
      ()=>[ev.at(-1)?.name||'区间暂无收录',ev.length?'窗口内收录 '+ev.length+' 条 · 非因果归因':'仅有两条政策样本',ev.map(e=>[e.date,e.name]),'收录日期内人工选取的政策节点。未收录不能解释为没有事件。',ev.at(-1)?.source,ev.length?'正常':'缺失',ev.at(-1)?.url,ev.at(-1)?.date]
    ]
    const order=[...new Set([focus[p.topic]??0,0,1,2,3,4,5,6,7])]
    const cards=[]
    for(const id of order){
      let result
      try{
        if(!ok&&id<6)throw Error('未通过行情校验')
        result=tools[id]()
      }catch(e){result=['不可用',e.message,[],'检查数据状态后重试。','澎湃新闻','失败']}
      const [value,note,fields,method,src='澎湃新闻',status='正常',url=id<6?last.url:null,asof=id<6?last.date:null]=result
      cards[id]={id,title:titles[id],value,note,fields,method,src,status,url,asof}
    }
    const issues=cards.filter(c=>c.status!=='正常')
    const confidence=blocked?'无':issues.some(c=>c.id<6)||state==='方向未明'?'低':issues.length||skipped.length||state==='结构分化'?'中':'高'
    const detail=blocked?problems.join('。')+'。':[
      '四个指数中有 '+n+' 个收涨，上涨家数占 '+w.toFixed(2)+'%，两项均达到走强阈值。',
      '四个指数中有 '+n+' 个收涨，上涨家数占 '+w.toFixed(2)+'%，两项均达到走弱阈值。',
      '收涨指数 '+n+' 个，上涨家数占 '+w.toFixed(2)+'%。指数之间或指数与个股之间存在分歧。',
      '四个指数中有 '+n+' 个收涨，但上涨家数占 '+w.toFixed(2)+'%，宽度没有给出同等强度的信号。'
    ][labels.indexOf(state)]
    const tension=blocked?'不能用单一指数或过往快照填补证据缺口。':(n>0&&n<4?'指数表现不一，':'指数方向一致，')+'创业板指相对上证指数'+(s>=0?'领先':'落后')+Math.abs(s).toFixed(2)+' 个百分点。'+(cashOK&&tail?'沪深成交额较前日'+(last.amount>tail.amount?'增加':last.amount===tail.amount?'持平':'减少')+(last.amount===tail.amount?'':Math.abs(100*(last.amount/tail.amount-1)).toFixed(2)+'%')+'。':'')
    const path=ok?rows.map(r=>({date:r.date,pct:ret(r,i),width:validWidth(r)?ratio(r):null,regime:validWidth(r)?regime(r.change.filter(x=>x>0).length,ratio(r)):'隔离'})):[]
    const focusId=order[0]
    const insight=blocked?detail:p.topic==='综合'?detail:p.topic==='历史'?names[i]+(tail?'从首日收盘到末日变化 '+sign(ret(last,i))+'%，首个状态为「'+path[0].regime+'」，末日为「'+state+'」。':'仅一个交易日，无法比较阶段。'):cards[focusId].value+'。'+cards[focusId].note+'。'+[
      '',w>=65?'上涨覆盖范围较广。':w<=35?'下跌占主导。':'尚不能归为普涨或普跌。',tail?'前一日两者相差 '+sign(tail.change[2]-tail.change[0])+' 个百分点。':'只有单日样本。','无法据此推断资金净流向。','两端家数只反映极端变动，不能推断下一日方向。',tail?'前一日观察到'+tail.sector+'。':'仅作定性描述。','缺少同步估值，不能判断当前贵贱。','事件与行情同现不足以确定因果。'
    ][focusId]
    return {p,mode,date,state,confidence,detail,tension,insight,cards,order,path,problems,skipped:skipped.map(r=>r.date),ev,rows:ok?rows:[],n:blocked?null:n,w:blocked?null:w,blocked,issues:issues.map(c=>c.title+'·'+c.status)}
  }
  return {parse,classify,run,regime,short,sign,labels,ruleNotes,examples}
})()
