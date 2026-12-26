import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {calculate} from './calculate.mjs'
const puzzle=readFileSync('../fixtures/52/puzzle.txt','utf8')
const expected=JSON.parse(readFileSync('../cases/52/expected.json')).facts
const solve=s=>JSON.parse(calculate(Buffer.from(s))['sudoku-report.json'])
const blank=('000000000\n').repeat(9)
test('Контрольный пример',()=>{
  const report=solve(puzzle)
  for(const key in expected) assert.deepEqual(report[key],expected[key])
})
test('Ещё две пустые клетки и CRLF',()=>{
  assert.deepEqual(solve(puzzle.trim().replace('34','00').replaceAll('\n','\r\n')).solution,expected.solution)
})
test('Нет решений без исходных повторов',()=>{
  const input=blank.replace('000000000\n000','123456780\n000').replace('000000\n','000009\n')
  assert.equal(solve(input).classification,'none')
  assert.deepEqual(Object.keys(calculate(Buffer.from(input))),['sudoku-report.json'])
})
test('Пустое поле, остановка после второго решения',()=>{
  const r=solve(blank)
  assert.equal(r.classification,'multiple')
  assert.equal(r.solutionsFound,2)
  const rows=r.solution
  for(let i=0;i<9;i++){
    const box=rows.slice(i-i%3,i-i%3+3).map(row=>row.slice(i%3*3,i%3*3+3)).join('')
    for(const group of [rows[i],rows.map(row=>row[i]).join(''),box])
      assert.equal([...group].sort().join(''),'123456789')
  }
})
for(const [i,name] of [[1,'строке'],[27,'столбце'],[10,'квадрате']])
  test('Повтор в '+name,()=>{
    const s=[...blank.trim().split('\n').join('')]
    s[0]=s[i]='1'
    assert.throws(()=>solve(s.join('').match(/.{9}/g).join('\n')),new RegExp(name))
  })
test('Строгий формат',()=>{
  for(const s of ['',blank+'\n',' '+blank,'\ufeff'+blank,blank.replace('0','.'),Buffer.of(255)])
    assert.throws(()=>solve(s),{invalid:true})
})
