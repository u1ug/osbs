import express from 'express'
import multer from 'multer'
import {mkdir,writeFile,rm} from 'node:fs/promises'
import {db,dir,log,now} from './db.mjs'
const app=express()
const upload=multer({limits:{files:1,fileSize:10485761,fields:1,fieldSize:4096,parts:6}}).array('files',1)
app.use(express.static('public'))
app.get('/api/health',(req,res)=>res.json({status:'ok',version:'1.0.0',topic:'52'}))
app.post('/api/jobs',(req,res,next)=>upload(req,res,e=>{
  if(!e) return next()
  const large=['LIMIT_FILE_SIZE','LIMIT_FIELD_VALUE','LIMIT_FILE_COUNT'].includes(e.code)
  res.status(large?413:400).json({message:'Проверьте форму. Нужен один файл до 10 МиБ и поле params.'})
}),async(req,res)=>{
  let params
  try {params=JSON.parse(req.body?.params)} catch {}
  if(!params || typeof params!=='object'||Array.isArray(params)||Object.keys(params).length)
    return res.status(400).json({message:'Для темы 52 params должен быть {}'})
  if(req.files?.length!==1 || req.files.some(f=>f.fieldname!=='files'))
    return res.status(400).json({message:'Нужен один файл'})
  if(req.files.some(f=>f.size>10485760)) return res.status(413).json({message:'Лимит 10 МиБ'})
  const id=crypto.randomUUID(), path=dir+'/'+id
  await mkdir(path)
  try {
    const files=[]
    for(const [i,f] of req.files.entries()){
      await writeFile(path+'/input'+i,f.buffer)
      files.push({name:Buffer.from(f.originalname,'latin1').toString(),size:f.size})
    }
    db.prepare("INSERT INTO jobs(id,state,createdAt,files,params) VALUES(?,'queued',?,?,?)")
      .run(id,now(),JSON.stringify(files),'{}')
  }catch(e){
    await rm(path,{recursive:true})
    throw e
  }
  log(id,'queued')
  res.status(202).json({id,state:'queued'})
})
function decode(row){
  for(const key of ['files','params','error','results']) row[key]=JSON.parse(row[key])
  return row
}
app.get('/api/jobs',(req,res)=>res.json({jobs:db.prepare('SELECT * FROM jobs ORDER BY rowid DESC LIMIT 100').all().map(decode)}))
app.use('/api/jobs/:id',(req,res,next)=>{
  const row=db.prepare('SELECT * FROM jobs WHERE id=?').get(req.params.id)
  if(!row) return res.status(404).json({message:'Задание не найдено'})
  req.job=decode(row)
  next()
})
app.get('/api/jobs/:id',(req,res)=>res.json(req.job))
app.get('/api/jobs/:id/results/:name',(req,res)=>{
  const file=req.job.results.find(r=>r.name===req.params.name)
  if(!file) return res.status(404).json({message:'Результат недоступен'})
  res.download(dir+'/'+req.job.id+'/'+file.name)
})
app.use((err,req,res,next)=>{
  if(res.headersSent) return next(err)
  console.error(err.code)
  res.status(err.status||500).json({message:'Ошибка запроса или хранилища'})
})
app.listen(Number(process.env.PORT||3000),'127.0.0.1')
