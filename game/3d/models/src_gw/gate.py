import bpy,bmesh,math,sys,numpy as np
OUT='./';bpy.ops.wm.read_factory_settings(use_empty=True);SC=bpy.context.scene
H=lambda s:tuple((int(s[i:i+2],16)/255)**2.2 for i in (1,3,5))
TILE,TILD,PLAS,GRN,GRN2,RED,REDD,STN,GOLD,BLU=map(H,('#5c656e','#454d55','#dcd8cd','#3f8f78','#2b6a5a','#b04630','#7d2f22','#d6cebd','#e3b04b','#3d6fa3'))
class G:
    """정점·면·색을 모아 한 덩이로 만든다. x 오른쪽, y 위, z 앞"""
    def __init__(s):s.v=[];s.f=[];s.c=[]
    def add(s,v,f,c):
        n=len(s.v);s.v+=v;s.f+=[tuple(i+n for i in q) for q in f];s.c+=[c(i) if callable(c) else c for i in range(len(f))]
    def box(s,x,y,z,w,h,d,c,ry=0,tp=1):
        q=[(a*w/2*(tp if b else 1),b*h,e*d/2*(tp if b else 1)) for b in (0,1) for a,e in ((-1,1),(1,1),(1,-1),(-1,-1))];C,S=math.cos(ry),math.sin(ry)
        s.add([(x+a*C+e*S,y+b,z-a*S+e*C) for a,b,e in q],[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7),(3,2,1,0)],c)
    def cyl(s,x,y,z,r,h,c,n=10,r1=None):
        r1=r1 or r;s.add([(x+q*math.cos(i/n*6.2832),y+b,z+q*math.sin(i/n*6.2832)) for b,q in ((0,r),(h,r1)) for i in range(n)],[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]+[tuple(range(2*n-1,n-1,-1))],c)
    def beam(s,a,b,w,h,c,lift=0):
        a=np.array(a,float);b=np.array(b,float);d=b-a;L=np.linalg.norm(d);d/=L;r=np.cross(d,(0,1,0));r/=np.linalg.norm(r)+1e-9;u=np.cross(r,d)
        q=[tuple(p+r*i*w/2+u*(j*h+lift)) for p in (a,b) for i,j in ((-1,0),(1,0),(1,1),(-1,1))];s.add(q,[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],c)
def roof(g,A,B,Ht,y0,sp=.42,det=1,rg=None):
    """우진각 기와지붕: 오목한 지붕면 + 수키와 줄 + 마루 + 서까래 + 잡상"""
    rg=rg if rg is not None else max(.6,A-B*.92);up=lambda u,t:Ht*.3*abs(u)**3.2*(1-t)**2
    def P(sd,o,t,lift=0):
        """sd 0=앞 1=오른쪽 2=뒤 3=왼쪽, o = 처마를 따라 잰 자리(m), t = 0 처마 ~ 1 마루"""
        a=A+(rg-A)*t;b=B*(1-t);w=a if sd%2==0 else b;wl=A if sd%2==0 else B;u=o/max(wl,.01);y=y0+Ht*t**1.45+up(min(1,abs(o)/max(w,.05)),t)+lift
        q={0:(o,y,b),1:(a,y,-o),2:(-o,y,-b),3:(-a,y,o)}[sd];return q
    NT=7
    for sd in range(4):
        wl=A if sd%2==0 else B;top=rg if sd%2==0 else 0.;M=14 if sd%2==0 else 8
        vs=[];fs=[]
        for j in range(NT+1):
            t=j/NT;w=wl+(top-wl)*t
            for i in range(M+1):vs.append(P(sd,(i/M*2-1)*w,t))
        for j in range(NT):
            for i in range(M):k=j*(M+1)+i;fs.append((k,k+1,k+M+2,k+M+1))
        g.add(vs,fs,TILD)
        n=int(2*wl/sp)
        for i in range(n):
            o=-wl+(i+.5)*2*wl/n;tm=min(1.,(wl-abs(o))/(wl-top) if wl>top else 1.)
            if tm<.05:continue
            k=max(2,round(NT*tm*.8));r=sp*.27;vs=[];fs=[]
            for j in range(k+1):
                t=tm*j/k*.995
                for dx,dy in ((-r,.01),(-r*.6,r*.95),(r*.6,r*.95),(r,.01)):vs.append(P(sd,o+dx,t,dy) if abs(o)+r<wl else P(sd,max(-wl,min(wl,o+dx)),t,dy))
            for j in range(k):
                for q in range(3):a=j*4+q;fs.append((a,a+1,a+5,a+4))
            fs.append((3,2,1,0));g.add(vs,fs,TILE)
        # 처마 끝 띠와 서까래
        for i in range(M):
            a=P(sd,(i/M*2-1)*wl,0);b=P(sd,((i+1)/M*2-1)*wl,0);g.add([a,b,(b[0],b[1]-.22,b[2]),(a[0],a[1]-.22,a[2])],[(3,2,1,0)],GRN2)
        if det:
            n=int(2*wl/.5)
            for i in range(n):
                o=-wl*.97+(i+.5)*1.94*wl/n;a=np.array(P(sd,o,0));b=np.array(P(sd,o*.86,.42));a[1]-=.34;b[1]=a[1]+.32-up(min(1,abs(o)/wl),0)*.9+.12;g.beam(a,b,.17,.17,lambda k:GOLD if k==0 else GRN if k%2 else RED)
    # 처마 밑면
    g.add([(-A*.97,y0-.02,B*.97),(A*.97,y0-.02,B*.97),(A*.97,y0-.02,-B*.97),(-A*.97,y0-.02,-B*.97)],[(3,2,1,0)],GRN2)
    # 추녀마루·용마루
    for a in (1,-1):
        for b in (1,-1):
            pr=None
            for j in range(9):
                t=j/8;p=np.array((a*(A+(rg-A)*t),y0+Ht*t**1.45+up(1,t),b*B*(1-t)))
                if pr is not None:g.beam(pr,p,.34,.36,PLAS,.02);g.beam(pr,p,.42,.12,TILE,.38)
                if det and 0<j<6 :g.cyl(p[0],p[1]+.46,p[2],.13,.42,TILD,6,.05);g.box(p[0],p[1]+.86,p[2],.13,.14,.13,TILD)
                pr=p
    yt=y0+Ht;g.box(0,yt-.1,0,rg*2+.5,.75,.42,PLAS);g.box(0,yt+.65,0,rg*2+.7,.16,.56,TILE)
    for a in (1,-1):g.box(a*(rg+.2),yt-.05,0,.55,1.25,.5,TILD,0,.7);g.box(a*(rg-.02),yt+1.1,0,.75,.34,.36,TILD,0,.6)
def hall(g,w,d,h,y,n,nd,det=1):
    """기둥 + 문살 창 + 단청 도리 + 공포"""
    g.box(0,y,0,w-.3,h,d-.3,REDD)
    def side(L,m,F):
        for i in range(m+1):F(-L/2+L*i/m,0,0)
    for fz,ry,L,m in ((d/2,0,w,n),(-d/2,math.pi,w,n),(w/2,math.pi/2,d,nd),(-w/2,-math.pi/2,d,nd)):
        C,S=math.cos(ry),math.sin(ry);D=abs(fz);T=lambda a,e:(a*C+(D+e)*S,-a*S+(D+e)*C)
        bw=L/m
        for i in range(m+1):
            if i==m and abs(C)<.5:continue
            x,z=T(-L/2+bw*i,0);g.cyl(x,y,z,.24,h,RED,10);g.cyl(x,y-.02,z,.34,.14,STN,8)
        for i in range(m):
            a=-L/2+bw*(i+.5);ww=bw-.55;wh=h*.62
            x,z=T(a,-.1);g.box(x,y+.12,z,ww+.1,h*.16,.1,RED,ry);x,z=T(a,-.08);g.box(x,y+h*.16+.12,z,ww+.12,wh-h*.02,.06,GRN2,ry)
            if det:
                k=max(3,int(ww/.3))
                for q in range(k+1):x,z=T(a-ww/2+ww*q/k,-.02);g.box(x,y+h*.18+.12,z,.055,wh-h*.05,.05,GRN,ry)
                for q in range(5):x,z=T(a,-.015);g.box(x,y+h*.2+.12+q*(wh-h*.1)/4,z,ww,.05,.05,GRN,ry)
        x,z=T(0,.02)
        for yy,hh,cc in ((h*.8,.24,GRN),(h*.8+.24,.1,GOLD),(h*.8+.34,.22,RED)):g.box(x,y+yy,z,L+.5,hh,.34,cc,ry)
        k=max(3,int(L/1.15)) if det else max(2,int(L/2.4))
        for i in range(k+1):
            a=-L/2+L*i/k
            for j,(pw,pd,cc) in enumerate(((.3,.55,GRN),(.62,.8,BLU),(.34,1.15,GRN),(.8,1.4,RED))):x,z=T(a,pd/2-.2);g.box(x,y+h*.8+.56+j*.17,z,pw,.15,pd,cc,ry)
def arches(g,w,hb,d,ar):
    """돌 성벽: 홍예문을 뚫고, 앞뒤로 다듬은 돌을 한 장씩 붙인다"""
    bm=bmesh.new();m=bpy.data.meshes.new('b')
    t=G();t.box(0,0,0,w,hb,d,STN);m.from_pydata(t.v,[],t.f);o=bpy.data.objects.new('b',m);SC.collection.objects.link(o)
    for x,r,h in ar:
        N=14;pf=[(x-r,-.2),(x+r,-.2)]+[(x+r*math.cos(i/N*math.pi),h-r+r*math.sin(i/N*math.pi)) for i in range(N+1)];n=len(pf);e=bpy.data.meshes.new('c');e.from_pydata([(a,b,k) for k in (d/2+1,-d/2-1) for a,b in pf],[],[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]);c=bpy.data.objects.new('c',e);SC.collection.objects.link(c)
        q=o.modifiers.new('x','BOOLEAN');q.object=c;q.operation='DIFFERENCE';q.solver='EXACT'
    dg=bpy.context.evaluated_depsgraph_get();ev=o.evaluated_get(dg).to_mesh();g.add([tuple(v.co) for v in ev.vertices],[tuple(p.vertices) for p in ev.polygons],H('#b9b09e'))
    for x in [q for q in SC.objects if q.name.split('.')[0] in ('b','c')]:bpy.data.objects.remove(x)
    rng=np.random.default_rng(3);rows=int(hb/.62);hh=hb/rows
    for sd in (1,-1):
        for j in range(rows):
            x=-w/2;
            while x<w/2-.05:
                L0=min(w/2-x,.95+rng.random()*.6+(.4 if j%2 and x<=-w/2 else 0))
                if w/2-(x+L0)<.4:L0=w/2-x
                for l in (L0,L0*.55,.3,.14):
                  cx=x+l/2;cy=(j+.5)*hh;ok=True
                  for ax,r,h in ar:
                      if abs(cx-ax)<r+l/2+.5 and cy-hh/2<h-r:ok=False
                      for px in (x,cx,x+l):
                          for py in (cy-hh/2,cy+hh/2):
                              if py>h-r and math.hypot(px-ax,py-(h-r))<r+.5:ok=False
                  if ok:break
                if ok:k=.86+rng.random()*.2;g.box(cx,j*hh+.025,sd*(d/2),l-.05,hh-.05,.12,tuple(a*k for a in STN))
                x+=l
        for ax,r,h in ar:
            N=13
            for i in range(N):
                a0,a1=i/N*math.pi+.015,(i+1)/N*math.pi-.015;v=[(ax+q*math.cos(a),h-r+q*math.sin(a),sd*(d/2+e)) for e in (.0,.13) for q,a in ((r,a0),(r+.55,a0),(r+.55,a1),(r,a1))];k=.95+.1*(i%2);f=[(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)];g.add(v,f if sd>0 else [q[::-1] for q in f],tuple(c*k for c in H('#e6dfd0')))
            for q in (1,-1):
                for j in range(int((h-r)/.62)):g.box(ax+q*(r+.27),j*(h-r)/int((h-r)/.62)+.02,sd*d/2,.5,(h-r)/int((h-r)/.62)-.05,.2,H('#e6dfd0'))
    for sd in (1,-1):
        for j in range(rows):
            n=max(2,int(d/1.3))
            for i in range(n):k=.86+rng.random()*.2;g.box(sd*w/2,j*hh+.025,-d/2+(i+.5)*d/n,.12,hh-.05,d/n-.05,tuple(a*k for a in STN))
    g.box(0,hb,0,w+.5,.35,d+.5,H('#ece5d6'))
    # 여장(낮은 담)
    n=int(w/.95)
    for sd in (1,-1):
        for i in range(n):
            x=-w/2+(i+.5)*w/n;g.box(x,hb+.35,sd*(d/2+.02),w/n-.05,.75,.4,H('#a9978a'));g.box(x,hb+1.1,sd*(d/2+.02),w/n,.16,.6,TILE)
            if i%2:g.box(x,hb+.6,sd*(d/2+.2),.22,.22,.08,H('#4a423c'))
        for i in range(int(d/1)):g.box(sd*(w/2+.02),hb+.35,-d/2+(i+.5)*d/int(d/1),.4,.9,d/int(d/1)-.05,H('#a9978a'))
def fin(g,nm,ao=1.):
    m=bpy.data.meshes.new(nm);m.from_pydata([(x,-z,y) for x,y,z in g.v],[],g.f);m.update();o=bpy.data.objects.new(nm,m);SC.collection.objects.link(o)
    A=m.color_attributes.new('Col','BYTE_COLOR','CORNER')
    for p,c in zip(m.polygons,g.c):
        for l in p.loop_indices:A.data[l].color=(*c,1)
    B=m.color_attributes.new('AO','FLOAT_COLOR','CORNER');m.color_attributes.active_color=B
    fl=bpy.data.meshes.new('fl');fl.from_pydata([(-60,-60,0),(60,-60,0),(60,60,0),(-60,60,0)],[],[(0,1,2,3)]);F=bpy.data.objects.new('fl',fl);SC.collection.objects.link(F)
    SC.render.engine='CYCLES';SC.cycles.samples=24;W=SC.world or bpy.data.worlds.new('w');SC.world=W;W.light_settings.distance=3.5
    M=bpy.data.materials.new(nm);M.use_nodes=True;m.materials.append(M)
    for x in SC.objects:x.select_set(x is o)
    bpy.context.view_layer.objects.active=o;bpy.ops.object.bake(type='AO',target='VERTEX_COLORS')
    n=len(m.loops);a=np.empty(n*4,np.float32);B.data.foreach_get('color',a);c=np.empty(n*4,np.float32);A.data.foreach_get('color',c);a=a.reshape(-1,4);c=c.reshape(-1,4);k=.34+.72*np.clip(a[:,:1],0,1);c[:,:3]=np.clip(c[:,:3]*k,0,1);A.data.foreach_set('color',c.ravel());m.color_attributes.remove(m.color_attributes['AO']);m.color_attributes.active_color_index=0
    N=M.node_tree;v=N.nodes.new('ShaderNodeVertexColor');v.layer_name='Col';N.links.new(v.outputs[0],N.nodes['Principled BSDF'].inputs['Base Color']);bpy.data.objects.remove(F);tr=sum(len(p.vertices)-2 for p in m.polygons);print(nm,'tris',tr);return o
def gate(w,d,hb,ar,det,n,nd,Hs=(2.9,2.1)):
    g=G();arches(g,w,hb,d,ar);y=hb+.35;a,b=w*.85,d*.62
    for i,h in enumerate(Hs):
        top=i==len(Hs)-1;hall(g,a,b,h,y,n,nd,det);y+=h*.8+1.1;roof(g,a/2+2.1,b/2+2.0,3.0 if top else 1.75,y,.42 if det else .7,det,None if top else a/2*.86);y+=1.15;a*=.84;b*=.74
    return g
def throne(w,d):
    g=G();y=0
    for i,k in enumerate((1.55,1.3)):
        W,D=w*k,d*(k+.25);g.box(0,y,0,W,.95,D,H('#e4dccb'));g.box(0,y+.95,0,W+.25,.14,D+.25,H('#f3eee2'))
        for sx,L in ((0,W),(1,D)):
            m=int(L/1.5)
            for s in (1,-1):
                for q in range(m+1):
                    a=-L/2+L*q/m;x,z=(a,s*D/2) if not sx else (s*W/2,a);g.box(x,y+1.05,z,.2,.75,.2,H('#f0eadd'),0,.8)
                x,z=(0,s*D/2) if not sx else (s*W/2,0);g.box(x,y+1.45,z,L if not sx else .16,.14,.16 if not sx else L,H('#f3eee2'))
        g.box(0,y,D/2+.9,3.4,.5,1.8,H('#e9e2d3'));g.box(0,y+.45,D/2+.5,3.4,.5,1.,H('#e9e2d3'));y+=1.05
    a,b=w,d
    for i,h in enumerate((3.,2.)):hall(g,a,b,h,y,5,4,0);y+=h*.8+1.1;roof(g,a/2+2.2,b/2+2.2,3.3 if i else 1.8,y,.6,0,None if i else a/2*.84);y+=1.2;a*=.82;b*=.76
    return g
def small(w,d,n):
    g=G();g.box(0,0,0,w*1.3,.8,d*1.5,H('#e4dccb'));g.box(0,.8,0,w*1.33,.12,d*1.54,H('#f3eee2'));g.box(0,0,d*.75+.5,3,.45,1.,H('#e9e2d3'))
    hall(g,w,d,2.9,.92,n,3,0);roof(g,w/2+1.9,d/2+1.8,3.,.92+2.9*.8+1.1,.6,0);return g
def ped(w,h,tp,lv):
    """동상 받침: 계단 + 다듬은 화강암 켜"""
    g=G();y=0
    for a,b in lv:g.box(0,y,0,a,b,a,H('#d9d2c4'));y+=b
    n=round(h/1.15)
    for j in range(n):
        k0=1-(1-tp)*j/n;k1=1-(1-tp)*(j+1)/n;W=w*k0;g.box(0,y+.02,0,W,h/n-.04,W,tuple(c*(.95+.08*(j%2)) for c in H('#cfc7b8')),0,k1/k0);g.box(0,y-.02,0,W*.985,.05,W*.985,H('#9c9486'));y+=h/n
    g.box(0,y,0,w*tp+.45,.4,w*tp+.45,H('#dcd5c7'));g.box(0,y+.4,0,w*tp+.2,.12,w*tp+.2,H('#dcd5c7'));print('ped top',y+.52);return g
ob=[fin(gate(23,8,5.6,[(0,1.9,4.7),(-5.9,1.5,4.0),(5.9,1.5,4.0)],1,7,3),'gate'),fin(gate(16,7.5,5,[(0,1.8,4.2)],1,5,2),'sung'),fin(throne(17,10),'throne'),fin(small(11,6,5),'hall'),fin(gate(6,6,3.6,[],0,3,3,(2.6,)),'dong'),fin(ped(4.4,6.9,.8,[(8,.35),(7,.35),(6,.5)]),'pedA'),fin(ped(6.4,2.9,1,[(9.6,.35),(8.4,.35)]),'pedB')]
for x in SC.objects:x.select_set(x in ob)
bpy.ops.export_scene.gltf(filepath=OUT+'gate.glb',use_selection=True,export_format='GLB',export_apply=True,export_vertex_color='MATERIAL',export_normals=True)
bpy.ops.wm.save_as_mainfile(filepath=OUT+'gate.blend')
import mathutils
W=SC.world;W.use_nodes=True;W.node_tree.nodes['Background'].inputs[0].default_value=(.5,.66,.9,1);W.node_tree.nodes['Background'].inputs[1].default_value=.9
L=bpy.data.lights.new('s','SUN');L.energy=3.5;l=bpy.data.objects.new('s',L);l.rotation_euler=(.9,.1,-.6);SC.collection.objects.link(l);C=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',C);SC.collection.objects.link(co);SC.camera=co;SC.cycles.samples=14
for x in ob[1:]:x.hide_render=True
for i,(p,t,fl) in enumerate((((16,7,34),(0,7.5,0),45),((7,7,15),(4,9,0),40))):
    co.location=(p[0],-p[2],p[1]);co.rotation_euler=mathutils.Vector((t[0]-p[0],p[2]-t[2],t[1]-p[1])).to_track_quat('-Z','Y').to_euler();C.lens=fl;SC.render.resolution_x=900;SC.render.resolution_y=600;SC.render.filepath=OUT+f'pv_gate_{i}.png';bpy.ops.render.render(write_still=True)
