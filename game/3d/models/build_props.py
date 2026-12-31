"""배경 소품 (Blender 5.3). 면이 각진 로우폴리 + 꼭짓점 색(붓으로 칠한 듯한 명암). 좌표는 y가 위."""
import sys,os,math,numpy as np,bpy,bmesh
from mathutils import Vector,noise
OUT=os.path.abspath(sys.argv[1]);rng=np.random.default_rng(3)
bpy.ops.wm.read_factory_settings(use_empty=True)
H=lambda c:np.array([int(c[i:i+2],16)/255 for i in (1,3,5)])
def prim(fn,**k):
    bm=bmesh.new();fn(bm,**k);bmesh.ops.triangulate(bm,faces=bm.faces);bm.verts.ensure_lookup_table()
    v=np.array([(q.co.x,q.co.z,-q.co.y) for q in bm.verts],np.float64);f=np.array([[q.index for q in t.verts] for t in bm.faces]);bm.free();return v,f
ico=lambda sub,r=1:prim(bmesh.ops.create_icosphere,subdivisions=sub,radius=r)
def cyl(seg,r1,r2,h,cap=True):
    v,f=prim(bmesh.ops.create_cone,cap_ends=cap,cap_tris=True,segments=seg,radius1=r1,radius2=max(r2,1e-4),depth=h);v[:,1]+=h/2;return v,f
def nz(v,fq,amp,seed=0):
    return np.array([noise.noise(Vector((p*fq+seed).tolist())) for p in v])*amp
def bump(v,fq,amp,seed=0):
    n=v/np.maximum(1e-6,np.linalg.norm(v,axis=1,keepdims=True));return v+n*nz(v,fq,amp,seed)[:,None]
def rot(v,ax,a):
    c,s=math.cos(a),math.sin(a);i,j=[(1,2),(2,0),(0,1)][ax];w=v.copy();w[:,i]=c*v[:,i]-s*v[:,j];w[:,j]=s*v[:,i]+c*v[:,j];return w
class Obj:
    def __init__(s):s.V=[];s.C=[]
    def add(s,vf,col,pos=(0,0,0),sc=(1,1,1),grad=None,fn=None):
        v,f=vf;v=v*np.array(sc)+np.array(pos);t=v[f];c=np.tile(H(col) if isinstance(col,str) else col,(len(f),1))
        if fn is not None:c=fn(t.mean(1),c)
        s.V.append(t);s.C.append(c);return s
    def make(s,name,light=1.0,jit=.045,ao=.3):
        t=np.concatenate(s.V);c=np.concatenate(s.C);n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]);n/=np.maximum(1e-9,np.linalg.norm(n,axis=1,keepdims=True))
        L=np.array([.35,.82,.45]);L/=np.linalg.norm(L);y=t[:,:,1];y0,y1=y.min(),y.max()
        sh=.66+.34*np.clip(n@L,0,1)+.07*n[:,1];hg=(1-ao)+ao*np.clip((y.mean(1)-y0)/max(1e-6,y1-y0),0,1)**.7          # 위는 밝게, 아래·안쪽은 어둡게
        k=(sh*hg*light*(1+rng.uniform(-jit,jit,len(t))))[:,None];cc=np.clip(c*k+np.array([.02,.01,-.02])*(n[:,1:2]),0,1)
        m=bpy.data.meshes.new(name);nv=len(t)*3;co=t.reshape(-1,3);co=np.stack([co[:,0],-co[:,2],co[:,1]],1)
        m.vertices.add(nv);m.vertices.foreach_set('co',co.ravel());m.loops.add(nv);m.loops.foreach_set('vertex_index',np.arange(nv,dtype=np.int32));m.polygons.add(len(t));m.polygons.foreach_set('loop_start',np.arange(0,nv,3,dtype=np.int32));m.update(calc_edges=True)
        a=m.color_attributes.new('Col','FLOAT_COLOR','CORNER');a.data.foreach_set('color',np.concatenate([np.repeat(cc,3,0),np.ones((nv,1))],1).ravel());m.color_attributes.active_color=a;m.color_attributes.render_color_index=0
        o=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(o);print(name,len(t));return o
W='#ffffff'
# 활엽수: 줄기 + 가지, 잎 뭉치(흰색 바탕 → 게임에서 계절 색을 입힌다)
o=Obj();o.add(cyl(6,.22,.12,2.6),'#6b4a34');o.add((rot(cyl(5,.09,.05,1.3)[0],2,-.8),cyl(5,.09,.05,1.3)[1]),'#6b4a34',(0,1.7,0));o.add((rot(cyl(5,.08,.04,1.1)[0],2,.9),cyl(5,.08,.04,1.1)[1]),'#6b4a34',(0,2.0,0));o.make('trunk',ao=.25)
for nm,blobs in (('crownA',[(0,3.3,0,1.6,1.35),(1.0,3.0,.3,1.0,.9),(-.9,3.1,-.4,1.05,.9),(.2,4.2,-.2,1.05,.95),(-.2,3.0,1.0,.95,.8)]),('crownB',[(0,3.6,0,1.25,1.7),(.6,3.0,.5,.95,1.0),(-.7,3.2,-.3,.9,1.1),(0,4.9,0,.8,.9)])):
    o=Obj()
    for i,(x,y,z,r,h) in enumerate(blobs):
        v,f=ico(1);v=bump(v,1.3,.24,i*3.1);o.add((v,f),W,(x,y,z),(r,h,r))
    o.make(nm,ao=.42)
# 소나무: 층층이 쌓은 들쭉날쭉한 원뿔, 눈 덮개는 따로
def tier(r,h,seg=9,jag=.2,seed=0):
    v,f=cyl(seg,r,0,h);a=np.arctan2(v[:,2],v[:,0]);low=v[:,1]<h*.5;k=1+jag*np.sin(a*seg/2*2+seed)*low;v[:,0]*=k;v[:,2]*=k;v[:,1]-=low*.12*np.sin(a*3+seed);return v,f
o=Obj().add(cyl(6,.2,.14,1.4),'#6b4a34');p=Obj()
for i,(y,r,h) in enumerate([(1.0,1.75,2.1),(2.2,1.4,1.9),(3.3,1.05,1.7),(4.3,.7,1.5)]):
    o.add(tier(r,h,9,.22,i),'#3f6b3f',(0,y,0),fn=lambda c,cl:cl*(1+.25*np.clip(np.hypot(c[:,0],c[:,2])/1.6,0,1))[:,None])
    v,f=tier(r*.86,h*.8,9,.3,i+.5);p.add((v,f),'#f7fbff',(0,y+h*.2+.05,0))
o.make('pine',ao=.2);p.make('pineSnow',1.04,.02,.12)
# 잎이 진 나무
o=Obj()
def branch(o,p,d,L,r,depth):
    v,f=cyl(4,r,r*.6,L,False);ax=np.cross([0,1,0],d);s=np.linalg.norm(ax);a=math.atan2(s,d[1])
    if s>1e-6:
        ax/=s;K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]);R=np.eye(3)+math.sin(a)*K+(1-math.cos(a))*K@K;v=v@R.T
    o.add((v,f),'#7a6352',p);e=np.array(p)+np.array(d)*L
    if depth:
        for k in range(2 if depth<2 else 3):
            nd=np.array(d)+rng.normal(0,.55,3)+[0,.25,0];nd/=np.linalg.norm(nd);branch(o,e*1.0,nd,L*.68,r*.6,depth-1)
branch(o,(0,0,0),(0,1,0),2.1,.2,2);o.make('bare',ao=.2)
# 바위
for nm,sd,sc in (('rockA',1.3,(1.2,.8,1.0)),('rockB',7.7,(.9,1.1,1.3))):
    v,f=ico(2);v=bump(v,1.1,.38,sd);v=bump(v,3.1,.1,sd);v=v*np.array(sc);v[:,1]=np.maximum(v[:,1],-.25)+.25;Obj().add((v,f),'#b8b0a2').make(nm,ao=.5,jit=.07)
# 눈사람
o=Obj().add(ico(2,.62),'#f9fcff',(0,.5,0),(1,.92,1)).add(ico(2,.44),'#f9fcff',(0,1.28,0)).add(ico(2,.3),'#f9fcff',(0,1.86,0))
o.add(cyl(6,.055,0,.34),'#f08a2c',(0,1.86,.26),fn=None);o.V[-1]=rot(o.V[-1].reshape(-1,3)-[0,1.86,.26],0,math.pi/2).reshape(-1,3,3)+[0,1.86,.26]
for x,y,z,r in [(-.1,1.95,.27,.035),(.1,1.95,.27,.035),(0,1.4,.43,.04),(0,1.2,.44,.04),(0,.75,.6,.045)]:o.add(ico(1,r),'#1c1c20',(x,y,z))
v,f=cyl(10,.33,.33,.14,False);o.add((v,f),'#e23c3c',(0,1.56,0),fn=lambda c,cl:np.where((np.floor(np.arctan2(c[:,2],c[:,0])*5/math.pi)%2==0)[:,None],cl,H('#fff5f0')))
o.add(cyl(5,.07,.07,.5),'#e23c3c',(.22,1.12,.26))
for s in (1,-1):
    v,f=cyl(4,.025,.015,.7);o.add((rot(v,2,-s*1.15),f),'#6b4a34',(s*.36,1.3,0))
o.make('snowman',ao=.22,jit=.02)
# 구름
o=Obj()
for i,(x,y,z,r) in enumerate([(0,0,0,1.5),(1.6,-.1,.2,1.1),(-1.7,-.15,-.1,1.15),(.6,.6,-.2,1.0),(-.7,.5,.2,.9),(2.7,-.3,0,.7)]):
    v,f=ico(1);v=bump(v,1.3,.15,i);v[:,1]=np.maximum(v[:,1],-.35);o.add((v,f),W,(x,y,z),(r,r*.62,r*.8))
o.make('cloud',1.0,.02,.28)
# 먼 산봉우리 (눈 덮인 정상)
def peak(seed):
    v,f=cyl(11,1,0,1.25);v=np.vstack([v]);a=np.arctan2(v[:,2],v[:,0]);k=1+.28*np.sin(a*3+seed)+.14*np.sin(a*7+seed*2);low=v[:,1]<.1;v[:,0]*=np.where(low,k,1);v[:,2]*=np.where(low,k,1)
    return v,f
for nm,sd in (('peakA',.4),('peakB',2.9)):
    o=Obj()
    for (x,z,r,h,s2) in [(0,0,1,1,sd),(.75,.15,.7,.72,sd+1),(-.8,-.1,.75,.62,sd+2)]:
        o.add(peak(s2),W,(x,0,z),(r,h,r),fn=lambda c,cl,h=h:np.where((c[:,1]>h*(.5+.1*np.sin(np.arctan2(c[:,2],c[:,0])*5)))[:,None],H('#ffffff'),H('#8fa3b8')))
    o.make(nm,ao=.35,jit=.03)
# 결승 아치 (공기 아치)
o=Obj();R=.5;pts=[(-5.6,0),(-5.6,4.6),(-4.4,5.9),(4.4,5.9),(5.6,4.6),(5.6,0)]
for i in range(len(pts)-1):
    a,b=np.array(pts[i]),np.array(pts[i+1]);L=np.linalg.norm(b-a);v,f=cyl(10,R,R,L);v=rot(v,2,-math.atan2(b[0]-a[0],b[1]-a[1]));o.add((v,f),'#e23c3c',(a[0],a[1],0),fn=lambda c,cl:np.where((np.floor((c[:,0]+c[:,1])*.8)%2==0)[:,None],cl,H('#ffffff')))
    o.add(ico(2,R),'#e23c3c',(b[0],b[1],0))
for s in (1,-1):o.add(cyl(10,.8,.7,.35),'#2b2f38',(s*5.6,0,0))
o.make('arch',ao=.12,jit=.02)
# 덤불, 풀, 고깔
v,f=ico(1);v=bump(v,1.5,.22,5);v[:,1]=np.maximum(v[:,1],-.2)+.2;Obj().add((v,f),W,sc=(.7,.5,.7)).add((bump(ico(1)[0],1.5,.2,9),ico(1)[1]),W,(.5,.2,.2),(.45,.35,.45)).make('bush',ao=.45)
o=Obj()
for i in range(7):
    a=i*.9;r=.05+.1*rng.random();hh=.28+.3*rng.random();b=np.array([[-.035,0,0],[.035,0,0],[rng.normal(0,.08),hh,rng.normal(0,.05)]]);b=rot(b,1,a)+[math.cos(a)*r,0,math.sin(a)*r]
    o.V.append(b[None]);o.C.append(np.ones((1,3)));o.V.append(b[None,::-1]);o.C.append(np.ones((1,3)))
o.make('tuft',ao=.55,jit=.1)
o=Obj().add(cyl(8,.17,.03,.6),'#f2662b',(0,.05,0),fn=lambda c,cl:np.where(((c[:,1]>.28)&(c[:,1]<.42))[:,None],H('#ffffff'),cl)).add(cyl(4,.26,.26,.05),'#f2662b');o.make('cone',ao=.1,jit=.02)
for q in bpy.data.objects:q.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',export_yup=True,export_vertex_color='ACTIVE',export_active_vertex_color_when_no_material=True,export_animations=False,export_materials='NONE')
