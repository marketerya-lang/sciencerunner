import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {weld,quantize,prune,dedup} from '@gltf-transform/functions';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);const [,,a,b,flat]=process.argv;const d=await io.read(a);
for(const m of d.getRoot().listMeshes())for(const p of m.listPrimitives()){if(flat){p.setAttribute('NORMAL',null);p.setAttribute('TEXCOORD_0',null)}for(const k of p.listSemantics())if(!['POSITION','NORMAL','TEXCOORD_0',...(flat?['COLOR_0']:[])].includes(k))p.setAttribute(k,null)}
await d.transform(weld(),quantize({quantizePosition:14,quantizeNormal:8,quantizeTexcoord:13,quantizeColor:8}),dedup(),prune());await io.write(b,d)
for(const m of d.getRoot().listMeshes())console.log(m.getName(),m.listPrimitives().map(p=>p.getAttribute('POSITION').getCount()+'v '+p.getIndices().getCount()/3+'t '+p.listSemantics()).join())
