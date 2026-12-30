# The song on the beach (song.md): our own melody, every sound reckoned out. Writes rumba.wav where it is run.
import numpy as np, wave
from scipy.signal import lfilter, fftconvolve, butter, sosfilt
SR=44100; BPM=113; S=60/BPM/4; BAR=16*S; rng=np.random.default_rng(11)
P={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def midi(n): return P[n[0]]+(n[1]=='#')+12*(int(n[-1])+1)
def hz(m): return 440*2**((m-69)/12)
def sos(x,kind,f,o=2): return sosfilt(butter(o,f,kind,fs=SR,output='sos'),x)
def body(seed,air=98):
    """En gitarrkropps klang: luft- och lockresonanser och många korta däröver."""
    r=np.random.default_rng(seed); n=int(.25*SR); t=np.arange(n)/SR; h=np.zeros(n); h[0]=1
    for f,q,a in [(air,9,1.6),(air*1.98,14,1.9),(air*2.35,16,1.4),(air*2.9,18,1.2),(air*4.1,22,1.2),(air*5.2,24,1.1)]: h+=a*2*np.pi*f/(q*SR)*np.exp(-np.pi*f/q*t)*np.sin(2*np.pi*f*t)
    for f in np.exp(r.uniform(np.log(550),np.log(5200),70)): h+=.02*r.choice([-1,1])*(700/f)**.35*np.exp(-np.pi*f/r.uniform(22,40)*t)*np.sin(2*np.pi*f*t)
    return h
BODY=[body(1),body(2,104),body(3,93)]
cache={}; SHELF=1.1
def string(m,vel,dur,var,pos,mute=False):
    """En nylonsträng: triangelformat anslag vid `pos`, mjukare ju svagare."""
    key=(m,round(vel,1),round(dur,1),var,pos,mute)
    if key in cache: return cache[key]
    r=np.random.default_rng(hash(key)%2**31); f=hz(m); n=int(SR*dur); y=np.zeros(n)
    t60=.09 if mute else 5.2*(110/f)**.55
    for cents,w,tk in ((-.7,.65,1),(.9,.35,1.5)):   # strängen svänger åt två håll, inte riktigt lika
        fq=f*2**(cents/1200); b=.5 if mute else .2; per=SR/fq-b; k=int(per); fr=per-k
        ph=(np.arange(k)+r.uniform())/k; be=pos+r.uniform(-.015,.015); x=np.where(ph%1<be,1/be,-1/(1-be))*.16
        x=x+r.normal(0,.10,k); x-=x.mean(); cut=min(12000,(2600+6500*vel)*(1+f/900)); c=np.exp(-2*np.pi*cut/SR)
        x=lfilter([1-c],[1,-c],np.tile(x,3))[-k:]; ex=np.zeros(n); ex[:min(k,n)]=x[:n]
        h=np.convolve([1-b,b],[1-fr,fr])*10**(-3/(fq*t60*tk)); a=np.zeros(k+3); a[0]=1; a[k:k+3]=-h
        y+=w*lfilter([1],a,ex)
    q=int(.004*SR); nail=sos(r.normal(size=q*3),'band',[1800,5000],1)*np.exp(-np.arange(q*3)/q); y[:q*3]+=.05*vel*nail[:n]
    y/=np.sqrt((y[:int(.06*SR)]**2).mean())+1e-9; cache[key]=y; return y
class Track:
    def __init__(s,total): s.b=np.zeros(total); s.on={}
    def put(s,t,y,g):
        i=int(max(0,t)*SR); m=min(len(y),len(s.b)-i)
        if m>0: s.b[i:i+m]+=g*y[:m]
class Guitar(Track):
    """Sex strängar: en ny ton på en sträng tystar den förra."""
    def __init__(s,total,bodyno,pos): super().__init__(total); s.q=[[] for _ in range(6)]; s.no=bodyno; s.pos=pos; s.k=0
    def pick(s,st,t,m,vel,mute=False,bend=None): s.q[st].append((t,m,vel,mute,bend))
    def render(s):
        for q in s.q:
            q.sort(key=lambda e:e[0])
            for i,(t,m,v,mute,bend) in enumerate(q):
                end=q[i+1][0] if i+1<len(q) else t+4; d=min(3.6,max(.05,end-t)); s.k+=1
                y=string(m,v,min(3.8,np.ceil((d+.1)*2)/2),s.k%4,s.pos,mute)
                if bend is not None:
                    tt=np.arange(len(y))/SR; sp=2**(bend(tt)/12); y=np.interp(np.cumsum(sp)-sp[0],np.arange(len(y)),y)
                e=min(len(y),int(d*SR)); y=y[:e].copy(); r=min(e,int(.012*SR)); y[-r:]*=np.linspace(1,0,r); s.put(t,y,v)
        out=fftconvolve(s.b,BODY[s.no])[:len(s.b)]; return sos(out,'high',75)
# strängarna E A D G B E, tystade = None
SH={'Am':[None,45,52,57,60,64],'G':[43,47,50,55,59,67],'F':[41,48,53,57,60,65],'E':[40,47,52,56,59,64],'E7':[40,47,52,56,62,64],'Dm':[None,45,50,57,62,65],'C':[None,48,52,55,60,64]}
HI={'Am':[None,None,57,60,64,69],'G':[None,None,55,62,67,71],'F':[None,None,57,60,65,69],'E':[None,None,56,59,64,68],'E7':[None,None,56,62,64,68],'Dm':[None,None,57,62,65,69],'C':[None,None,55,60,64,67]}
R=16
A1=[[(0,2),('E4',2),('A4',2),('B4',2),('C5',3),('B4',3),('A4',2)],[('E5',6),('C5',2),('A4',8)],[(0,2),('D5',2),('D5',2),('E5',2),('F5',3),('E5',3),('D5',2)],[('A4',6),('D5',2),('A4',8)],
    [(0,2),('B4',2),('B4',2),('C5',2),('D5',3),('C5',3),('B4',2)],[('G4',4),('C5',2),('D5',2),('E5',8)],[('F5',3),('E5',3),('D5',2),('C5',3),('B4',3),('A4',2)],[('G#4',3),('A4',3),('B4',2),('E4',8)]]
A2=A1[:5]+[[('G4',2),('C5',2),('E5',2),('D5',1),('E5',1),('G5',6),('E5',2)],[('F5',3),('E5',3),('D5',2),('C5',2),('B4',2),('G#4',2),('B4',2)],[('A4',10),('C5',1),('B4',1),('A4',1),('G#4',1),('A4',2)]]
B1=[[('A4',3),('A4',3),('C5',2),('A4',3),('C5',3),('F5',2)],[('D5',3),('D5',3),('B4',2),('G4',8)],[('G4',3),('C5',3),('E5',2),('G5',3),('F5',3),('E5',2)],[('E5',6),('D5',2),('C5',8)],
    [('D5',3),('D5',3),('E5',2),('F5',3),('E5',3),('D5',2)],[('E5',3),('D5',3),('C5',2),('B4',3),('D5',3),('B4',2)],[('C5',3),('B4',3),('C5',2),('A4',8)]]
B1e=B1+[[(0,4),('E4',1),('F4',1),('G#4',1),('A4',1),('B4',2),('C5',2),('D5',2),('E5',2)]]
B2e=B1+[[('E5',2),('C5',2),('B4',2),('G#4',2),('A4',8)]]
def run(s): return [(n,1) for n in s.split()]
SOLO=[run('A4 B4 C5 B4 C5 D5 C5 D5 E5 D5 E5 F5 E5 D5 C5 B4'),run('D5 C5 B4 C5 B4 A4 B4 A4 G4 A4 B4 C5 D5 E5 D5 B4'),run('C5 B4 A4 B4 A4 G4 A4 G4 F4 G4 A4 B4 C5 D5 E5 F5'),[('E5',4),('F5',1),('E5',1),('D5',2),('E5',8)],
      [('A5',3),('G5',3),('E5',2),('A5',3),('G5',3),('E5',2)],[('G5',3),('F5',3),('D5',2),('G5',3),('F5',3),('D5',2)],run('F5 E5 D5 C5 E5 D5 C5 B4 D5 C5 B4 A4 C5 B4 A4 G#4'),run('B4 G#4 A4 B4 C5 D5 E5 F5')+[('E5',8)]]
TREM=[('A4','C5'),('G4','D5'),('A4','C5'),('G#4','B4')]
AND=['Am','G','F','E']; AC=['Am','Am','Dm','Dm','G','C','F','E7']; AC2=['Am','Am','Dm','Dm','G','C','F','Am']; BC=['F','G','C','Am','Dm','E7','Am','Am']
FORM=[('fri',AND,None),('igang',AND,None),('A',AC,A1),('A',AC2,A2),('B',BC,B1e),('B',BC,B2e),('klapp',AND,None),('solo',AND*2,SOLO),('B',BC,B1e),('B',BC,B2e),('slut',['F','E7','Am'],None)]
total=int(SR*(sum(len(c) for _,c,_ in FORM)*BAR+3.5))
g1,g2,g3=Guitar(total,0,.17),Guitar(total,1,.13),Guitar(total,2,.21); lead,lead2=Guitar(total,2,.15),Guitar(total,1,.19)
bas,klL,klR,caj=[Track(total) for _ in range(4)]
hum=lambda s=.005: rng.normal(0,s)
# 16-delarna i en rumbatakt: n = ned, u = upp, x = slag på dämpade strängar
PAT=[(0,'n',.85),(2,'u',.38),(3,'u',.72),(4,'x',.95),(6,'u',.78),(7,'n',.35),(8,'n',.55),(10,'u',.8),(11,'u',.4),(12,'x',1.),(14,'n',.62),(15,'u',.5)]
def strum(g,t,sh,up,v,mute=False,spread=.0062,lo=0):
    st=[i for i in range(lo,6) if sh[i] is not None]; st=st[::-1] if up else st
    if up: st=st[:4]
    for j,i in enumerate(st): g.pick(i,t+j*spread*rng.uniform(.7,1.3),sh[i],max(.1,v*(1-.05*j)*rng.uniform(.88,1.08)),mute)
def golpe(tr,t,v):
    n=int(.12*SR); tt=np.arange(n)/SR; y=np.sin(2*np.pi*(105+40*np.exp(-tt/.01))*tt)*np.exp(-tt/.028)+.5*sos(rng.normal(size=n),'band',[500,2600],1)*np.exp(-tt/.012); tr.put(t,y,v)
def palma(t,v,dull=False):
    for w in range(3):    # tre som klappar, inte riktigt samtidigt
        n=int(.14*SR); tt=np.arange(n)/SR; f=(700 if dull else 1250)*rng.uniform(.85,1.2); e=np.exp(-tt/(.012 if dull else .009))+.6*np.exp(-np.maximum(0,tt-.007)/.007)*(tt>.007)
        y=sos(rng.normal(size=n),'band',[f*.75,min(9000,f*2.6)],1)*e; d=hum(.006); p=(.25,.5,.8)[w]; klL.put(t+d,y,v*(1-p)); klR.put(t+d+.0004,y,v*p)
def cajon(t,v,low):
    n=int(.3*SR); tt=np.arange(n)/SR
    y=np.sin(2*np.pi*(68*tt+1.1*(1-np.exp(-tt/.012))))*np.exp(-tt/.075)*1.3+.12*sos(rng.normal(size=n),'low',900,1)*np.exp(-tt/.01) if low else sos(rng.normal(size=n),'band',[320,5200],1)*(np.exp(-tt/.022)+.25*np.exp(-tt/.07))*.8+.35*np.sin(2*np.pi*190*tt)*np.exp(-tt/.02)
    caj.put(t,y,v)
def bass(t,m,d,v): 
    y=string(m,.35,2,0,.3)[:int(d*SR)].copy(); r=int(.03*SR); y[-r:]*=np.linspace(1,0,r); bas.put(t,sos(y,'low',420,1),v)
def comp(t,c,lvl=1,nxt=None,alone=False):
    for k,(st,kind,v) in enumerate(PAT):
        for g,sh,amt,lay in ((g1,SH,1,0),(g2,HI,.85,.004)):
            if g is g2 and (alone or st in (2,11)): continue
            tt=t+st*S+(0.012 if st%2 else 0)+hum(.0035)+lay; vv=v*lvl*amt*rng.uniform(.9,1.08); ch=nxt if nxt and st>=14 else c   # sista anslagen föregriper nästa ackord
            if kind=='x': strum(g,tt,sh[ch],False,vv*.5,True,.004); golpe(g,tt+.003,.9*vv)
            else: strum(g,tt,sh[ch],kind=='u',vv)
    if alone: return
    root=min(x for x in SH[c] if x is not None); root=root-12 if root>=45 else root
    for st,m,d,v in ((0,root,5*S,1),(6,root+7 if root<38 else root,5*S,.75),(12,root+(12 if root<31 else 7 if root<34 else 0),3.6*S,.85)): bass(t+st*S+hum(.003),m,d,v*lvl)
def rhythm(t,full,lvl=1):
    for st,v in ((0,.9),(6,.55),(10,.8)): cajon(t+st*S+hum(.003),v*lvl,True)
    for st,v in ((4,.7),(12,.8),(7,.18),(15,.25),(3,.15)): cajon(t+st*S+hum(.004),v*lvl,False)
    if full:
        for st,v in ((2,.55),(4,.95),(6,.6),(10,.6),(12,1.),(14,.55)): palma(t+st*S+hum(.004),v*lvl*.5,st%4!=0)
        for st in (3,7,11,15): palma(t+st*S+hum(.004),.13*lvl)
def st_of(m,prev=[0]): return 5 if m>=69 else 4 if m>=64 else 3
def phrase(g,t,bars,v=1,third=False):
    MIN=[0,2,3,5,7,8,10]
    for b,bar in enumerate(bars or []):
        u=0
        for j,(n,d) in enumerate(bar):
            if n:
                m=midi(n)
                if third:      # en ters under, i molltonarten (giss mot E)
                    pc=(m-69)%12; base=m-pc
                    if pc in MIN: i=MIN.index(pc)-2; m=base+MIN[i%7]+12*(i//7)
                    else: m-=3
                    if third=='E' and m%12==7: m+=1
                tt=t+b*BAR+u*S+hum(.004)+(.01 if u%2 else 0); acc=v*(1.0 if u%4==0 or d>=3 else .82)*rng.uniform(.9,1.06); bend=None
                if d>=6: bend=(lambda x,ph=rng.uniform(0,.5),dp=rng.uniform(.14,.2): dp*np.clip((x-.18)/.25,0,1)*np.sin(2*np.pi*5.3*x+ph)-np.where(x<.05,.9*(1-x/.05),0)*.9)   # glider in, vibrato
                elif d==3 and rng.random()<.45: bend=lambda x: np.where(x<.045,-2.,0.)     # hammare
                if d>=8 and not third: 
                    g.pick(st_of(m),tt,m,acc,False,bend)
                else: g.pick(st_of(m),tt,m,acc,False,bend)
            u+=d
def song():
    t=0; seq=[c for _,ch,_ in FORM for c in ch]; no=0
    for name,ch,mel in FORM:
        for b,c in enumerate(ch):
            nxt=seq[no+1] if no+1<len(seq) else None; no+=1
            if name=='fri':       # bara komp: en gitarr, sedan den andra med bas och trumma
                comp(t,c,1.05 if b<2 else .9,nxt,b<2)
                if b>=2: rhythm(t,False,.75)
            elif name=='slut':
                if b<2: comp(t,c,1,nxt); rhythm(t,True)
                else:
                    for j in range(7): strum(g1,t+j*.05,SH[c],j%2==1,.45+.08*j,spread=.004); strum(g2,t+j*.05+.006,HI[c],j%2==1,.4+.07*j,spread=.004)
                    for g,sh in ((g1,SH),(g2,HI)): strum(g,t+.38,sh[c],False,1.15,spread=.016)
                    golpe(g1,t+.385,1.); cajon(t+.38,1,True); palma(t+.38,.6); bass(t+.38,33,2.6,1)
            elif name=='klapp':
                rhythm(t,True,1.05); golpe(g1,t,.9); strum(g1,t,SH[c],False,.8); strum(g1,t+6*S,SH[c],True,.6); strum(g1,t+10*S,SH[c],False,.7,True); strum(g2,t+.005,HI[c],False,.6); bass(t,min(x for x in SH[c] if x)-12 if c!='E' else 40,6*S,.9)
            else:
                comp(t,c,{'igang':.95,'A':.82,'B':1.,'solo':.85}[name],nxt); rhythm(t,name in('B','solo') or (name=='igang' and b>=2),{'A':.8}.get(name,1))
                if name=='B' and b%2==1:    # tredje gitarren svarar högt upp
                    for st in (8,9,10,12,14): strum(g3,t+st*S+hum(.003),[x and x+12 for x in HI[c]],st%2==1,.4,spread=.004,lo=3)
            if name=='slut' and b==0: phrase(lead,t,[[('A5',3),('G5',3),('F5',2),('E5',3),('D5',3),('C5',2)],[('B4',2),('C5',2),('D5',2),('B4',2),('G#4',2),('B4',2),('E5',4)]],1.05)
            if b==0 and mel:
                phrase(lead,t,mel,1.05 if name!='A' else .95)
                if name=='B':
                    for i,bar in enumerate(mel): phrase(lead2,t+i*BAR,[bar],.7,'E' if ch[i] in('E','E7') else True)
            t+=BAR
def room(x,seed,sec=1.3):
    r=np.random.default_rng(seed); n=int(sec*SR); tt=np.arange(n)/SR; ir=r.normal(size=n)*np.exp(-tt*5.4)*np.clip(tt/.012,0,1); ir=sos(ir,'band',[220,4800],1); return fftconvolve(x,ir/np.sqrt((ir**2).sum()))[:len(x)]
def norm(x,db): return x*10**(db/20)/(np.sqrt((x[np.abs(x)>1e-4]**2).mean())+1e-9)
if __name__=='__main__':
    for name,ch,mel in FORM:
        if mel: assert len(mel)==len(ch) and all(sum(d for _,d in b)==16 for b in mel),(name,[sum(d for _,d in b) for b in mel])
    song(); G=[g.render() for g in (g1,g2,g3,lead,lead2)]
    a,b,c,l,l2=[norm(x,d) for x,d in zip(G,(-21,-23,-29,-18,-22.5))]; ba=norm(bas.b,-22); k=10**(-23/20)/np.sqrt((klL.b[np.abs(klL.b)>1e-3]**2).mean()); cj=norm(caj.b,-24)
    pan=lambda x,p:(x*np.cos((p+1)*np.pi/4)*1.2,x*np.sin((p+1)*np.pi/4)*1.2)
    L=np.zeros(total); Rr=np.zeros(total); sl=np.zeros(total); sr=np.zeros(total)
    for x,p,w in ((a,-.62,.13),(b,.62,.15),(c,.25,.25),(l,.06,.2),(l2,-.22,.2),(ba,0,0),(cj,.05,.1)):
        q=pan(x,p); L+=q[0]; Rr+=q[1]; sl+=w*q[0]; sr+=w*q[1]
    L+=klL.b*k; Rr+=klR.b*k; sl+=.35*klL.b*k; sr+=.35*klR.b*k
    o=np.stack([L+room(sl+.3*sr,1),Rr+room(sr+.3*sl,2)])
    o=sos(o,'high',45); o=o+SHELF*sos(o,'high',1900,1); env=np.sqrt(sosfilt(butter(1,6,fs=SR,output='sos'),(o**2).mean(0)).clip(1e-9)); th=np.quantile(env,.6); o*=np.where(env>th,(th/env)**.35,1)
    o=np.tanh(o/np.quantile(np.abs(o),.9992)*1.05)*.85; f=int(2*SR); o[:,-f:]*=np.linspace(1,0,f)**1.4
    with wave.open('rumba.wav','wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((o.T*32767).astype('<i2').tobytes())
    print('sek',round(total/SR,1),'strängar',len(cache))
    X=np.abs(np.fft.rfft(o.mean(0)))**2; fr=np.fft.rfftfreq(total,1/SR); tot=X.sum()
    print({f'{p}-{q}':round(10*np.log10(X[(fr>=p)&(fr<q)].sum()/tot),1) for p,q in ((40,120),(120,300),(300,800),(800,2000),(2000,5000),(5000,12000))})
    t=0
    for name,ch,_ in FORM: i=int(t*SR); e=i+int(len(ch)*BAR*SR); print(name,round(20*np.log10(np.sqrt((o[:,i:e]**2).mean())),1),end=' | '); t+=len(ch)*BAR
    print(); print('solo mot komp i A (dB)',round(20*np.log10(np.std(l)/np.std(a+b)),1),'topp',np.abs(o).max().round(3),'nan',np.isnan(o).any())
    for m in (40,52,64,69,76): y=string(m,.8,2,0,.15); Y=np.abs(np.fft.rfft(y*np.hanning(len(y)),2**20)); f0=np.fft.rfftfreq(2**20,1/SR); w=(f0>hz(m)*.95)&(f0<hz(m)*1.05); print(m,round(1200*np.log2(f0[w][Y[w].argmax()]/hz(m)),1),end=' c; ')
