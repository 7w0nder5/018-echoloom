import { existsSync,readFileSync,writeFileSync } from 'node:fs'
import { inversion } from '../validation/inversion.mjs'
const read=path=>JSON.parse(readFileSync('validation/'+path+'.json','utf8'))
const ready=key=>existsSync('validation/'+key+'/result.json')
const soak=ready('continuous')?{config:read('continuous/config'),...read('continuous/result')}:null
const blind=ready('blind')?{config:read('blind/config'),thresholds:read('blind/thresholds'),...read('blind/result')}:null
const inverse=ready('inverse')?inversion():null
const curves=ready('curves')?read('curves/result').curves:null
const records={soak,blind,inverse,curves,poseTransfer:read('pose-transfer'),interior:read('interior')}
writeFileSync('src/evidence.mjs',Object.entries(records).map(([name,data])=>'export const '+name+'='+JSON.stringify(data)+'\n').join(''))
