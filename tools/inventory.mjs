import { readdirSync,writeFileSync } from 'node:fs'
const paths=['README.md','README.en.md','package.json','cli.mjs']
function collect(dir){
  for(const x of readdirSync(dir,{withFileTypes:true})){
    if(x.name==='__pycache__')continue
    const path=dir+'/'+x.name
    if(x.isDirectory())collect(path)
    else if(x.isFile() && /^[\w./-]+\.(?:png|mjs|html|css|md|txt|py|sv|json|jsonl|csv|cpp|hpp)$/.test(path))
      paths.push(path)
    else throw Error('Review file '+path)
  }
}
for(const dir of ['src','web','docs','examples','tests','tools','validation','rtl'])collect(dir)
if(!paths.includes('tools/distribution.txt'))paths.push('tools/distribution.txt')
writeFileSync('tools/distribution.txt',paths.sort().join('\n')+'\n')
