import sys,importlib,time,numpy as np
sys.path.insert(0,'.');import bpy
nm=sys.argv[1];h=float(sys.argv[2]);NT=int(sys.argv[3]);SZ=int(sys.argv[4]);OUT='./';t=time.time()
B,G={'yi':((.27,.34,.27),(.13,.24,.2)),'sejong':((.86,.58,.19),(.42,.25,.07)),'haetae':((.8,.78,.72),(.5,.49,.44)),'ship':((.36,.37,.3),(.14,.2,.17))}[nm]
c=importlib.import_module(nm).build(h);v,f,ao,cv=c.mesh();print('mesh',len(f),time.time()-t)
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
def mk(name,v,f):
    m=bpy.data.meshes.new(name);V=np.stack([v[:,0],-v[:,2],v[:,1]],1).astype(np.float32);m.vertices.add(len(V));m.vertices.foreach_set('co',V.ravel());m.loops.add(len(f)*3);m.loops.foreach_set('vertex_index',f.ravel().astype(np.int32));m.polygons.add(len(f));m.polygons.foreach_set('loop_start',np.arange(0,len(f)*3,3,dtype=np.int32));m.update(calc_edges=True);m.shade_smooth();o=bpy.data.objects.new(name,m);S.collection.objects.link(o);return o
hi=mk('hi',v,f);m=hi.data
# 청동: 움푹한 곳은 녹청, 모서리는 닳아서 밝게, 얼룩과 빗물 자국
q=ao[:,None];B=np.array(B);G=np.array(G);n=.5+.5*np.sin(v[:,0]*7+2*np.sin(v[:,1]*3.1+v[:,2]*5))*np.sin(v[:,2]*9+v[:,1]*1.3);col=G*(1-q)+B*q;col=col*(.42+.66*q)*(.92+.16*n[:,None])*(1+.75*(cv[:,None]**2))
A=m.color_attributes.new('Col','FLOAT_COLOR','POINT');A.data.foreach_set('color',np.concatenate([np.clip(col,0,1),np.ones((len(v),1))],1).astype(np.float32).ravel())
M=bpy.data.materials.new('h');M.use_nodes=True;N=M.node_tree;N.nodes.clear();a=N.nodes.new('ShaderNodeVertexColor');a.layer_name='Col';e=N.nodes.new('ShaderNodeEmission');u=N.nodes.new('ShaderNodeOutputMaterial');N.links.new(a.outputs[0],e.inputs[0]);N.links.new(e.outputs[0],u.inputs[0]);m.materials.append(M)
lo=hi.copy();lo.data=m.copy();lo.name='lo';S.collection.objects.link(lo);lo.data.materials.clear()
bpy.context.view_layer.objects.active=lo;[o.select_set(False) for o in S.objects];lo.select_set(True)
d=lo.modifiers.new('d','DECIMATE');d.ratio=NT/len(f);bpy.ops.object.modifier_apply(modifier='d');print('low',len(lo.data.polygons),time.time()-t)
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.003);bpy.ops.object.mode_set(mode='OBJECT');lo.data.shade_smooth()
L=bpy.data.materials.new('l');L.use_nodes=True;N=L.node_tree;lo.data.materials.append(L);P=N.nodes['Principled BSDF'];im={}
for k in ('color','normal'):
    I=bpy.data.images.new(nm+'_'+k,SZ,SZ);I.colorspace_settings.name='sRGB' if k=='color' else 'Non-Color';x=N.nodes.new('ShaderNodeTexImage');x.image=I;im[k]=x
S.render.engine='CYCLES';S.cycles.samples=1;hi.select_set(True);lo.select_set(True);bpy.context.view_layer.objects.active=lo
for k,ty in (('color','EMIT'),('normal','NORMAL')):
    N.nodes.active=im[k];bpy.ops.object.bake(type=ty,use_selected_to_active=True,cage_extrusion=.045,max_ray_distance=.12,margin=6);print(k,time.time()-t)
N.links.new(im['color'].outputs[0],P.inputs['Base Color']);nn=N.nodes.new('ShaderNodeNormalMap');N.links.new(im['normal'].outputs[0],nn.inputs['Color']);N.links.new(nn.outputs[0],P.inputs['Normal'])
for k in im:
    I=im[k].image;I.filepath_raw=OUT+nm+'_'+k+'.png';I.file_format='PNG';I.save()
hi.select_set(False);lo.select_set(True);lo.name=nm;bpy.ops.export_scene.gltf(filepath=OUT+nm+'.glb',use_selection=True,export_format='GLB',export_image_format='WEBP',export_image_quality=82,export_apply=True,export_materials='EXPORT');print('glb',time.time()-t)
