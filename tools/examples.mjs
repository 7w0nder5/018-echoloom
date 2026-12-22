import { writeFileSync } from 'node:fs'
import { cases,preset,writeProject } from '../src/project.mjs'
for(const [id] of cases)writeFileSync(new URL('../examples/'+id+'.json',import.meta.url),writeProject(preset(id)))
