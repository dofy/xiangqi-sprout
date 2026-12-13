import {xiang} from './src/variant.ts'
import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import {mkdirSync,copyFileSync} from 'node:fs'
mkdirSync('public/engine',{recursive:true})
for(const path of (xiang?['Copying.txt']:['bin/stockfish-19-lite-single.js','bin/stockfish-19-lite-single.wasm','Copying.txt'])){
 copyFileSync('node_modules/stockfish/'+path,'public/engine/'+path.split('/').pop())
}
export default defineConfig({plugins:[react()],server:{proxy:{'/api':{target:'http://127.0.0.1:8787',ws:true},'/auth':'http://127.0.0.1:8787'}}})
