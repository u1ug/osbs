import {DatabaseSync} from 'node:sqlite'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
export const dir=resolve(process.env.DATA_DIR||'data')
mkdirSync(dir,{recursive:true})
export const db=new DatabaseSync(dir+'/jobs.sqlite')
db.exec(`PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,state TEXT,createdAt TEXT,startedAt TEXT,finishedAt TEXT,
files TEXT, params TEXT, error TEXT, results TEXT DEFAULT '[]');`)
export const now=()=>new Date().toISOString()
export const log=(id,event,details={})=>console.log(JSON.stringify({time:now(),id,event,...details}))
