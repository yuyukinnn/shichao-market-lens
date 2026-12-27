require('./data.js')
require('./engine.js')
const ctx={start:0,end:8,index:0}
const records=['','9月27日','10月8日估值','10月8日至10月10日创业板指的历史阶段','风险变量'].map(q=>{
  const {p,state,confidence,detail,order,cards,skipped,insight}=lens.run(lens.parse(q,ctx))
  return {q,p,state,confidence,detail,order,cards,skipped,insight}
})
console.log(JSON.stringify(records,null,2))
