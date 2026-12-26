import {execFile} from 'node:child_process'
import {statSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {DatabaseSync} from 'node:sqlite'
import {db,dir,now,log} from './db.mjs'

// Отдельный файл блокировки не мешает API обращаться к очереди.
const lock=new DatabaseSync(dir+'/worker.lock')
lock.exec('BEGIN EXCLUSIVE')
const limit=Number(process.env.MAX_CONCURRENT_JOBS||1)
const timeout=Number(process.env.JOB_TIMEOUT_MS||120000)
if(![limit,timeout].every(n=>Number.isSafeInteger(n)&&n>0&&n<=2147483647)) throw Error('Ошибка конфигурации')
const claim=db.prepare(`UPDATE jobs SET state='running',startedAt=? WHERE rowid=(
 SELECT rowid FROM jobs WHERE state='queued' ORDER BY createdAt,rowid LIMIT 1) RETURNING id`)
function finish(id,error,results=[]){
  const state=error?'failed':'succeeded'
  db.prepare('UPDATE jobs SET state=?,finishedAt=?,error=?,results=? WHERE id=?')
    .run(state,now(),JSON.stringify(error),JSON.stringify(results),id)
  log(id,state,{error})
}
for(const {id} of db.prepare("SELECT id FROM jobs WHERE state='running'").all())
  finish(id,{code:'interrupted',message:'Обработчик был остановлен'})
let active=0
function run(id){
  const cwd=dir+'/'+id
  active++
  const child=execFile(process.execPath,['--max-old-space-size=512',fileURLToPath(new URL('./child.mjs',import.meta.url))],
    {cwd,timeout,killSignal:'SIGKILL'},(err,stdout,stderr)=>{
      active--
      if(err) return finish(id,err.killed?{code:'timeout',message:'Истекло время расчёта'}:
        {code:err.code===2?'invalid_puzzle':'processing',message:stderr.trim().slice(0,250)||'Расчёт прерван'})
      let results
      try {
        const report=JSON.parse(readFileSync(cwd+'/sudoku-report.json','utf8'))
        results=['sudoku-report.json',...(report.solution?['solution.txt']:[])].map(name=>({
          name,size:statSync(cwd+'/'+name).size,url:'/api/jobs/'+id+'/results/'+name
        }))
      }catch{return finish(id,{code:'output',message:'Нет результата'})}
      finish(id,null,results)
    })
  log(id,'running',{pid:child.pid})
}
setInterval(()=>{
  while(active<limit){
    const job=claim.get(now())
    if(!job) break
    run(job.id)
  }
},200)
