// Static vertex colors travel as packed RGB/material pages until Verdant needs its float buffer.
export function storeColors(bytes,hw) {
  if(bytes.length!==hw.color_span(bytes.length/4))throw Error('vTensor refused the color layout');
  const pages=[];
  for(let start=0;start<bytes.length;start+=4096){
    const block=bytes.subarray(start,start+4096);
    const words=new Uint32Array(block.buffer,block.byteOffset,block.length/4);
    const table=[...new Set(words)];
    const kind=hw.color_page(block.length,table.length);
    if(kind===0)pages.push({kind,count:words.length,table:Uint32Array.of(words[0])});
    else if(kind===2){
      const codes=new Map(table.map((word,i)=>[word,i]));
      pages.push({kind,table:Uint32Array.from(table),codes:Uint8Array.from(words,w=>codes.get(w))});
    }else if(kind===3)pages.push({kind,words:words.slice()});
    else throw Error('vRAM refused a color page');
  }
  return pages;
}
export function unpackColors(pages,count){
  const bytes=new Uint8Array(count*4),out=new Uint32Array(bytes.buffer);
  let at=0;
  for(const page of pages){
    if(page.kind===0){out.fill(page.table[0],at,at+page.count);at+=page.count;}
    else if(page.kind===2){for(const code of page.codes)out[at++]=page.table[code];}
    else{out.set(page.words,at);at+=page.words.length;}
  }
  if(at!==count)throw Error('Incomplete vertex transfer');
  const floats=new Float32Array(count*3);
  for(let i=0;i<count;i++){
    floats[i*3]=bytes[4*i+3]+bytes[4*i]/256;
    floats[i*3+1]=bytes[4*i+1]/255;floats[i*3+2]=bytes[4*i+2]/255;
  }
  return floats;
}
