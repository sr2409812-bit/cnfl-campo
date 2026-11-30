const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

// Guardia del service worker (auditoría semanal 2026-W48).
// Sin señal, sw.js responde desde la caché ignorando `?v=` (cachedIgnoringQuery):
// todo archivo propio que cargue una página debe estar precargado, y cada
// archivo debe pedirse con un solo `?v=` en todas las páginas (issue #62).
const ROOT=path.join(__dirname,'..');
const sw=fs.readFileSync(path.join(ROOT,'sw.js'),'utf8');
const block=sw.slice(sw.indexOf('CORE_ASSETS'),sw.indexOf('OPTIONAL_ASSETS'));
const core=[...block.matchAll(/'\.\/([^']*)'/g)].map(m=>m[1]).filter(Boolean);
const pages=fs.readdirSync(ROOT).filter(f=>f.endsWith('.html'));

function localRefs(html){
  const refs=[];
  for(const m of html.matchAll(/<(?:script|link)\b[^>]*?(?:src|href)=["']([^"'#]+)["']/gi)){
    const url=m[1];
    if(/^(?:[a-z]+:|\/\/)/i.test(url))continue;
    const [file,query='']=url.replace(/^\.\//,'').split('?');
    if(/\.(?:js|css|json)$/.test(file))refs.push({file,version:(query.match(/(?:^|&)v=([^&]+)/)||[])[1]||''});
  }
  return refs;
}

test('sw.js: cada archivo de CORE_ASSETS existe en el repo',()=>{
  assert.ok(core.length>0,'no se encontró CORE_ASSETS');
  assert.deepEqual(core.filter(f=>!fs.existsSync(path.join(ROOT,f))),[]);
});

test('sw.js: todo script, hoja de estilo o manifiesto propio que cargue una página precargada está en CORE_ASSETS',()=>{
  const missing=[];
  for(const page of pages.filter(p=>core.includes(p))){
    const html=fs.readFileSync(path.join(ROOT,page),'utf8');
    for(const {file} of localRefs(html))if(!core.includes(file))missing.push(page+' → '+file);
  }
  assert.deepEqual(missing,[]);
});

test('páginas: cada archivo propio se pide con un solo ?v= en todas las páginas',()=>{
  const versions=new Map();
  for(const page of pages){
    const html=fs.readFileSync(path.join(ROOT,page),'utf8');
    for(const {file,version} of localRefs(html)){
      if(!versions.has(file))versions.set(file,new Map());
      const byVersion=versions.get(file);
      byVersion.set(version,[...(byVersion.get(version)||[]),page]);
    }
  }
  const mixed=[...versions].filter(([,v])=>v.size>1)
    .map(([file,v])=>file+': '+[...v].map(([ver,ps])=>(ver||'(sin v)')+' en '+ps.join(', ')).join(' | '));
  assert.deepEqual(mixed,[]);
});
