"""거리장(SDF) 조각 도구: 작은 상자 구간만 계산해 빠르게 붙이고 깎는다. y가 위, +z가 앞."""
import numpy as np
from skimage import measure
S=np.sqrt
def sub(a,b):return np.maximum(a,-b)
def smin(a,b,k):
    if k<=0:return np.minimum(a,b)
    h=np.clip(.5+.5*(b-a)/k,0,1);return b+(a-b)*h-k*h*(1-h)
def smax(a,b,k):return -smin(-a,-b,k)
def ell(c,r):
    def f(x,y,z):
        a,b,d=(x-c[0])/r[0],(y-c[1])/r[1],(z-c[2])/r[2];k=S(a*a+b*b+d*d)+1e-9
        g=S((a/r[0])**2+(b/r[1])**2+(d/r[2])**2)+1e-9;return k*(k-1)/g
    m=max(r);return f,(c[0]-r[0],c[1]-r[1],c[2]-r[2],c[0]+r[0],c[1]+r[1],c[2]+r[2])
def cap(a,b,r0,r1=None):
    r1=r0 if r1 is None else r1;a=np.array(a,float);b=np.array(b,float);d=b-a;L=d@d
    def f(x,y,z):
        t=np.clip(((x-a[0])*d[0]+(y-a[1])*d[1]+(z-a[2])*d[2])/L,0,1)
        return S((x-a[0]-d[0]*t)**2+(y-a[1]-d[1]*t)**2+(z-a[2]-d[2]*t)**2)-(r0+(r1-r0)*t)
    m=max(r0,r1);lo=np.minimum(a,b)-m;hi=np.maximum(a,b)+m;return f,(*lo,*hi)
def rot(rx=0,ry=0,rz=0):
    cx,sx,cy,sy,cz,sz=np.cos(rx),np.sin(rx),np.cos(ry),np.sin(ry),np.cos(rz),np.sin(rz)
    return np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])@np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])@np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]])
def box(c,h,r=.02,R=None):
    R=np.eye(3) if R is None else R
    def f(x,y,z):
        p=[x-c[0],y-c[1],z-c[2]];q=[np.abs(R[0][i]*p[0]+R[1][i]*p[1]+R[2][i]*p[2])-h[i]+r for i in range(3)]
        return S(sum(np.maximum(a,0)**2 for a in q))+np.minimum(np.maximum(np.maximum(q[0],q[1]),q[2]),0)-r
    e=np.abs(R)@np.array(h);return f,(*(np.array(c)-e),*(np.array(c)+e))
def tor(c,R,r,sy=1,sz=1):
    def f(x,y,z):
        q=S((x-c[0])**2+((z-c[2])/sz)**2)-R;return (S(q*q+((y-c[1])/sy)**2)-r)*min(1,sy)
    return f,(c[0]-R-r,c[1]-r*sy,c[2]-(R+r)*sz,c[0]+R+r,c[1]+r*sy,c[2]+(R+r)*sz)
def lathe(c,prof,ex=1,ez=1,fold=None):
    """prof = [(y, 반지름)], ex/ez = 단면 비율, fold(theta,y,t) = 표면 굴곡"""
    ys=np.array([p[0] for p in prof]);rs=np.array([p[1] for p in prof])
    def f(x,y,z):
        X,Z=(x-c[0])/ex,(z-c[2])/ez;Y=y-c[1];q=S(X*X+Z*Z);r=np.interp(Y,ys,rs)
        if fold is not None:r=r+fold(np.arctan2(X,Z),Y)
        d=(q-r)*min(ex,ez)*.92;v=np.maximum(ys[0]-Y,Y-ys[-1]);return np.where((d>0)&(v>0),S(np.maximum(d,0)**2+np.maximum(v,0)**2),np.maximum(d,v))
    m=max(rs)+.12;return f,(c[0]-m*ex,c[1]+ys[0],c[2]-m*ez,c[0]+m*ex,c[1]+ys[-1],c[2]+m*ez)
def scales(u,v,w,h,t=.02):
    """비늘 갑옷: 아래로 갈수록 두꺼워지는 판이 벽돌처럼 엇갈린다"""
    r=np.floor(v/h);fu=np.abs((u/w+.5*(r%2))%1-.5)*2;fv=(v/h)%1
    rnd=np.clip((fu**2.2*.34+.02-fv)/.1,0,1);e=np.clip((fu-.84)/.14,0,1)
    return t*(1-fv)*(1-e)*(1-rnd)-t*.25*np.maximum(e,rnd)
class Clay:
    def __init__(s,lo,hi,h):
        s.lo=np.array(lo,float);s.h=h;s.n=(np.ceil((np.array(hi)-s.lo)/h)).astype(int)+1;s.a=np.full(s.n,9.,np.float32);s.ax=[s.lo[i]+np.arange(s.n[i])*h for i in range(3)]
    def _sl(s,b,m):
        r=[]
        for i in range(3):
            a=max(0,int((b[i]-m-s.lo[i])/s.h));c=min(s.n[i],int((b[i+3]+m-s.lo[i])/s.h)+2)
            if c<=a:return None
            r.append(slice(a,c))
        return tuple(r)
    def _ev(s,p,k,disp):
        f,b=p;q=s._sl(b,.12+k)
        if q is None:return None,None
        x,y,z=[a[i].astype(np.float32) for a,i in zip(s.ax,q)];x=x[:,None,None];y=y[None,:,None];z=z[None,None,:];d=f(x,y,z)
        if disp is not None:d=d-disp(x,y,z)
        return q,np.broadcast_to(d,s.a[q].shape).astype(np.float32)
    def add(s,p,k=0.,disp=None):
        q,d=s._ev(p,k,disp)
        if q:s.a[q]=smin(s.a[q],d,k)
        return s
    def cut(s,p,k=0.,disp=None):
        q,d=s._ev(p,k,disp)
        if q:s.a[q]=smax(s.a[q],-d,k)
        return s
    def merge(s,o,k=0.):s.a=smin(s.a,o.a,k);return s
    def mir(s,f,k=0.,disp=None):
        for m in (1,-1):s.add(f(m),k,disp)
        return s
    def mesh(s,colfn=None):
        """표면 + 꼭짓점 색(움푹한 곳은 어둡게, 모서리는 밝게)"""
        from scipy.ndimage import map_coordinates,gaussian_filter
        a=np.clip(s.a,-.6,.6);a=gaussian_filter(a,.55);v,f,n,_=measure.marching_cubes(a,0.,gradient_direction='ascent')
        g=np.stack([map_coordinates(c,v.T,order=1) for c in np.gradient(a)],1);g/=np.linalg.norm(g,axis=1)[:,None]+1e-9
        full=gaussian_filter(np.clip(s.a,-.6,.6),.8);ao=np.ones(len(v))
        for d,w in ((.05,.6),(.1,.5),(.2,.42),(.4,.34)):
            smp=map_coordinates(full,(v+g*d/s.h).T,order=1,mode='nearest');ao-=w*np.clip(1-smp/d,0,1)*.75
        edge=map_coordinates(full,(v-g*.045/s.h).T,order=1);cv=np.clip((edge+.045)/.045,0,1)
        p=v*s.h+s.lo;q=p-p.mean(0)
        if np.einsum('ij,ij->i',q[f[:,0]],np.cross(q[f[:,1]],q[f[:,2]])).sum()<0:f=f[:,::-1].copy()   # 면이 바깥을 보게
        return p,f,np.clip(ao,0,1),cv
