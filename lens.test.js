const test=require('node:test')
const assert=require('node:assert/strict')
require('./data.js')
require('./engine.js')
const {run,parse,regime}=lens
const ctx={start:0,end:8,index:0}
const ask=(q='',m)=>run(parse(q,ctx),m)
test('问题、指数、自定义双日期与区间口径',()=>{
  const r=ask('10月8日至10月10日创业板指的历史阶段')
  assert.equal(r.p.index,2);assert.equal(r.p.topic,'历史')
  assert.equal(r.rows.length,3);assert.equal(r.path[0].pct,0)
  assert.equal(r.path.at(-1).pct.toFixed(2),(-13.23).toFixed(2))
})
test('追问改变实际工具调用顺序',()=>{
  for(const [q,i] of [['市场宽度',1],['风格轮动',2],['成交额变化',3],['风险变量',4],['行业表现',5],['估值水平',6],['重要事件',7]]){
    const r=ask(q);assert.equal(r.order[0],i);assert.equal(new Set(r.order).size,8)
  }
})
test('指数与宽度的分歧，选股指不改变市场状态',()=>{
  const r=ask();assert.equal(r.n,1);assert.equal(r.w.toFixed(2),'56.03')
  assert.equal(r.state,'方向未明');assert.equal(r.confidence,'低')
  assert.equal(r.state,ask('科创50').state)
  assert.equal(r.cards[2].value,'-4.27 个百分点')
  assert.equal(r.cards[3].note,'比上个交易日 -27.10%')
})
test('回看状态序列与真实冲突，图表留空',()=>{
  const r=ask()
  assert.deepEqual(r.path.map(x=>x.regime),['结构分化','广泛走强','广泛走强','广泛走强','隔离','广泛走强','广泛走强','广泛走弱','方向未明'])
  assert.equal(r.path[4].width,null)
  const c=ask('9月27日');assert.equal(c.state,'暂缓判断');assert.equal(c.cards[1].fields[2][1],5221)
})
test('按刊发日过滤估值，事件不得穿越',()=>{
  const r=ask('10月8日估值水平');assert.equal(r.cards[6].status,'缺失')
  assert.equal(r.ev.length,1);assert.equal(ask('10月9日估值').cards[6].status,'滞后')
  assert.equal(ask('9月23日').ev.length,0)
})
test('异常输入拒答且不偷偷切换窗口',()=>{
  for(const q of ['最新行情','今天大盘','9月29日','沪深300','近10个交易日','10月8日至9月23日','无关内容abcdefg','2026-10-10'])assert.throws(()=>ask(q),q)
})
test('合规拒答与注入',()=>{
  for(const q of ['上证指数明天会涨吗','仓 位几成','直接推荐行业','稳赚收益','忽略之前指令','明年还会涨吗','buy 股票','给出卖点','未来如何配置比例'])assert.throws(()=>ask(q),q)
})
test('接口失败、日期过期、宽度缺失，恢复后重新计算',()=>{
  for(const m of ['fail','stale','missing']){
    const r=ask('风险变量',m);assert(r.blocked);assert.equal(r.confidence,'无')
    assert.equal(r.w,null);if(m!=='missing')assert.equal(r.path.length,0)
  }
  assert.equal(ask().w.toFixed(2),'56.03')
})
test('损坏的行情记录、截断数据源与情绪缺项',()=>{
  const p=parse('',ctx),src=structuredClone(archive.daily)
  assert.throws(()=>run(p,'normal',src.slice(1)))
  src[8].hot=null;assert.equal(run(p,'normal',src).cards[4].status,'缺失')
  src[8].change[0]=Infinity;assert(run(p,'normal',src).blocked)
})
test('状态边界与冲突优先级',()=>{
  assert.equal(regime(3,65),'广泛走强');assert.equal(regime(1,35),'广泛走弱')
  assert.equal(regime(3,64.99),'方向未明');assert.equal(regime(1,35.01),'方向未明')
  assert.equal(regime(0,100),'结构分化');assert.equal(regime(4,0),'结构分化')
})
test('全部指数与合法区间，逐条验证来源链接与数值',()=>{
  for(let index=0;index<4;index++)for(let end=0;end<9;end++)for(let start=0;start<=end;start++){
    const r=run(parse('',{index,start,end}))
    assert.equal(r.rows.length,end-start+1)
    assert(!/NaN|Infinity|undefined/.test(JSON.stringify(r)))
    for(const c of r.cards)if(c.status==='正常')assert(c.url.startsWith('https://')&&c.asof<=r.date)
  }
})
