from sdf import *
PI=np.pi
def build(h=.02):
    c=Clay((-2.9,-.05,-1.5),(3.3,2.6,1.5),h)
    c.add(box((0,.12,0),(2.5,.12,1.05),.05))
    # 선체: 아래가 좁고 널판이 겹친다
    pl=lambda x,y,z:.03*((y/.16)%1)-.012*(np.abs((x/.7+.5*(np.floor(y/.16)%2))%1-.5)>.48)
    def hull(x,y,z):
        t=np.clip((y-.25)/.8,0,1);w=(.5+.42*t)*(1-np.clip(np.abs(x)/2.35,0,1)**3.2*.45);l=2.0+.35*t
        return np.maximum(np.maximum(np.maximum(np.abs(z)-w,np.abs(x)-l),.25-y),y-1.12)*.9
    c.add((hull,(-2.4,.25,-1,2.4,1.12,1)),0,pl)
    c.add(box((0,1.15,0),(2.4,.05,1.06),.03),.01)
    # 방패판과 포 구멍
    c.add(box((0,1.33,0),(2.2,.17,.98),.03),.01)
    for m in (1,-1):
        for i in range(7):
            x=-1.8+i*.6;c.cut(box((x,1.33,m*1.0),(.12,.1,.1),.03),.01);c.add(cap((x,1.33,m*.9),(x,1.33,m*1.13),.055,.065),.01)
            c.add(cap((x+.25,1.05,m*.98),(x-.1,.38,m*1.32),.032),.01);c.add(ell((x-.13,.33,m*1.35),(.1,.16,.03)),.01)
    # 거북 등: 육각 철갑과 쇠못
    def hexd(x,y,z):
        u,v=x/.36,z/.31
        q=(2/3*u,(-1/3*u+np.sqrt(3)/3*v));X,Z=q;Y=-X-Z;rx,ry,rz=np.round(X),np.round(Y),np.round(Z);dx,dy,dz=np.abs(rx-X),np.abs(ry-Y),np.abs(rz-Z)
        rx=np.where((dx>dy)&(dx>dz),-ry-rz,rx);rz=np.where((dz>=dx)&(dz>=dy),-rx-ry,rz);X=X-rx;Z=Z-rz;Y=-X-Z
        return np.maximum(np.maximum(np.abs(X-Y),np.abs(Y-Z)),np.abs(Z-X))
    c.add(ell((0,1.42,0),(2.25,.78,.98)),.03,lambda x,y,z:np.where(hexd(x,y,z)<.86,.022,-.014)*(y>1.5))
    for i in range(-5,6):
        for j in range(-2,3):
            x,z=i*.37+.18*(j%2),j*.34;q=1-(x/2.25)**2-(z/.98)**2
            if q>.12:y=1.42+.78*q**.5;c.add(cap((x,y-.03,z),(x*1.01,y+.16,z*1.06),.035,.006),.01)
    c.add(cap((-1.9,1.85,0),(1.9,1.85,0),.05),.03)
    # 용머리
    c.add(cap((1.95,1.3,0),(2.45,1.75,0),.27,.2),.06,lambda x,y,z:scales(np.arctan2(z,y-1.5)*.25,x+y,.11,.1,.025));c.add(ell((2.62,1.88,0),(.32,.2,.2)),.06);c.add(box((2.88,1.9,0),(.2,.07,.13),.05),.05);c.add(box((2.82,1.72,0),(.18,.045,.11),.03),.03)
    c.cut(ell((2.95,1.805,0),(.2,.03,.12)),.01)
    for m in (1,-1):
        c.add(ell((2.68,2.03,m*.11),(.075,.065,.06)),.015);c.add(ell((3.03,1.97,m*.06),(.05,.045,.045)),.02);c.add(cap((2.55,2.03,m*.1),(2.2,2.4,m*.22),.05,.015),.02);c.add(cap((2.45,1.85,m*.18),(2.2,1.9,m*.36),.06,.02),.02);c.add(cap((3.0,1.88,m*.11),(3.15,1.72,m*.28),.02,.01),.01)
        for k in range(4):c.add(cap((2.8+k*.06,1.84,m*.08),(2.8+k*.06,1.79,m*.085),.018,.006),.005)
    for k in range(5):c.add(cap((2.5-k*.13,2.05-k*.1,0),(2.42-k*.13,2.22-k*.1,0),.05,.012),.02)
    c.add(cap((-2.1,1.4,0),(-2.6,1.95,0),.16,.05),.05,lambda x,y,z:.015*np.sin(x*40))
    return c
