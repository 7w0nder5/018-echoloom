import { readFileSync } from 'node:fs'
import { wallCheck } from '../src/wall.mjs'

const {train,test,pitch}=JSON.parse(readFileSync(0,'utf8'))
console.log(JSON.stringify(wallCheck(train,test,pitch)))
