"""민재·형님 3D 모델 v3 (Blender 5.3 bpy, headless):  python3 build_hero.py mj|hy /abs/out/dir
둥글고 부드러운 만화풍. 큰 머리, 큰 눈, 통통한 팔다리, 뭉툭한 머리 가닥. 그림(텍스처)을 굽지 않고 꼭짓점 색만 쓴다.
좌표: x 왼쪽, y 위, z 앞 (glTF). Blender에는 (x,-z,y)로 넣는다.
내보내는 것: <who>.glb (메시 <who>: COLOR_0 = 색^2.2, TEXCOORD_0.x = 부위 번호/16, 메시 bib: 번호표 자리) 와 <who>.json (관절 위치).
부위 번호: 0 얼굴·목, 1 팔, 2 다리, 3 윗옷, 4 반바지, 5 머리 가닥, 6 머리 바탕, 7 그 밖, 8 손, 9 수건, 10 몸통 살, 11 털모자(겨울에만 보임)"""
import sys,os,math,json,time,numpy as np
from skimage import measure
from scipy import ndimage
import bpy,bmesh
who=sys.argv[1];HY=who=='hy';OUT=os.path.abspath(sys.argv[2])
T0=time.time();log=lambda *a:print('[%5.1f]'%(time.time()-T0),*a,flush=True)
V=lambda *a:np.array(a,np.float32)
def cone(p,a,b,r1,r2):
    a=V(*a);b=V(*b);d=b-a;t=np.clip(((p-a)@d)/(d@d),0,1);return np.linalg.norm(p-a-t[...,None]*d,axis=-1)-(r1+t*(r2-r1))
def ell(p,c,r,rx=0):
    q=p-V(*c)
    if rx:
        s,k=math.sin(rx),math.cos(rx);q=np.stack([q[...,0],k*q[...,1]+s*q[...,2],-s*q[...,1]+k*q[...,2]],-1)
    r=V(*r);k0=np.linalg.norm(q/r,axis=-1);k1=np.linalg.norm(q/(r*r),axis=-1)+1e-9;return k0*(k0-1)/k1
def smin(a,b,k):
    h=np.maximum(k-np.abs(a-b),0)/k;return np.minimum(a,b)-h*h*k*.25
def smax(a,b,k):return -smin(-a,-b,k)
def U(k,*L):
    d=L[0]
    for x in L[1:]:d=smin(d,x,k)
    return d
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
X_,Y_,Z_=(lambda p:p[...,0]),(lambda p:p[...,1]),(lambda p:p[...,2])
rad=math.radians
H=lambda c:np.array([int(c[i:i+2],16)/255 for i in (1,3,5)])
if HY: J=dict(hipY=.845,hipX=.1,th=.385,sh=.375,shY=1.335,shX=.2,ua=.265,fa=.235,head=1.415,spine=.93)
else:  J=dict(hipY=.925,hipX=.088,th=.42,sh=.415,shY=1.435,shX=.178,ua=.285,fa=.25,head=1.525,spine=1.0)
AB,LG=rad(28),rad(3.5)
P={'hips':(0,J['hipY'],0),'spine':(0,J['spine'],0),'head':(0,J['head'],-.005)}
for S,s in (('L',1),('R',-1)):
    a=V(s*J['shX'],J['shY'],-.005);u=V(s*math.sin(AB),-math.cos(AB),0);e=a+u*J['ua'];w=e+u*J['fa']
    h=V(s*J['hipX'],J['hipY']-.03,0);v=V(s*math.sin(LG),-math.cos(LG),0);k=h+v*J['th'];n=k+v*J['sh']
    P.update({'arm'+S:tuple(a),'fore'+S:tuple(e),'hand'+S:tuple(w),'thigh'+S:tuple(h),'shin'+S:tuple(k),'foot'+S:tuple(n)})
OFF=lambda a,x=0,y=0,z=0:tuple(V(*a)+V(x,y,z))
MIX=lambda a,b,t:V(*a)*(1-t)+V(*b)*t
# ================= 몸: 근육 굴곡 없이 매끈하고 통통하게 =================
def torso(p):
    if HY:
        d=U(.1,ell(p,(0,1.03,.045),(.215,.2,.195)),ell(p,(0,1.23,.0),(.185,.17,.135)),ell(p,(0,.9,.0),(.17,.12,.14)))
        d=U(.07,d,cone(p,(-.15,1.335,-.01),(.15,1.335,-.01),.072,.072))
        return U(.06,d,ell(p,(.075,.85,-.08),(.092,.095,.075)),ell(p,(-.075,.85,-.08),(.092,.095,.075)))
    d=U(.09,ell(p,(0,1.315,-.004),(.15,.15,.106)),ell(p,(0,1.12,.004),(.127,.15,.09)),ell(p,(0,.965,-.004),(.144,.1,.1)))
    d=U(.06,d,cone(p,(-.128,1.44,-.012),(.128,1.44,-.012),.05,.05),cone(p,(0,1.45,-.02),(0,1.52,-.012),.07,.05))
    return U(.045,d,ell(p,(.058,.91,-.055),(.072,.08,.062)),ell(p,(-.058,.91,-.055),(.072,.08,.062)))
AG=1.3 if HY else 1.2
def hand(p,S,s):
    w=V(*P['hand'+S]);u=V(s*math.sin(AB),-math.cos(AB),0);x=V(math.cos(AB),s*math.sin(AB),0);z=V(0,0,1);G=1.22 if HY else 1.16
    f=lambda i,o,k:tuple(w+(u*i+x*o*s+z*k)*G)
    h=U(.02,ell(p,f(.05,.002,.002),(.039*G,.047*G,.044*G)),cone(p,f(.0,0,0),f(.03,0,0),.03*G,.034*G))
    return U(.012,h,cone(p,f(.03,-.012,.036),f(.062,-.022,.03),.015*G,.013*G))                                                 # 엄지
def armS(p,S,s):
    a,e,w=P['arm'+S],P['fore'+S],P['hand'+S];g=AG
    d=U(.05,ell(p,OFF(a,s*.01,-.012),(.058*g,.07*g,.058*g)),cone(p,a,e,.049*g,.042*g))
    d=U(.03,d,cone(p,e,w,.041*g,.031*g),ell(p,tuple(MIX(e,w,.3)),(.044*g,.08,.042*g)))
    return U(.022,d,hand(p,S,s))
LGg=1.2 if HY else 1.16
def legS(p,S,s):
    h,k,n=P['thigh'+S],P['shin'+S],P['foot'+S];g=LGg
    d=U(.05,cone(p,h,k,.088*g,.057*g),ell(p,OFF(MIX(h,k,.45),s*.006,0,.012),(.066*g,.16,.066*g)))
    d=U(.03,d,cone(p,k,n,.052*g,.037*g),ell(p,OFF(MIX(k,n,.32),0,.0,-.016),(.05*g,.11,.052*g)))
    return U(.02,d,cone(p,n,OFF(n,0,-.05,.0),.036*g,.034*g))
hy0=P['head'][1];HS=1.36 if HY else 1.34;HC=V(0,hy0+.01,-.01);c=hy0+.02
un=lambda p:(HC+(p-HC)/HS).astype(np.float32)
big=lambda f:(lambda p:f(un(p))*HS)
EAR=(.092,c+.1,(.018,.036,.024)) if HY else (.084,c+.1,(.017,.034,.023))
def skull(p):
    if HY:
        d=U(.06,ell(p,(0,c+.15,-.012),(.088,.103,.101)),ell(p,(0,c+.072,.016),(.083,.084,.086)))
        d=U(.035,d,ell(p,(0,c+.01,.04),(.058,.03,.048)))                                                                         # 이중턱
    else:
        d=U(.06,ell(p,(0,c+.135,-.014),(.081,.097,.097)),ell(p,(0,c+.072,.014),(.068,.072,.078)))
        d=U(.03,d,ell(p,(0,c+.012,.05),(.03,.02,.03)))                                                                          # 턱끝
    return d
def head0(p):
    d=skull(p)
    if HY: d=U(.012,d,ell(p,(0,c+.094,.103),(.017,.014,.016)))                                                                   # 둥근 코
    else:  d=U(.01,d,ell(p,(0,c+.083,.094),(.0095,.008,.011)))
    ex,ey,er=EAR
    for s in (1,-1):
        e=ell(p,(s*ex,ey,-.012),er,-.12);e=smax(e,-ell(p,(s*(ex+.013),ey+.004,-.002),(.008,.02,.011)),.006);d=smin(d,e,.01)
    n=cone(p,(0,hy0-.07,-.03),(0,hy0+.05,-.026),.058 if HY else .045,.056 if HY else .043)
    return smin(d,n,.03)
headS=big(head0)
def body(p):
    leg=np.minimum(legS(p,'L',1),legS(p,'R',-1));arm=np.minimum(armS(p,'L',1),armS(p,'R',-1))
    return smin(smin(smin(torso(p),leg,.04),arm,.05),headS(p),.03)
def surf(x,y):
    """얼굴 앞면의 z (머리를 키우기 전 좌표)"""
    x=np.asarray(x,np.float32);y=np.asarray(y,np.float32);z=np.full(x.shape,.2,np.float32)
    for _ in range(90): z=z-np.maximum(skull(np.stack([x,y,z],-1)),0)*.9
    return z
sf=lambda x,y:float(surf(np.array([x]),np.array([y]))[0])
# ---- 얼굴: 큼직한 눈, 눈썹, 다문 미소, 볼터치 ----
EY=(c+.124,.035) if HY else (c+.112,.0315)
def eyes(p):
    d=1e9
    for s in (1,-1):
        z=sf(s*EY[1],EY[0]);d=np.minimum(d,ell(p,(s*EY[1],EY[0],z-.004),(.0125,.0185,.0085) if not HY else (.0115,.0155,.0085)))
    return d
def glint(p):
    d=1e9
    for s in (1,-1):
        x,y=s*EY[1]+.0045,EY[0]+.0075;z=sf(s*EY[1],EY[0]);d=np.minimum(d,ell(p,(x,y,z+.0018),(.0046,.0052,.0036)))
        d=np.minimum(d,ell(p,(s*EY[1]-.005,EY[0]-.008,z+.0022),(.0022,.0024,.002)))
    return d
def brows(p):
    d=1e9
    for s in (1,-1):
        if HY: a,b,r=(s*.016,EY[0]+.031),(s*.052,EY[0]+.034),.0052
        else:  a,b,r=(s*.013,EY[0]+.0295),(s*.047,EY[0]+.0335),.0036
        m=((a[0]+b[0])/2,(a[1]+b[1])/2+.004);q=[(x,y,sf(x,y)+.0005) for x,y in (a,m,b)]
        d=np.minimum(d,U(.004,cone(p,q[0],q[1],r,r),cone(p,q[1],q[2],r,r*.75)))
    return d
def mouth(p):
    y0,w,up=(c+.047,.019,.011) if HY else (c+.051,.023,.0125);d=1e9;n=8;pts=[]
    for i in range(n+1):
        x=-w+2*w*i/n;y=y0+up*(x/w)**2;pts.append((x,y,sf(x,y)+.0002))
    for a,b in zip(pts[:-1],pts[1:]): d=np.minimum(d,cone(p,a,b,.0029,.0029))
    for s in (1,-1):                                                                                                            # 입꼬리 보조개
        x=s*(w+.003);y=y0+up+.002;d=np.minimum(d,ell(p,(x,y,sf(x,y)),(.0036,.0046,.003)))
    return d
def blush(p):
    d=1e9
    for s in (1,-1):
        x,y=s*(.053 if HY else .049),c+(.088 if HY else .082);d=np.minimum(d,ell(p,(x,y,sf(x,y)-.0035),(.016,.0095,.006)))
    return d
def stache(p):
    d=U(.008,*[U(.01,cone(p,(s*.004,c+.078,sf(s*.004,c+.078)+.003),(s*.03,c+.07,sf(s*.03,c+.07)+.003),.0105,.0095),cone(p,(s*.03,c+.07,sf(s*.03,c+.07)+.003),(s*.048,c+.056,sf(s*.048,c+.056)+.002),.0095,.0045)) for s in (1,-1)])
    return d
# ================= 옷 =================
def top(p):
    y,x,z=Y_(p),X_(p),Z_(p)
    if HY:
        sl=1e9
        for S,s in (('L',1),('R',-1)):
            a,e=V(*P['arm'+S]),V(*P['fore'+S]);t=((p-a)@(e-a))/((e-a)@(e-a));c0=cone(p,tuple(a),tuple(a+(e-a)*.7),.088,.09)
            sl=np.minimum(sl,smax(c0,(t-.6)*J['ua'],.008))
        q=np.stack([x,np.maximum(y,1.005),z],-1)                                                                                # 배 아래로 늘어지는 옷자락
        d=smin(np.minimum(torso(q)-.006*ss(1.0,.84,y),torso(p))-.014-.007*ss(.97,.9,y),sl,.05)
        return smax(d,.838-y,.008)
    d=torso(p)-.01-.014*(1-ss(.93,1.12,y))
    neck=1-np.sqrt((x/.082)**2+((y-1.53)/np.where(z>-.02,.15,.085))**2)
    d=smax(d,neck*.07,.006)                                                                                                     # 목 둘레
    for s in (1,-1):
        ah=.1-np.hypot((x-s*.228),(y-1.385)*.78);d=smax(d,ah,.006)
    return smax(d,.925-y,.007)
def shorts(p):
    y,x,z=Y_(p),X_(p),Z_(p);L=[];hem=.555 if HY else .74
    for S,s in (('L',1),('R',-1)):
        h,k=V(*P['thigh'+S]),V(*P['shin'+S]);t=1.0 if HY else .6;e=h+(k-h)*t
        L.append(cone(p,tuple(h+V(s*.002,.01,-.004)),tuple(e+V(s*.012,0,.002)),.118 if HY else .108,.112 if HY else .108))
    leg=np.minimum(*L);cc=torso(p)-(.013 if HY else .015)
    d=smin(cc,leg,.045 if HY else .03)
    top_=.93 if HY else .985
    return smax(smax(d,hem-y,.007),y-top_,.007)
def towel(p):
    q=1e9
    for r,y0,t in ((.1,1.43,.038),(.13,1.392,.038)):
        dx=np.hypot(X_(p),(Z_(p)+.01)*.93)-r;q=smin(q,np.hypot(dx,(Y_(p)-y0+.27*(Z_(p)+.01))*.85)-t,.02)
    return q
def band0(p):
    y=Y_(p)-(.2*(Z_(p)-.08));return smax(hair0(p)-.0095,np.abs(y-(c+.171))-.0185,.005)
HAIRC=((0,c+.15,-.012),(.0915,.107,.105)) if HY else ((0,c+.137,-.016),(.0865,.1035,.104))
def hair0(p):
    y,z=Y_(p),Z_(p)
    if HY:
        line=np.where(z>.03,c+.2+0*z,c+.2-(.03-z)*1.55);line=np.maximum(line,c+.05)
        return smax(ell(p,*HAIRC),line-y,.006)
    line=c+.176+.2*(z-.08);line=np.where(z<-.03,line-(-.03-z)*1.5,line);return smax(ell(p,*HAIRC),line-y,.008)
# 민재의 삐죽 머리: 뭉툭하고 통통한 가닥 열댓 개
TUFT=[]
if not HY:
    rg=np.random.default_rng(4);c0=V(*HAIRC[0])
    for el,n,a0,L in ((82,1,0,.085),(56,5,.5,.1),(30,8,.2,.095),(8,7,2.0,.075)):
        for i in range(n):
            az=a0+i*2*math.pi/n+rg.uniform(-.12,.12);e=rad(el+rg.uniform(-5,5));d=V(math.cos(e)*math.sin(az),math.sin(e),math.cos(e)*math.cos(az))
            if el<20 and d[2]>-.15: continue                                         # 이마 쪽 낮은 가닥은 뺀다
            s0=c0+d*V(.07,.086,.088);dr=d*V(1.0,.75,.9)+V(0,.5,-.3)+V(*rg.normal(0,.08,3));dr/=np.linalg.norm(dr)
            if el>20 and d[2]>.3: dr=dr+V(0,.25,.25);dr/=np.linalg.norm(dr)          # 앞머리는 위·앞으로 솟는다
            l=L*(1+rg.uniform(-.12,.15));TUFT.append((tuple(s0),tuple(s0+dr*l*.55+V(0,.0,0)),tuple(s0+dr*l+V(0,.012,-.008)),.036+rg.uniform(0,.006)))
def tufts0(p):
    d=hair0(p)
    for a,m,b,r in TUFT: d=smin(d,smin(cone(p,a,m,r,r*.62),cone(p,m,b,r*.62,.0075),.01),.014)
    return d
BEAN=(.0145,c+.168)
def beanie0(p):
    y,z=Y_(p),Z_(p);line=BEAN[1]+.18*(z-.08)-ss(-.02,-.09,z)*.05
    sh=ell(p,HAIRC[0],tuple(np.array(HAIRC[1])+BEAN[0]));d=smax(sh,line-y,.006)
    d=smin(d,smax(sh-.007,np.abs(y-line-.016)-.017,.006),.006)
    return smin(d,ell(p,(0,HAIRC[0][1]+HAIRC[1][1]+.03,HAIRC[0][2]-.004),(.032,.032,.032)),.006)
def foot(p,S,s,part):
    n=V(*P['foot'+S]);q=p-V(n[0],0,n[2]);G=1.2 if HY else 1.18;x,y,z=X_(q)/G*s,Y_(q)/1.06,Z_(q)/G
    q=np.stack([x-.006*ss(0,.15,z),y,z],-1);hw=.036+.013*ss(-.02,.12,z)-.004*ss(.15,.2,z)
    ol=np.hypot(x-.004*ss(0,.1,z),np.maximum(0,np.abs(z-.055)-(.13-hw)))-hw
    up=.012*ss(.13,.2,z)+.006*ss(.03,.08,-z)
    if part=='sole':
        th=.03-.004*ss(0,.14,z);return smax(smax(ol-.005,y-th-up,.007),up-y,.007)
    b=U(.035,cone(q,(0,.045,-.035),(0,.036,.125),.043,.038),cone(q,(0,.075,-.022),(0,.052,.085),.04,.028),ell(q,(.002,.037,.13),(.045,.032,.054)))
    b=smax(b,.024+up-y,.005)
    if part=='acc': return smax(smax(b-.003,np.abs(np.abs(z-.052+.9*(y-.05))-.012)-.005,.003),np.abs(y-.056)-.022,.004)
    if part=='col': return smax(smax(b-.004,np.abs(y-(.1-.25*(z+.02)))-.012,.005),z-.035,.005)
    return smax(b,y-.108,.008)
# ================= 면 만들기 =================
def mesh(f,lo,hi,v,cs=3):
    ax=[np.arange(lo[i],hi[i]+v,v,dtype=np.float32) for i in range(3)];n=[len(a) for a in ax]
    C=f(np.stack(np.meshgrid(*[a[::cs] for a in ax],indexing='ij'),-1))
    up=lambda a:np.repeat(np.repeat(np.repeat(a,cs,0),cs,1),cs,2)[:n[0],:n[1],:n[2]]
    out=(np.where(up(C)>0,1,-1)*v*cs).astype(np.float32);bandc=(np.abs(C)<v*cs*2.6)|((ndimage.minimum_filter(C,3)<=0)&(ndimage.maximum_filter(C,3)>=0));ix=np.nonzero(up(ndimage.binary_dilation(bandc,iterations=2)))
    for s in range(0,len(ix[0]),500000):
        sl=slice(s,s+500000);out[ix[0][sl],ix[1][sl],ix[2][sl]]=f(np.stack([ax[0][ix[0][sl]],ax[1][ix[1][sl]],ax[2][ix[2][sl]]],-1))
    a,t,_,_=measure.marching_cubes(out,0,spacing=(v,)*3);a=(a+V(*lo)).astype(np.float32);e=7e-4
    g=np.stack([f(a+V(*[e*(j==i) for j in range(3)]))-f(a-V(*[e*(j==i) for j in range(3)])) for i in range(3)],-1)/(2*e)      # 실제 곡면 위로 붙이기
    gn=np.linalg.norm(g,axis=1,keepdims=True)+1e-9;a=a-g/gn*np.clip(f(a)[:,None]/gn,-v,v)
    return a.astype(np.float32),t
bpy.ops.wm.read_factory_settings(use_empty=True)
def obj(name,verts,tris,target=0):
    a,b,c3=(verts[tris[:,i]] for i in range(3))
    if np.einsum('ij,ij->i',a,np.cross(b,c3)).sum()<0: tris=tris[:,::-1]
    m=bpy.data.meshes.new(name);v=np.stack([verts[:,0],-verts[:,2],verts[:,1]],1).astype(np.float32)
    m.vertices.add(len(v));m.vertices.foreach_set('co',v.ravel());m.loops.add(tris.size);m.loops.foreach_set('vertex_index',tris.ravel().astype(np.int32))
    m.polygons.add(len(tris));m.polygons.foreach_set('loop_start',np.arange(0,tris.size,3,dtype=np.int32));m.update(calc_edges=True);m.validate()
    o=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(o)
    if target and target<len(tris):
        bpy.context.view_layer.objects.active=o;o.select_set(True)
        k=o.modifiers.new('d','DECIMATE');k.ratio=target/len(o.data.polygons);bpy.ops.object.modifier_apply(modifier='d');o.select_set(False)
    m.polygons.foreach_set('use_smooth',np.ones(len(m.polygons),bool));m.update();return o
def pts(o):
    a=np.empty(len(o.data.vertices)*3,np.float32);o.data.vertices.foreach_get('co',a);a=a.reshape(-1,3);return np.stack([a[:,0],a[:,2],-a[:,1]],1)
def nrms(o):
    a=np.empty(len(o.data.vertices)*3,np.float32);o.data.vertices.foreach_get('normal',a);a=a.reshape(-1,3);return np.stack([a[:,0],a[:,2],-a[:,1]],1)
# ================= 뼈대 =================
arm=bpy.data.armatures.new(who+'_rig');rig=bpy.data.objects.new(who+'_rig',arm);bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig;bpy.ops.object.mode_set(mode='EDIT');B=lambda q:(q[0],-q[2],q[1]);eb=arm.edit_bones
def bone(n,a,b,par,con=False):
    e=eb.new(n);e.head=B(a);e.tail=B(b);e.parent=eb[par] if par else None;e.use_connect=con
bone('hips',P['hips'],P['spine'],None);bone('spine',P['spine'],P['head'],'hips');bone('head',P['head'],(0,P['head'][1]+.24,0),'spine')
for S in 'LR':
    bone('arm'+S,P['arm'+S],P['fore'+S],'spine');bone('fore'+S,P['fore'+S],tuple(V(*P['hand'+S])+(V(*P['hand'+S])-V(*P['fore'+S]))*.3),'arm'+S,True)
    bone('thigh'+S,P['thigh'+S],P['shin'+S],'hips');bone('shin'+S,P['shin'+S],P['foot'+S],'thigh'+S,True);bone('foot'+S,P['foot'+S],OFF((P['foot'+S][0],.03,0),0,0,.14),'shin'+S)
bpy.ops.object.mode_set(mode='OBJECT');BN=[b.name for b in arm.bones]
def weights(p,hem=1):
    p=p.astype(np.float32);n=len(p);w={k:np.zeros(n) for k in BN};x,y=p[:,0],p[:,1]
    hd=ss(hy0-.04,hy0+.03,y)*(np.abs(x)<.16);sp=ss(J['spine']-.06,J['spine']+.1,y);Tt=torso(p)
    rest=1-hd;w['head']=hd
    for S,s_ in (('L',1),('R',-1)):
        a,e=(V(*P[k+S]) for k in ('arm','fore'));u=(e-a)/np.linalg.norm(e-a);t=(p-a)@u
        # 어깨는 넓게 섞어서 팔을 높이 들어도 겨드랑이가 꺼지지 않게 한다
        m=ss(-.045,.03,Tt-armS(p,S,s_))*ss(-.075,.06,t)*(x*s_>0)*rest;f=ss(-.04,.04,t-J['ua'])
        w['arm'+S]=m*(1-f);w['fore'+S]=m*f
        a,e=(V(*P[k+S]) for k in ('thigh','shin'));u=(e-a)/np.linalg.norm(e-a);t=(p-a)@u
        m=ss(-.055,.075,t)*ss(-.02,.022,x*s_)*hem*(y<J['spine'])*(1-np.clip(w['arm'+S]+w['fore'+S],0,1));f=ss(-.045,.045,t-J['th']);q=ss(.025,-.02,y-P['foot'+S][1]+.01)
        w['thigh'+S]=m*(1-f);w['shin'+S]=m*f*(1-q);w['foot'+S]=m*f*q
    rem=np.clip(1-sum(w.values()),0,1);w['spine']=rem*sp;w['hips']=rem*(1-sp)
    W=np.stack([w[k] for k in BN],1);return W/W.sum(1,keepdims=True)
PARTS=[]
def bind(o,rigid=None,hem=1):
    p=pts(o)
    if rigid: w=np.zeros((len(p),len(BN)));w[:,BN.index(rigid)]=1
    else: w=weights(p,hem)
    th=np.sort(w,1)[:,-4][:,None];w=np.where((w>=th)&(w>.004),w,0);w/=w.sum(1,keepdims=True)
    for j,n in enumerate(BN):
        g=o.vertex_groups.new(name=n)
        for a in np.nonzero(w[:,j]>0)[0]:g.add([int(a)],float(w[a,j]),'REPLACE')
    return w
COLS=[];PIDS=[];FS=[]
def add(n,f,lo,hi,v,target,col,pid,rigid=None,hem=1,post=None):
    a,t=mesh(f,lo,hi,v);o=obj(n,a,t,target)
    if post: post(o)
    w=bind(o,rigid,hem);p=pts(o);cc=col(p,w) if callable(col) else np.tile(np.asarray(col,float),(len(p),1));pp=pid(p,w) if callable(pid) else np.full(len(p),pid,float)
    PARTS.append((o,cc,pp));FS.append(f);log(n,len(t),'→',len(o.data.polygons));return o
if HY: C=dict(skin='#f1c39c',top='#f7f4ec',short='#3f4c66',hair='#4b423c',ink='#33241d',shoe='#3f9a6a',sole='#fbf7ea',acc='#ffffff',towel='#bcd9ee',lip='#9a4a3c',brow='#3a2e28')
else:  C=dict(skin='#f8cfab',top='#2b3350',short='#1f2538',hair='#30241f',ink='#2e1f1a',shoe='#ff6f2e',sole='#ffffff',acc='#ffffff',band='#fbfaf5',lip='#8f4034',brow='#2c211c')
C={k:H(v) for k,v in C.items()}
# 살: 팔·다리·손·몸통을 부위 번호로 나눠 둔다 (겨울 옷 입히기)
def skinpid(p,w):
    g=lambda k:w[:,BN.index(k)];armw=g('armL')+g('armR')+g('foreL')+g('foreR');legw=g('thighL')+g('thighR')+g('shinL')+g('shinR')+g('footL')+g('footR')
    hd=np.minimum(*[np.linalg.norm(p-V(*P['hand'+S])-V(S=='L' and .02 or -.02,-.045,0),axis=1) for S in 'LR'])
    pid=np.where(p[:,1]>hy0-.035,0,10.0);pid=np.where(armw>.5,1,pid);pid=np.where(legw>.5,2,pid);pid=np.where((armw>.5)&(hd<.088),8,pid);return pid
def skincol(p,w):
    k=np.tile(C['skin'],(len(p),1));pu=un(p)
    # 귀·코끝·무릎·팔꿈치에 살짝 붉은 기
    warm=np.zeros(len(p))
    for S in 'LR':
        for j,r in (('shin',.07),('fore',.06)): warm=np.maximum(warm,ss(r,r*.3,np.linalg.norm(p-V(*P[j+S]),axis=1))*.35)
    warm=np.maximum(warm,ss(.03,.012,np.linalg.norm(pu-V(0,c+(.094 if HY else .083),.1),axis=1))*.45)
    return k*(1-warm[:,None])+warm[:,None]*(k*H('#ffb79f')*1.02)
def strip(o):
    """옷에 깊이 덮인 피부만 지운다 (옷 가장자리 안쪽은 남겨서 팔을 들어도 구멍이 안 난다)"""
    p=pts(o);cov=np.minimum.reduce([q(p) for q in [top,shorts]+([towel] if HY else [])])<-.014
    cov|=np.minimum(foot(p,'L',1,'shoe'),foot(p,'R',-1,'shoe'))<-.006
    bm=bmesh.new();bm.from_mesh(o.data);bm.verts.ensure_lookup_table();bmesh.ops.delete(bm,geom=[q for q in bm.faces if all(cov[x.index] for x in q.verts)],context='FACES')
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS');bm.to_mesh(o.data);bm.free();o.data.update()
base=add('body',body,(-.56,.02,-.24),(.56,hy0+.48,.32),.0045,6400,skincol,skinpid,post=strip)
add('top',top,(-.46,.8,-.26),(.46,1.56,.34),.005,2300 if HY else 1700,C['top'],3,hem=.3)
add('shorts',shorts,(-.36,.5,-.26),(.36,1.02,.28),.005,1500 if HY else 1200,C['short'],4)
HEM=.555 if HY else .74
add('trim',lambda p:smax(shorts(p)-.0045,np.abs(Y_(p)-HEM-.016)-.011,.004),(-.36,.5,-.26),(.36,.82,.28),.004,420,H('#ffffff') if HY else H('#ff7a3a'),4)
for S,s in (('L',1),('R',-1)):
    n=P['foot'+S];lo=(n[0]-.1,-.008,-.12);hi=(n[0]+.1,.16,.25)
    for part,m,tg,v in (('shoe','shoe',420,.004),('sole','sole',260,.004),('acc','acc',160,.003),('col','sole',120,.004)):
        add(part+S,lambda p,S=S,s=s,part=part:foot(p,S,s,part),lo,hi,v,tg,C[m],7,'foot'+S)
hl,hh=(-.22,hy0-.06,-.3),(.22,hy0+.56,.24)
def haircol(p,w):
    h=ss(c+.2,c+.4,p[:,1])[:,None];return C['hair']*(1-h)+h*(C['hair']*1.5+.03)
def hairpid(p,w):
    pu=un(p);return np.where(hair0(pu)>.004,5.0,6.0)
if HY:
    add('hair',big(hair0),hl,hh,.004,700,haircol,6,'head')
    add('stache',big(stache),(-.1,hy0+.04,.04),(.1,hy0+.18,.2),.0022,360,C['ink'],7,'head')
    add('towel',towel,(-.24,1.25,-.24),(.24,1.58,.24),.005,1300,C['towel'],9)
    def beancol(p,w):
        pu=un(p);y=pu[:,1];z=pu[:,2];line=BEAN[1]+.18*(z-.08)-ss(-.02,-.09,z)*.05;wh=(y<line+.034)|(y>HAIRC[0][1]+HAIRC[1][1]+.012)
        rib=.92+.08*np.sin(np.arctan2(pu[:,0],pu[:,2]+.01)*22);return np.where(wh[:,None],H('#fff6ea'),H('#e2574a')*rib[:,None])
    add('beanie',big(beanie0),hl,hh,.004,900,beancol,11,'head')
else:
    add('hair',big(tufts0),hl,hh,.0036,2600,haircol,hairpid,'head')
    add('band',big(band0),hl,hh,.0034,520,C['band'],7,'head')
# ---- 겨울 옷 (부위 11: 겨울 테마에서만 보인다): 긴팔 속옷, 타이츠, 장갑. 끝단이 또렷하도록 따로 만든 껍질이다 ----
HC_={S:V(*P['hand'+S])+V(s*math.sin(AB),-math.cos(AB),0)*.045 for S,s in (('L',1),('R',-1))}
hsph=lambda p,r:np.minimum(*[np.linalg.norm(p-HC_[S],axis=-1)-r for S in 'LR'])
arms=lambda p:np.minimum(armS(p,'L',1),armS(p,'R',-1))
def wshirt(p):
    d=smin(torso(p),arms(p),.05)-.0048;d=smax(d,-hsph(p,.094),.004);d=smax(d,Y_(p)-(hy0-.04),.004)
    if HY: d=smax(d,-(top(p)-.012),.004)   # 반소매 티 속으로는 들어가지 않는다 (티를 뚫고 비치지 않게)
    return smax(d,.9-Y_(p),.004)
def wtights(p):
    d=np.minimum(legS(p,'L',1),legS(p,'R',-1))-.0045;return smax(smax(d,Y_(p)-((.555 if HY else .74)+.006),.003),.09-Y_(p),.004)   # 바지 밑단 바로 아래까지만 (밑단 띠를 뚫고 나오지 않게)
def wgloves(p):
    return smax(arms(p)-.0062,hsph(p,.103),.004)
WC=dict(shirt='#4f86c6',tights='#2f3a52',glove='#e2574a') if HY else dict(shirt='#ee6a3c',tights='#262d44',glove='#fbfaf5')
add('wshirt',wshirt,(-.56,.88,-.24),(.56,hy0,.3),.0045,1500,H(WC['shirt']),11)
add('wtights',wtights,(-.3,.06,-.2),(.3,J['hipY'],.2),.0045,1000,H(WC['tights']),11)
add('wgloves',wgloves,(-.56,.8,-.2),(.56,1.2,.2),.004,420,H(WC['glove']),11)
fl,fh=(-.11,hy0+.03,.02),(.11,hy0+.3,.2)
add('eyes',big(eyes),fl,fh,.0016,360,C['ink'],7,'head')
add('glint',big(glint),fl,fh,.0011,160,H('#ffffff'),7,'head')
add('brows',big(brows),fl,fh,.0013,200,C['brow'],7,'head')
add('mouth',big(mouth),fl,fh,.0011,220,C['lip'],7,'head')
add('blush',big(blush),fl,fh,.0016,120,C['skin']*.42+H('#ff8f86')*.58,7,'head')
log('parts done')
# ---- 그늘(AO): 모든 부품의 거리장으로 오목한 곳을 찾아 색에 따뜻한 그늘을 섞는다 ----
def allf(q):
    d=np.minimum.reduce([body(q),top(q),shorts(q)]+([towel(q)] if HY else []))
    return np.minimum(d,headS(q)) if HY else np.minimum(d,big(tufts0)(q))
tris=0
for o,cc,pp in PARTS:
    q=pts(o);n=nrms(o);m=o.data
    if o.name in ('beanie','wshirt','wtights','wgloves'): ao=np.mean([np.clip(allf((q+n*h).astype(np.float32))/h,0,1) for h in (.03,.06)],0)*.5+.5
    else: ao=np.mean([np.clip(allf((q+n*h).astype(np.float32))/h,0,1) for h in (.012,.03,.06)],0)
    k=.62+.38*ss(.1,.9,ao);cc=cc*(k[:,None]*np.ones(3)+(1-k)[:,None]*V(.16,.02,.1))
    cc=np.clip(cc,0,1)**2.2;m.color_attributes.new('Col','FLOAT_COLOR','POINT').data.foreach_set('color',np.concatenate([cc,np.ones((len(q),1))],1).ravel())
    uv=m.uv_layers.new(name='UVMap');lv=np.empty(len(m.loops),np.int32);m.loops.foreach_get('vertex_index',lv)
    uv.data.foreach_set('uv',np.stack([(pp[lv]+.5)/16,np.full(len(lv),.5)],1).ravel());tris+=len(m.polygons)
# ---- 번호표 자리: 윗옷 앞면에 붙는 작은 판 ----
nx,ny=7,6;xs=np.linspace(-.1,.1,nx) if not HY else np.linspace(-.105,.105,nx);ys=np.linspace(1.07,1.225,ny) if not HY else np.linspace(1.03,1.2,ny)
g=np.stack(np.meshgrid(xs,ys,indexing='ij'),-1).reshape(-1,2);z=np.full(len(g),.4)
for _ in range(80): z-=np.maximum(top(np.stack([g[:,0],g[:,1],z],-1).astype(np.float32)),0)*.9
vv=np.stack([g[:,0],g[:,1],z+.004],-1).astype(np.float32);tt=[]
for i in range(nx-1):
    for j in range(ny-1):
        a=i*ny+j;tt+=[(a,a+ny,a+1),(a+ny,a+ny+1,a+1)]
bib=obj('bib',vv,np.array(tt));uv=bib.data.uv_layers.new(name='UVMap')
for l in bib.data.loops:
    i,j=divmod(l.vertex_index,ny);uv.data[l.index].uv=(i/(nx-1),j/(ny-1))
bind(bib);bib.parent=rig;k2=bib.modifiers.new('Armature','ARMATURE');k2.object=rig
# ---- 한 덩어리로 합치기 ----
bpy.ops.object.select_all(action='DESELECT')
for o,_,_ in PARTS:o.select_set(True)
bpy.context.view_layer.objects.active=base;bpy.ops.object.join();low=base;low.name=who;low.data.name=who
low.data.color_attributes.active_color=low.data.color_attributes['Col'];low.data.color_attributes.render_color_index=0
low.parent=rig;k2=low.modifiers.new('Armature','ARMATURE');k2.object=rig
log('joined tris',len(low.data.polygons))
for o in bpy.data.objects:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=f'{OUT}/{who}.glb',export_format='GLB',export_animations=False,export_yup=True,export_vertex_color='ACTIVE',export_active_vertex_color_when_no_material=True,export_materials='NONE',export_normals=True)
json.dump({'ch':who,'P':{k:[round(float(x),4) for x in v] for k,v in P.items()},'J':J},open(f'{OUT}/{who}.json','w'));log('done',os.path.getsize(f'{OUT}/{who}.glb'))
