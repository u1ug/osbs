function invalid(message){
  throw Object.assign(Error(message),{invalid:true})
}

export function calculate(buffer){
  let text
  try {
    text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(buffer)
  } catch { invalid('Файл должен быть в UTF-8') }
  const puzzle=text.replace(/\r\n?/g,'\n').replace(/\n$/,'').split('\n')
  if(puzzle.length!==9 || puzzle.some(row=>!/^\d{9}$/.test(row)))
    invalid('Нужно ровно 9 строк по 9 цифр без пробелов')

  const cells=Array.from(puzzle.join(''),Number)
  // 27 масок занятых цифр, по три группы для каждой клетки.
  const masks=Array(27).fill(0)
  const groups=cells.map((_,i)=>[Math.floor(i/9),9+i%9,18+3*Math.floor(i/27)+Math.floor(i%9/3)])
  for(const [i,d] of cells.entries()){
    if(!d) continue
    for(const g of groups[i]){
      if(masks[g] & (1<<d)){
        const kind=['строке','столбце','квадрате'][Math.floor(g/9)]
        invalid('Повтор цифры '+d+' в '+kind+' №'+(g%9+1))
      }
      masks[g]|=1<<d
    }
  }

  let count=0, solution=null
  function search(){
    let best=-1, options=0, min=10
    for(let i=0;i<81;i++){
      if(cells[i]) continue
      const [r,c,b]=groups[i]
      const allowed=0x3fe & ~(masks[r]|masks[c]|masks[b])
      if(!allowed) return
      let n=0
      for(let bits=allowed;bits;bits&=bits-1) n++
      if(n<min){ best=i; options=allowed; min=n }
    }
    if(best===-1){
      count++
      solution??=cells.join('').match(/.{9}/g)
      return
    }
    while(options && count<2){
      const bit=options & -options
      options^=bit
      cells[best]=31-Math.clz32(bit)
      for(const g of groups[best]) masks[g]|=bit
      search()
      for(const g of groups[best]) masks[g]^=bit
      cells[best]=0
    }
  }
  search()
  const report={puzzle,classification:['none','unique','multiple'][count],
    solutionsFound:count,solution,firstCell:solution?Number(solution[0][0]):null}
  const files={'sudoku-report.json':JSON.stringify(report,null,2)+'\n'}
  if(solution) files['solution.txt']=solution.join('\n')+'\n'
  return files
}
