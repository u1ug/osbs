import {readFileSync,writeFileSync,renameSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import {calculate} from './calculate.mjs'
await delay(Math.min(3000,Number(process.env.TEST_DELAY_MS)||0))
try {
  const output=calculate(readFileSync('input0'))
  for(const [name,data] of Object.entries(output)){
    writeFileSync(name+'.tmp',data)
    renameSync(name+'.tmp',name)
  }
} catch(e){
  console.error(e.code?'Ошибка файловой системы':e.message)
  process.exitCode=e.invalid?2:1
}
