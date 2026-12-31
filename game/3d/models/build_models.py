"""민재·형님 3D 모델 v2 (Blender 5.3). 고해상도 조각 → 저해상도 + 노멀/AO/색 굽기.
좌표: x 왼쪽, y 위, z 앞 (glTF). Blender에는 (x,-z,y)로 넣는다."""
import sys,os,math,glob,json,time,numpy as np
from skimage import measure
from scipy import ndimage
from PIL import Image,ImageFilter
import bpy,bmesh
who=sys.argv[1];HY=who=='hy';OUT=os.path.abspath(sys.argv[2]);FAST=len(sys.argv)>3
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
# ================= 몸 =================
def torso(p):
    if HY:
        d=U(.1,ell(p,(0,1.03,.045),(.215,.2,.195)),ell(p,(0,1.23,.0),(.185,.17,.135)),ell(p,(0,.9,.0),(.17,.12,.14)))
        d=U(.06,d,cone(p,(-.15,1.335,-.01),(.15,1.335,-.01),.07,.07),ell(p,(.075,1.215,.085),(.085,.06,.05)),ell(p,(-.075,1.215,.085),(.085,.06,.05)))
        return U(.05,d,ell(p,(.075,.85,-.085),(.092,.095,.075)),ell(p,(-.075,.85,-.085),(.092,.095,.075)))
    d=U(.08,ell(p,(0,1.32,-.004),(.142,.15,.098)),ell(p,(0,1.12,.004),(.118,.15,.08)),ell(p,(0,.965,-.004),(.14,.1,.095)))
    d=U(.05,d,cone(p,(-.125,1.44,-.012),(.125,1.44,-.012),.045,.045),cone(p,(0,1.45,-.02),(0,1.52,-.012),.07,.052))
    d=U(.03,d,ell(p,(.06,1.345,.075),(.062,.045,.026)),ell(p,(-.06,1.345,.075),(.062,.045,.026)))
    d=U(.035,d,ell(p,(.058,.91,-.06),(.07,.08,.06)),ell(p,(-.058,.91,-.06),(.07,.08,.06)))
    d=U(.013,d,cone(p,(.016,1.452,.05),(.132,1.47,.012),.0085,.0075),cone(p,(-.016,1.452,.05),(-.132,1.47,.012),.0085,.0075))   # 쇄골
    for s in (1,-1): d=U(.03,d,ell(p,(s*.085,1.36,-.085),(.05,.07,.022)))                                                    # 견갑
    return smax(d,-cone(p,(0,1.05,-.125),(0,1.38,-.14),.014,.014),.03)                                                          # 등골
def armS(p,S,s):
    a,e,w=P['arm'+S],P['fore'+S],P['hand'+S];g=1.2 if HY else 1;m=MIX(a,e,.55)
    d=U(.045,ell(p,OFF(a,s*.012,-.012),(.056*g,.07*g,.056*g)),cone(p,a,e,.047*g,.038*g))
    d=U(.03 if HY else .02,d,ell(p,OFF(m,0,0,.016),(.036*g,.075,.034*g)),ell(p,OFF(m,0,0,-.018),(.037*g,.085,.032*g)))
    d=U(.025,d,cone(p,e,w,.039*g,.0255*g),ell(p,tuple(MIX(e,w,.28)),(.045*g,.075,.041*g)),ell(p,OFF(e,0,.004,-.03),(.021*g,.024,.018)))
    d=U(.01,d,ell(p,OFF(w,-s*.004,.012,-.022*g),(.011,.011,.01)))                                                              # 손목뼈
    u=V(s*math.sin(AB),-math.cos(AB),0);x=V(math.cos(AB),s*math.sin(AB),0);W=V(*w);z=V(0,0,1);G=1.12 if HY else 1
    f=lambda i,o,k:tuple(W+(u*i+x*o*s+z*k)*G)
    h=U(.018,cone(p,f(.02,0,0),f(.058,0,0),.029*G,.032*G),ell(p,f(.05,.008,0),(.034*G,.03*G,.04*G)))
    for k in range(4):                                                                                                        # 손가락: 두 마디로 말아 쥠
        zz=-.031+k*.0205;L=.0065*(1-abs(k-1.3)/2)
        h=U(.007,h,cone(p,f(.05+L,.02,zz),f(.083+L,.004,zz),.0115*G,.0108*G),cone(p,f(.083+L,.004,zz),f(.07+L,-.02,zz),.0108*G,.0098*G))
    h=U(.008,h,cone(p,f(.028,-.008,.034),f(.056,-.022,.036),.0135*G,.012*G),cone(p,f(.056,-.022,.036),f(.078,-.026,.018),.012*G,.0105*G))   # 엄지
    return U(.02,d,h)
def legS(p,S,s):
    h,k,n=P['thigh'+S],P['shin'+S],P['foot'+S];g=1.17 if HY else 1;KK=.05 if HY else .028
    d=U(KK,cone(p,h,k,.083*g,.05*g),ell(p,OFF(MIX(h,k,.48),s*.008,0,.022),(.058*g,.15,.052*g)),ell(p,OFF(MIX(h,k,.55),0,0,-.026),(.05*g,.14,.045*g)))
    d=U(KK*.7,d,ell(p,OFF(k,-s*.024,.06,.02),(.027*g,.05,.027*g)),ell(p,OFF(k,s*.026,.085,.016),(.026*g,.06,.026*g)))           # 내·외측광근
    d=U(.022,d,ell(p,OFF(k,0,.005,.02),(.04*g,.047,.034*g)),cone(p,k,n,.045*g,.031*g))
    m=MIX(k,n,.32)
    d=U(.022,d,ell(p,OFF(m,-s*.014,.008,-.027),(.035*g,.095,.036*g)),ell(p,OFF(m,s*.017,.018,-.023),(.031*g,.085,.034*g)),cone(p,OFF(k,0,-.05,.029),OFF(n,0,.04,.013),.017,.015))
    d=U(.014,d,cone(p,OFF(m,0,-.06,-.03),OFF(n,0,.03,-.027),.013,.0105))                                                       # 아킬레스
    return U(.016,d,ell(p,OFF(n,s*.023,.004,0),(.016,.019,.017)),ell(p,OFF(n,-s*.023,.008,0),(.016,.019,.017)),cone(p,n,OFF(n,0,-.05,.0),.031*g,.03*g))
hy0=P['head'][1];HS=1.12 if HY else 1.03;HC=V(0,hy0+.01,-.01)
un=lambda p:(HC+(p-HC)/HS).astype(np.float32)
big=lambda f:(lambda p:f(un(p))*HS)
@big
def headS(p):
    c=hy0+.02
    if HY:
        d=U(.05,ell(p,(0,c+.15,-.012),(.087,.103,.101)),ell(p,(0,c+.07,.018),(.079,.085,.082)))
        d=U(.03,d,cone(p,(.052,c+.05,.0),(.018,c+.012,.066),.034,.028),cone(p,(-.052,c+.05,.0),(-.018,c+.012,.066),.034,.028),ell(p,(.042,c+.072,.066),(.03,.028,.024)),ell(p,(-.042,c+.072,.066),(.03,.028,.024)))
        d=U(.03,d,ell(p,(0,c+.004,.045),(.058,.03,.048)))                                                                      # 이중턱
        d=U(.016,d,cone(p,(-.05,c+.152,.078),(.05,c+.152,.078),.014,.014))                                                     # 눈썹뼈
        for s in (1,-1): d=smax(d,-ell(p,(s*.034,c+.13,.1),(.019,.01,.012)),.014)                                              # 눈두덩
        d=U(.012,d,cone(p,(0,c+.13,.094),(0,c+.094,.114),.0085,.016),ell(p,(0,c+.092,.118),(.0165,.0135,.013)),ell(p,(.016,c+.088,.104),(.012,.0095,.011)),ell(p,(-.016,c+.088,.104),(.012,.0095,.011)))
        d=U(.014,d,ell(p,(0,c+.02,.09),(.024,.016,.016)))
        ear=c+.105;ex=.09;er=(.017,.036,.023)
    else:
        d=U(.05,ell(p,(0,c+.135,-.014),(.077,.097,.096)),ell(p,(0,c+.075,.014),(.057,.074,.078)))
        d=U(.024,d,cone(p,(.044,c+.05,.004),(.014,c+.013,.071),.02,.0145),cone(p,(-.044,c+.05,.004),(-.014,c+.013,.071),.02,.0145),cone(p,(-.05,c+.145,.066),(.05,c+.145,.066),.02,.02))
        d=U(.018,d,ell(p,(.043,c+.1,.058),(.02,.015,.02)),ell(p,(-.043,c+.1,.058),(.02,.015,.02)))                               # 광대
        for s in (1,-1): d=smax(d,-ell(p,(s*.03,c+.124,.094),(.017,.0085,.011)),.012)                                          # 눈두덩
        d=U(.009,d,cone(p,(0,c+.126,.089),(0,c+.086,.111),.0058,.0092),ell(p,(0,c+.084,.1135),(.0098,.0085,.0095)),ell(p,(.0105,c+.079,.102),(.0082,.007,.009)),ell(p,(-.0105,c+.079,.102),(.0082,.007,.009)))
        d=U(.012,d,ell(p,(0,c+.012,.083),(.021,.016,.017)))   # 입술·턱끝
        ear=c+.105;ex=.083;er=(.016,.034,.022)
    for s in (1,-1):
        e=ell(p,(s*ex,ear,-.012),er,-.12);e=smax(e,-ell(p,(s*(ex+.012),ear+.004,-.004),(.008,.02,.011)),.006);d=smin(d,e,.008)
    n=cone(p,(0,hy0-.07,-.03),(0,hy0+.05,-.026),.06 if HY else .046,.058 if HY else .042)
    if not HY:
        n=U(.012,n,*[cone(p,(s*.052,hy0+.085,-.02),(s*.012,hy0-.075,.036),.012,.011) for s in (1,-1)])
        n=U(.008,n,ell(p,(0,hy0+.012,.021),(.011,.014,.01)))                                                                   # 목젖
    return smin(d,n,.03 if HY else .012)
def body(p):
    leg=np.minimum(legS(p,'L',1),legS(p,'R',-1));arm=np.minimum(armS(p,'L',1),armS(p,'R',-1))
    return smin(smin(smin(torso(p),leg,.03),arm,.045 if HY else .035),headS(p),.03)
# ================= 옷 =================
def fold(p,a,fy=95,fx=38):
    x,y,z=X_(p),Y_(p),Z_(p);r=np.sin(y*fy+x*fx+np.sin(z*40)*1.6);q=np.sin(y*fy*.64-x*fx*1.8+z*23+1)
    return a*((1-np.abs(r))*.9-.45+q*.45)
def top(p):
    y,x,z=Y_(p),X_(p),Z_(p)
    if HY:
        sl=1e9
        for S,s in (('L',1),('R',-1)):
            a,e=V(*P['arm'+S]),V(*P['fore'+S]);t=((p-a)@(e-a))/((e-a)@(e-a));c0=cone(p,tuple(a),tuple(a+(e-a)*.7),.083,.084)
            c0=c0-.003*np.exp(-((t-.57)/.022)**2)                                                                               # 소매 단
            sl=np.minimum(sl,smax(c0,(t-.6)*J['ua'],.006))
        q=np.stack([x,np.maximum(y,1.005),z],-1)                                                                                # 배 아래로 늘어지는 옷자락
        d=smin(np.minimum(torso(q)-.006*ss(1.0,.84,y),torso(p))-.013-.007*ss(.97,.9,y),sl,.05)+fold(p,.0019,46,22)*ss(1.33,1.2,y)
        d=d+.005*np.exp(-((y-1.165+.35*x*x)/.012)**2)*(z>0)-.0025*np.exp(-((y-.85)/.006)**2)
        return smax(d,.838-y,.006)
    d=torso(p)-.0085-.016*(1-ss(.93,1.12,y))+fold(p,.003,80,55)*(1-ss(1.18,1.34,y))-.0022*np.exp(-((y-.935)/.005)**2)
    neck=1-np.sqrt((x/.078)**2+((y-1.525)/np.where(z>-.02,.165,.085))**2)
    d=smax(d-.0026*np.exp(-(neck*.07/.006)**2),neck*.07,.004)                                                                   # 목 둘레 단
    for s in (1,-1):
        ah=.098-np.hypot((x-s*.222),(y-1.385)*.78);d=smax(d-.0026*np.exp(-(ah/.006)**2),ah,.004)
    return smax(d,.925-y,.005)
def shorts(p):
    y,x,z=Y_(p),X_(p),Z_(p);L=[];hem=.545 if HY else .768
    for S,s in (('L',1),('R',-1)):
        h,k=V(*P['thigh'+S]),V(*P['shin'+S]);t=1.0 if HY else .5;e=h+(k-h)*t
        L.append(cone(p,tuple(h+V(s*.002,.01,-.004)),tuple(e+V(s*.014,0,.002)),.112 if HY else .098,.106 if HY else .1))
    leg=np.minimum(*L);c=torso(p)-(.012 if HY else .014)
    d=smin(c,leg,.045 if HY else .022)+fold(p,.0034 if HY else .0026,60,34)
    top_=.93 if HY else .985
    d=d-.0035*ss(top_-.03,top_-.022,y)-.0022*np.exp(-((y-hem-.008)/.004)**2)                                                    # 허리 밴드·밑단
    if not HY:
        for s in (1,-1): d=smax(d,-(np.hypot((y-.765)*.55,z-.01)-.022)*np.where(x*s>.1,1,-1)-np.where(x*s>.1,0,1),.004)
    return smax(smax(d,hem-y,.005),y-top_,.005)
def towel(p):
    q=1e9;th=np.arctan2(X_(p),Z_(p)+.01)
    for r,y0,t in ((.098,1.43,.036),(.128,1.392,.036)):
        dx=np.hypot(X_(p),(Z_(p)+.01)*.93)-r;q=smin(q,np.hypot(dx,(Y_(p)-y0+.27*(Z_(p)+.01))*.85)-t,.016)
    return q+.0036*np.sin(th*7+Y_(p)*55)*np.sin(th*3+1)+fold(p,.0018)
def band(p):
    c=hy0+.02;h0=headS(p);p=un(p);y=Y_(p)-(.2*(Z_(p)-.08));return smax(h0-.0085,np.abs(y-(c+.171))-.0165,.003)
@big
def hairbase(p):
    c=hy0+.02;y,z=Y_(p),Z_(p)
    if HY:
        line=np.where(z>.03,c+.198+0*z,c+.198-(.03-z)*1.55);line=np.maximum(line,c+.045)
        return smax(ell(p,(0,c+.15,-.012),(.0895,.1055,.1035)),line-y,.004)
    line=c+.178+.2*(z-.08);line=np.where(z<-.03,line-(-.03-z)*1.5,line);return smax(ell(p,(0,c+.142,-.016),(.085,.103,.104)),line-y,.006)
@big
def stache(p):
    c=hy0+.02;d=U(.008,*[U(.01,cone(p,(s*.004,c+.075,.113),(s*.03,c+.068,.101),.0098,.0088),cone(p,(s*.03,c+.068,.101),(s*.046,c+.053,.084),.0088,.004)) for s in (1,-1)])
    return d+.0012*np.sin(X_(p)*900)
def foot(p,S,s,part):
    n=V(*P['foot'+S]);q=p-V(n[0],0,n[2]);G=1.09 if HY else 1.08;x,y,z=X_(q)/G*s,Y_(q),Z_(q)/G
    q=np.stack([x-.006*ss(0,.15,z),y,z],-1);hw=.034+.013*ss(-.02,.12,z)-.004*ss(.15,.2,z)
    ol=np.hypot(x-.004*ss(0,.1,z),np.maximum(0,np.abs(z-.055)-(.13-hw)))-hw
    up=.012*ss(.13,.2,z)+.006*ss(.03,.08,-z)
    if part=='sole':
        th=.03-.004*ss(0,.14,z);d=smax(smax(ol-.004,y-th-up,.005),up-y,.006)
        return d+.0016*np.exp(-((y-up-.011)/.0028)**2)+.0012*(np.sin(z*260)>.6)*(y-up<.008)                                      # 중창 홈·밑창 무늬
    b=U(.03,cone(q,(0,.045,-.035),(0,.036,.125),.041,.036),cone(q,(0,.075,-.022),(0,.052,.085),.038,.026),ell(q,(.002,.036,.13),(.043,.03,.052)))
    b=smax(b,.024+up-y,.004)
    if part=='col': return smax(smax(b-.004,np.abs(y-(.098-.25*(z+.02)))-.011,.004),z-.035,.004)
    if part=='acc': return smax(smax(b-.0025,np.abs(np.abs(z-.052+.9*(y-.05))-.011)-.0042,.002),np.abs(y-.056)-.022,.003)
    if part=='lace': return smax(smax(b-.0045,np.abs(np.mod(z-.04,.021)-.0105)-.0034,.002),smax(np.abs(x)-.021,np.maximum(.04-z,z-.112),.002),.002)
    return smax(b,y-.105,.006)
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
def obj(name,verts,tris,mat,target=0,keep=None):
    a,b,c3=(verts[tris[:,i]] for i in range(3))
    if np.einsum('ij,ij->i',a,np.cross(b,c3)).sum()<0: tris=tris[:,::-1]
    m=bpy.data.meshes.new(name);v=np.stack([verts[:,0],-verts[:,2],verts[:,1]],1).astype(np.float32)
    m.vertices.add(len(v));m.vertices.foreach_set('co',v.ravel());m.loops.add(tris.size);m.loops.foreach_set('vertex_index',tris.ravel().astype(np.int32))
    m.polygons.add(len(tris));m.polygons.foreach_set('loop_start',np.arange(0,tris.size,3,dtype=np.int32));m.update(calc_edges=True);m.validate()
    o=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(o);m.materials.append(mat)
    if target and target<len(tris):
        bpy.context.view_layer.objects.active=o;o.select_set(True)
        def dec(tg,frozen=False):
            n=len(o.data.polygons)
            if tg>=n:return
            k=o.modifiers.new('d','DECIMATE');k.ratio=tg/n
            if frozen:                                   # 얼굴·손은 그대로 두고 나머지만 줄인다
                g=o.vertex_groups.new(name='keep');w=keep(pts(o));g.add([int(i) for i in np.nonzero(w>.3)[0]],1.0,'REPLACE');k.vertex_group='keep';k.invert_vertex_group=True
            bpy.ops.object.modifier_apply(modifier='d')
            if frozen:o.vertex_groups.clear()
        if keep is None:dec(target)
        else:dec(target*3.4);dec(target,True)
        o.select_set(False)
    m.polygons.foreach_set('use_smooth',np.ones(len(m.polygons),bool));m.update();return o
def pts(o):
    a=np.empty(len(o.data.vertices)*3,np.float32);o.data.vertices.foreach_get('co',a);a=a.reshape(-1,3);return np.stack([a[:,0],a[:,2],-a[:,1]],1)
bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(n,c,img=None):
    m=bpy.data.materials.new(n);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*[(int(c[i:i+2],16)/255)**2.2 for i in (1,3,5)],1);b.inputs['Roughness'].default_value=.9
    if img is not None:
        img.save(f'{OUT}/{who}_{n}.png');t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(f'{OUT}/{who}_{n}.png');m.node_tree.links.new(t.outputs['Color'],b.inputs['Base Color'])
    return m
SK='#f9e9d9'
M={k:mat(k,c) for k,c in (dict(skin=SK,top='#fbfaf6',short='#4a4c52',hair='#8d8a86',towel='#dfe6ea',ink='#17140f',shoe='#8b8f94',sole='#f4f3ef',acc='#3c3f45',col='#5b5f66') if HY else dict(skin=SK,top='#202126',short='#191a1e',hair='#15130f',band='#f7f7f4',ink='#17140f',shoe='#f7f6f2',sole='#f1efe9',acc='#1d1d20',col='#1d1d20')).items()}
M['main']=mat('main','#ffffff');M['spk']=mat('spk','#ffffff')
if HY:                                                               # 짧게 깎은 머리 결
    nt=M['hair'].node_tree;tc=nt.nodes.new('ShaderNodeTexCoord');nz=nt.nodes.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=1400;nz.inputs['Detail'].default_value=0;rp=nt.nodes.new('ShaderNodeValToRGB')
    rp.color_ramp.elements[0].position=.42;rp.color_ramp.elements[0].color=(.12,.115,.11,1);rp.color_ramp.elements[1].position=.6;rp.color_ramp.elements[1].color=(.36,.35,.34,1)
    nt.links.new(tc.outputs['Object'],nz.inputs['Vector']);nt.links.new(nz.outputs['Fac'],rp.inputs['Fac']);nt.links.new(rp.outputs['Color'],nt.nodes['Principled BSDF'].inputs['Base Color'])
UP='/root/.claude/uploads/3765c614-e662-532c-babd-269202a38527/'
def art(k):
    a=Image.open(glob.glob(UP+k+'*')[0]).convert('RGBA');b=Image.new('RGBA',a.size,'#fff');b.alpha_composite(a);return b.convert('L')
c=hy0+.02;TW=1024
A=art('f098b284' if HY else '2dea665f');cx,chin,mp=((298,186,.00154) if HY else (320,249,.00153));chinY=c-.012 if HY else c-.004
FW=.17 if HY else .15;FH=.2 if HY else .185;y0=chinY-.012
box=(cx-FW/2/mp,chin+(.012-FH)/mp,cx+FW/2/mp,chin+.012/mp)
img=A.transform((TW,int(TW*FH/FW)),Image.EXTENT,box,Image.BICUBIC).filter(ImageFilter.GaussianBlur(1.6));w,h=img.size
g=np.asarray(img,np.float32)/255;yy,xx=np.mgrid[0:h,0:w];mx=(xx/w-.5)*FW;my=y0+(1-yy/h)*FH
if HY: msk=ss(1,.86,np.hypot(mx/.066,(my-(c+.092))/.088))*ss(c+.18,c+.168,my)
else:  msk=ss(1,.86,np.hypot(mx/.0565,(my-(c+.088))/.086))*ss(c+.156,c+.15,my)
g=1-(1-g)*msk;g=np.clip((g-.2)/.5,0,1)**.9;rgb=np.stack([g*int(SK[i:i+2],16) for i in (1,3,5)],-1)                              # 펜선을 또렷하게
M['face']=mat('face','#ffffff',Image.fromarray(rgb.astype(np.uint8)))
if not HY: M['bib']=mat('bib','#ffffff',A.crop((0,0,600,600)).transform((400,440),Image.QUAD,(250,373,243,484,365,495,378,376),Image.BICUBIC).point(lambda v:0 if v<70 else min(255,int(v*1.12))).convert('RGB'))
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
    hd=ss(hy0-.035,hy0+.035,y)*(np.abs(x)<.135);sp=ss(J['spine']-.06,J['spine']+.1,y);Tt=torso(p)
    rest=1-hd;w['head']=hd
    for S,s_ in (('L',1),('R',-1)):
        a,e=(V(*P[k+S]) for k in ('arm','fore'));u=(e-a)/np.linalg.norm(e-a);t=(p-a)@u
        m=ss(-.03,.022,Tt-armS(p,S,s_))*ss(-.05,.045,t)*(x*s_>0)*rest;f=ss(-.032,.032,t-J['ua'])
        w['arm'+S]=m*(1-f);w['fore'+S]=m*f
        a,e=(V(*P[k+S]) for k in ('thigh','shin'));u=(e-a)/np.linalg.norm(e-a);t=(p-a)@u
        m=ss(-.055,.075,t)*ss(-.02,.022,x*s_)*hem*(y<J['spine'])*(1-np.clip(w['arm'+S]+w['fore'+S],0,1));f=ss(-.04,.04,t-J['th']);q=ss(.025,-.02,y-P['foot'+S][1]+.01)
        w['thigh'+S]=m*(1-f);w['shin'+S]=m*f*(1-q);w['foot'+S]=m*f*q
    rem=np.clip(1-sum(w.values()),0,1);w['spine']=rem*sp;w['hips']=rem*(1-sp)
    W=np.stack([w[k] for k in BN],1);return W/W.sum(1,keepdims=True)
LOW=[];HI=[]
def bind(o,rigid=None,hem=1):
    p=pts(o)
    if rigid: w=np.zeros((len(p),len(BN)));w[:,BN.index(rigid)]=1
    else: w=weights(p,hem)
    th=np.sort(w,1)[:,-4][:,None];w=np.where((w>=th)&(w>.004),w,0);w/=w.sum(1,keepdims=True)
    for j,n in enumerate(BN):
        g=o.vertex_groups.new(name=n)
        for a in np.nonzero(w[:,j]>0)[0]:g.add([int(a)],float(w[a,j]),'REPLACE')
    return o
VS=1.6 if FAST else 1
def add(n,f,lo,hi,v,m,target,rigid=None,hem=1,keep=None):
    a,t=mesh(f,lo,hi,v*VS);HI.append(obj(n+'_hi',a,t,M[m]));o=bind(obj(n,a,t,M['main'],target,keep),rigid,hem);LOW.append(o);log(n,len(t),'→',len(o.data.polygons));return o
keepw=lambda p:np.maximum(ss(hy0-.01,hy0+.03,p[:,1]),np.maximum(*[ss(.11,.06,np.linalg.norm(p-V(*P['hand'+S])-V(0,-.05,0),axis=1)) for S in 'LR']))
base=add('body',body,(-.52,.02,-.2),(.52,1.8,.3),.0036,'skin',17000,keep=keepw)
add('top',top,(-.42,.82,-.24),(.42,1.5,.32),.004,'top',7500 if HY else 4500,hem=.3)
add('shorts',shorts,(-.32,.5,-.24),(.32,1.0,.26),.004,'short',5000 if HY else 3200)
for S,s in (('L',1),('R',-1)):
    n=P['foot'+S];lo=(n[0]-.085,-.006,-.1);hi=(n[0]+.085,.14,.21)
    for part,m,tg,v in (('shoe','shoe',1300,.003),('sole','sole',900,.003),('col','col',500,.003),('acc','acc',700,.0026),('lace','ink',800,.0024)):
        add(part+S,lambda p,S=S,s=s,part=part:foot(p,S,s,part),lo,hi,v,m,tg,'foot'+S)
hl,hh=(-.14,hy0-.02,-.17),(.14,hy0+.33,.17)
add('hair',hairbase,hl,hh,.0034,'hair',2200,'head')
if HY:
    add('stache',stache,(-.08,hy0+.04,.05),(.08,hy0+.16,.17),.002,'ink',1600,'head')
    add('towel',towel,(-.22,1.25,-.22),(.22,1.56,.22),.004,'towel',4500)
else:
    add('band',band,hl,hh,.003,'band',1800,'head')
    rng=np.random.default_rng(5);vs=[];ts=[];c0=V(0,c+.142,-.016);N=170                                                          # 삐죽 머리 가닥
    for i in range(N):
        y=1-(i+.5)/N*1.32;r=math.sqrt(max(0,1-y*y));a=i*2.39996;d=V(r*math.cos(a),y,r*math.sin(a));s0=c0+d*V(.08,.098,.1)
        if s0[1]<c+.186+.2*(s0[2]-.08)-max(0,-.02-s0[2])*1.35: continue
        L=.07+.038*rng.random()+.02*max(0,d[1]);L*=.72 if s0[2]>.05 else 1;dr=d*V(1.05,.8,.8)+V(0,.42,-.28)+V(*(rng.normal(0,.12,3)));dr/=np.linalg.norm(dr);bend=V(d[0]*.3,.22,-.12)
        u=np.cross(dr,V(0,.3,1));u/=np.linalg.norm(u);w2=np.cross(dr,u);k0=len(vs);rr=.0215+.005*rng.random();Q=6;R=5
        for j in range(R):
            f=j/R;ce=s0-dr*.012+dr*L*f+bend*L*f*f*.6;q=rr*(1-f)**.75*(1.1 if j==1 else 1)
            for m in range(Q):
                b=m/Q*2*math.pi;rg=1+.16*(m%2)                                                                                 # 결을 따라 골을 준다
                vs.append(ce+(u*math.cos(b)+w2*math.sin(b)*.62)*q*rg)
        vs.append(s0-dr*.012+dr*L+bend*L*.6);tip=len(vs)-1
        for j in range(R-1):
            for m in range(Q):
                a0=k0+j*Q+m;a1=k0+j*Q+(m+1)%Q;ts+=[(a0,a1,a0+Q),(a1,a1+Q,a0+Q)]
        for m in range(Q): ts.append((k0+(R-1)*Q+m,k0+(R-1)*Q+(m+1)%Q,tip))
    vs=HC+(np.array(vs,np.float32)-HC)*HS;ts=np.array(ts)
    for nm,mm in (('spikes_hi','hair'),('spikes','spk')):
        o=obj(nm,vs,ts,M[mm]);bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT');o.select_set(False)
        (HI if mm=='hair' else LOW).append(o)
    bind(o,'head')
    nx,ny=9,10;xs=np.linspace(-.092,.092,nx);ys=np.linspace(1.045,1.245,ny);g=np.stack(np.meshgrid(xs,ys,indexing='ij'),-1).reshape(-1,2);z=np.full(len(g),.25)
    for _ in range(60): z-=np.maximum(top(np.stack([g[:,0],g[:,1],z],-1).astype(np.float32)),0)*.9
    z=z.reshape(nx,ny);z=(z+np.pad(z,1,'edge')[:-2,1:-1]+np.pad(z,1,'edge')[2:,1:-1])/3;z=z.reshape(-1);vv=np.stack([g[:,0],g[:,1],z+.006],-1).astype(np.float32);tt=[]
    for i in range(nx-1):
        for j in range(ny-1):
            a=i*ny+j;tt+=[(a,a+ny,a+1),(a+ny,a+ny+1,a+1)]
    bib=obj('bib',vv,np.array(tt),M['bib']);uv=bib.data.uv_layers.new(name='UVMap')
    for l in bib.data.loops:
        i,j=divmod(l.vertex_index,ny);uv.data[l.index].uv=(i/(nx-1),j/(ny-1))
    w0=weights(vv);bind(bib,'spine');bib.parent=rig;k2=bib.modifiers.new('Armature','ARMATURE');k2.object=rig;bib.hide_render=True
log('parts done')
# ---- 옷에 덮인 피부 제거, 얼굴 면 표시 ----
p=pts(base);f=[top,shorts]+([towel] if HY else []);cov=np.minimum.reduce([q(p) for q in f])<-.0065
cov|=np.minimum(foot(p,'L',1,'shoe'),foot(p,'R',-1,'shoe'))<-.004
bm=bmesh.new();bm.from_mesh(base.data);bm.verts.ensure_lookup_table()
bmesh.ops.delete(bm,geom=[q for q in bm.faces if all(cov[x.index] for x in q.verts)],context='FACES');bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS');bm.to_mesh(base.data);bm.free()
base.data.materials.append(M['face']);p=pts(base);pu=un(p);uv=base.data.uv_layers.new(name='proj')
n=np.empty(len(base.data.vertices)*3,np.float32);base.data.vertices.foreach_get('normal',n);n=-n.reshape(-1,3)[:,1]
for q in base.data.polygons:
    ix=list(q.vertices);a=pu[ix]
    if (a[:,1]>y0+.002).all() and (a[:,1]<y0+FH-.002).all() and (np.abs(a[:,0])<FW/2-.002).all() and n[ix].mean()>.05 and (a[:,2]>.02).all(): q.material_index=1
    for l in q.loop_indices:
        b=pu[base.data.loops[l].vertex_index];uv.data[l].uv=(b[0]/FW+.5,(b[1]-y0)/FH)
# ---- 한 덩어리로 합치고 펼치기 ----
bpy.ops.object.select_all(action='DESELECT')
for o in LOW:o.select_set(True)
bpy.context.view_layer.objects.active=base;bpy.ops.object.join();low=base;low.name=who
at=low.data.uv_layers.new(name='atlas');low.data.uv_layers.active=at;at.active_render=True
mi=np.zeros(len(low.data.polygons),np.int32);low.data.polygons.foreach_get('material_index',mi);names=[m.name for m in low.data.materials];spk=mi==names.index('spk') if 'spk' in names else mi<0
low.data.polygons.foreach_set('select',~spk);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.uv.smart_project(angle_limit=rad(66),island_margin=.0025);bpy.ops.object.mode_set(mode='OBJECT')
uvs=np.zeros(len(low.data.loops)*2,np.float32);at=low.data.uv_layers['atlas'];at.data.foreach_get('uv',uvs);uvs=uvs.reshape(-1,2)*.97                  # 위쪽 띠는 머리 가닥용 단색
ls=np.zeros(len(low.data.polygons),np.int32);low.data.polygons.foreach_get('loop_start',ls)
for q in np.nonzero(spk)[0]: uvs[ls[q]:ls[q]+3]=(.5,.988)
at.data.foreach_set('uv',uvs.ravel());mi[spk]=names.index('main');low.data.polygons.foreach_set('material_index',mi)
low.parent=rig;k2=low.modifiers.new('Armature','ARMATURE');k2.object=rig
log('joined',len(low.data.polygons),'uv ok')
# ---- 굽기: 고해상도의 굴곡·그늘·색을 그림으로 ----
sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.render.threads_mode='FIXED';sc.render.threads=3
wd=bpy.data.worlds.new('w');sc.world=wd;wd.light_settings.distance=.22
SZ=1024 if FAST else 2048;tex=[]
for m in (M['main'],M['face']):
    t=m.node_tree.nodes.new('ShaderNodeTexImage');m.node_tree.nodes.active=t;tex.append(t)
def bake(kind,size,samples,cs='sRGB',**kw):
    im=bpy.data.images.new(kind,size,size,alpha=False);im.colorspace_settings.name=cs
    for t in tex:t.image=im
    sc.cycles.samples=samples;bpy.ops.object.select_all(action='DESELECT')
    for o in HI:o.select_set(True)
    low.select_set(True);bpy.context.view_layer.objects.active=low
    bpy.ops.object.bake(type=kind,use_selected_to_active=True,cage_extrusion=.006,max_ray_distance=.024,margin=6,**kw)
    im.filepath_raw=f'{OUT}/{who}_{kind}.png';im.file_format='PNG';im.save();log('baked',kind);return im
bake('NORMAL',SZ,1,'Non-Color',normal_space='TANGENT')
bake('DIFFUSE',SZ,1,pass_filter={'COLOR'})
bake('AO',SZ//2,12 if FAST else 28,'Non-Color')
C=Image.open(f'{OUT}/{who}_DIFFUSE.png').convert('RGB');Ao=Image.open(f'{OUT}/{who}_AO.png').convert('L').resize(C.size,Image.BICUBIC).filter(ImageFilter.GaussianBlur(1.2))
hc=tuple(int('#15130f'[i:i+2],16) for i in (1,3,5));Nm=Image.open(f'{OUT}/{who}_NORMAL.png').convert('RGB');st=int(C.size[1]*.024)
C.paste(hc,(0,0,C.size[0],st));Ao.paste(255,(0,0,C.size[0],st));Nm.paste((128,128,255),(0,0,C.size[0],st))
C.putalpha(Ao);C.save(f'{OUT}/{who}_c.webp',quality=84,method=4);Nm.save(f'{OUT}/{who}_n.webp',quality=92,method=4)
for t,m in zip(tex,(M['main'],M['face'])):m.node_tree.nodes.remove(t)
for o in HI:bpy.data.objects.remove(o,do_unlink=True)
# 얼굴 면은 원본 그림 좌표로
pr=low.data.uv_layers['proj'];at=low.data.uv_layers['atlas'];fi=list(low.data.materials).index(M['face'])
for q in low.data.polygons:
    if q.material_index==fi:
        for l in q.loop_indices:at.data[l].uv=pr.data[l].uv
low.data.uv_layers.remove(low.data.uv_layers['proj'])
if not HY: bib.hide_render=False
log('tris',len(low.data.polygons))
# ================= 달리기 동작 =================
KT=[0,.1,.2,.33,.45,.57,.7,.82,.92];TH=[27,17,2,-23,-20,8,38,41,34];KN=[14,34,34,16,48,94,92,52,20];AN=[-4,-16,-20,24,24,10,0,-6,-6]
def cyc(a,q):
    q%=1;n=9;i=max(k for k in range(9) if q>=KT[k]);t1=1 if i==8 else KT[i+1];u=(q-KT[i])/(t1-KT[i]);g=lambda j:a[j%n];A0,A1,A2,A3=g(i-1),g(i),g(i+1),g(i+2);return A1+.5*u*(A2-A0+u*(2*A0-5*A1+4*A2-A3+u*(3*(A1-A2)+A3-A0)))
from mathutils import Matrix,Vector
sc.render.fps=30;sc.frame_start=0;sc.frame_end=22;Cm=Matrix(((1,0,0),(0,0,-1),(0,1,0)))
def setrot(b,m):
    R=Cm@m@Cm.transposed();bl=rig.data.bones[b].matrix_local.to_3x3();pb=rig.pose.bones[b];pb.rotation_mode='QUATERNION';pb.rotation_quaternion=(bl.inverted()@R@bl).to_quaternion()
Rx=lambda d:Matrix.Rotation(rad(d),3,'X');Ry=lambda d:Matrix.Rotation(rad(d),3,'Y');Rz=lambda d:Matrix.Rotation(rad(d),3,'Z')
rig.animation_data_create();rig.animation_data.action=bpy.data.actions.new('Run')
for fr in range(23):
    ph=fr/22;lowy=9
    for S,of,s in (('L',0,1),('R',.5,-1)):
        th,kn,an=cyc(TH,ph+of),cyc(KN,ph+of),cyc(AN,ph+of);to=cyc(TH,ph+of+.5)
        setrot('thigh'+S,Rx(-th)@Rz(-s*3.5));setrot('shin'+S,Rz(s*3.5)@Rx(kn)@Rz(-s*3.5));setrot('foot'+S,Rz(s*3.5)@Rx(an)@Rz(-s*3.5))
        setrot('arm'+S,Rx(-(-24+.82*to))@Rz(s*((15 if HY else 9)-28)));setrot('fore'+S,Rz(s*28)@Ry(-s*20)@Rx(-(98-.32*to))@Rz(-s*28))
        a=rad(-th);b=a+rad(kn);cc=b+rad(an);ay=-.03-J['th']*math.cos(a)-J['sh']*math.cos(b);lowy=min(lowy,ay-.085*math.cos(cc)-max(-.07*math.sin(cc),.18*math.sin(cc)))
    tw=math.sin(ph*2*math.pi+.5);setrot('hips',Ry(math.degrees(tw*.12)));setrot('spine',Ry(math.degrees(-tw*.26))@Rx(6));setrot('head',Ry(math.degrees(tw*.12))@Rx(-4))
    fly=.045*max(0,math.cos((ph*2-.83)*2*math.pi));rig.pose.bones['hips'].location=rig.data.bones['hips'].matrix_local.to_3x3().inverted()@Vector((0,0,-lowy+fly-J['hipY']))
    rig.pose.bones['hips'].keyframe_insert('location',frame=fr)
    for b in BN: rig.pose.bones[b].keyframe_insert('rotation_quaternion',frame=fr)
for o in bpy.data.objects:o.select_set(True)
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{who}.blend')
bpy.ops.export_scene.gltf(filepath=f'{OUT}/{who}.glb',export_format='GLB',export_animations=True,export_yup=True,export_image_format='WEBP',export_tangents=False)
json.dump({'ch':who,'P':{k:[round(float(x),4) for x in v] for k,v in P.items()},'J':J},open(f'{OUT}/{who}.json','w'));log('done')
