const fs=require('fs');const [,,src,dst,sub]=process.argv;const b=fs.readFileSync(src);
const pe=b.readUInt32LE(0x3c);if(b.toString('latin1',pe,pe+4)!=='PE\0\0')throw new Error('not PE');
const off=pe+24+68;console.log('was',b.readUInt16LE(off));b.writeUInt16LE(Number(sub),off);fs.writeFileSync(dst,b);
