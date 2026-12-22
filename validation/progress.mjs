import { endurance,holdout } from './checks.mjs'
import { inversion } from './inversion.mjs'
console.log(JSON.stringify({ray:endurance(true),detection:holdout(true,false),inverse:inversion(true)?.count??'complete'}))
