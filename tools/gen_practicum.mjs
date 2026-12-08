// Собирает js/course3.js (модуль «Практикум») из генератора: в приложении — готовые данные, без вычислений при запуске
import fs from 'fs';
import { PRACTICUM_MODULE } from './practicum_gen.mjs';
const out = `// Сгенерировано tools/gen_practicum.mjs — не редактировать вручную. Ответы вычислены правилами шахмат.\nexport const PRACTICUM_MODULE = ${JSON.stringify(PRACTICUM_MODULE)};\n`;
fs.writeFileSync(new URL('../js/course3.js', import.meta.url), out); console.log('course3.js', out.length, 'bytes');
