"""Build the original offline PCM sample bank with NumPy. No downloads."""
from pathlib import Path
import numpy as np, wave
rng=np.random.default_rng(701)
F=32000
path=Path('assets/sound')
path.mkdir(exist_ok=True)
bank={}
def init(d):
 global t,m
 t=np.arange(int(F*d))/F
 m=np.zeros_like(t)
def amp(start,decay,attack):
 d=np.maximum(0,t-start)
 return (1-np.exp(-d/attack))*np.exp(-d/decay)
def noise(low,high):
 x=np.fft.rfft(rng.normal(size=t.size))
 f=np.fft.rfftfreq(t.size,1/F)
 x*=np.minimum(1,f/low)**2*np.minimum(1,high/(f+.01))**3
 x=np.fft.irfft(x,n=t.size)
 return x/np.std(x)
def burst(lo,hi,v,d,at=0,a=.0005):
 m[:]+=noise(lo,hi)*amp(at,d,a)*v
def body(f,bend,v,d,at=0,a=.001,fall=.024,rough=0):
 dt=np.maximum(0,t-at)
 phase=np.cumsum(f+bend*np.exp(-dt/fall)+rough*noise(20,100))/F
 m[:]+=v*np.sin(phase*2*np.pi)*amp(at,d,a)
def metal(f,at,v,d=.075):
 for ratio in (1,1.56,2.09,3.73,5.19):
  body(f*ratio,21,v/ratio,d/ratio**.65,at,.0004,.009,2)
def snap(at,v):
 burst(1960,7300,.55*v,.012,at)
 burst(410,2050,.6*v,.022,at+.004)
 metal(912,at,.38*v,.05)
def debris(n,v,span):
 for _ in range(n):
  at=rng.uniform(.014,span);f=rng.uniform(360,2300)
  burst(f,f*2.6,v*rng.uniform(.2,1),rng.uniform(.004,.017),at)
  body(f,-f*.48,v*.6,.011,at,.0007,.008)
def write(name,x):
 with wave.open(str(name),'wb') as w:
  w.setparams((1,2,F,0,'NONE',''))
  w.writeframes((np.clip(x,-1,1)*32767).astype('<i2').tobytes())
def save(name,room=.14):
 x=np.tanh(m*1.15)
 for d,g in [(.047,.6),(.077,.49),(.113,.42),(.154,.33),(.237,.22),(.319,.2)]:
  n=int(d*F)
  if n<len(m):x[n:]+=room*g*x[:-n].copy()
 x-=np.mean(x);x*=np.minimum(1,(t[-1]-t)/.027)
 x*=.91/np.max(abs(x))
 bank[name]=x;write(path/(name+'.wav'),x)
for i in range(4):
 init(.235)
 # Clean ion chirp with a sliding high partial and a soft air release.
 body(285+9*i,1790+i*55,.63,.044,fall=.033,rough=2)
 body(501,3015+i*45,.116,.028,.002,.001,.029,4)
 body(155,703,.24,.049,fall=.021)
 burst(1680,4220,.061,.024)
 save('pulse'+str(i),.068)
init(.6)
body(73,235,.95,.112,fall=.019,rough=8)
burst(256,1585,.51,.038);burst(93,615,.41,.11)
metal(349,.014,.24,.067);snap(.092,.34)
save('launch')
init(1.58)
burst(72,632,.83,.124);body(47,182,1.06,.246,fall=.022,rough=7)
burst(380,6300,.48,.039);burst(40,154,.61,.39,.038,.016)
burst(180,890,.47,.21,.065,.014);body(78,111,.399,.16,.069,.008,.09,19)
debris(28,.21,.49);snap(.4,.45);snap(.486,.32)
save('blast',.37)
init(.89)
# A single resonant pressure sweep with decaying echoes.
for i in range(7):
 at=i*.053;v=.74**(i*.66)
 body(89,239,.54*v,.072,at,.006,.051,2)
 body(172,450,.29*v,.059,at,.009,.044,6)
 burst(145,870,.128*v,.032,at,.007)
body(53,81,.48,.197,fall=.054)
save('phase',.28)
init(.32);metal(1715,0,.52,.068);burst(2420,6640,.17,.027)
body(477,1853,.38,.033,fall=.009,rough=8);save('needle')
init(.27);metal(1054,.003,.22,.042);burst(744,4700,.44,.014)
body(277,303,.48,.022,rough=8);save('tick')
init(.74)
for at in (0,.083):
 burst(650,4260,.39,.078,at,.034);burst(240,1750,.33,.087,at,.041)
 body(347,943,.21,.086,at,.038,.068,133)
metal(2150,.104,.18,.107);debris(18,.27,.34);save('slash')
init(.87);burst(121,729,.41,.129);burst(859,3620,.22,.137,.013)
for _ in range(31):
 body(rng.uniform(335,1655),-261,.18,.028,rng.uniform(.013,.451),.002,.019,71)
save('splat')
for i in range(3):
 init(.295)
 burst(617,4100,.59,.022);burst(244,1101,.56,.035,.011)
 body(105+i*10,219,.63,.039,rough=14);debris(9,.51,.076)
 save('crack'+str(i))
init(.58);snap(0,.75);metal(769,0,.65,.127);metal(1864,.004,.47,.078);burst(134,513,.31,.098)
save('guard')
init(.79);snap(0,1);burst(240,3300,.51,.073);body(91,355,.77,.104,rough=7)
debris(31,.58,.35);metal(483,.015,.43,.15);save('shatter')
for i in range(3):
 init(.91)
 burst(173,790,.55,.093);burst(924,4360,.47,.047,.018)
 body(58+i*6,191,.78,.11,.006,.0006,.027,9)
 for ratio in (1,1.05,1.96,3.27):
  body((184+i*32)*ratio,575*ratio,.16,.088,.025,.005,.063,88)
 debris(21,.32,.224);metal(1347,.054,.108,.12);save('burst'+str(i))
init(.47);snap(0,.54);snap(.068,.81);burst(733,1604,.35,.051,.02)
body(730,-562,.23,.061,.019,.012,.097,7);metal(680,.076,.22,.048);# Advance the seeded noise generator as in the previous bank.
init(1.29);burst(53,245,.66,.312);snap(0,.75);body(48,133,.71,.225,rough=8);metal(132,.01,.34,.342);save('damage')
init(.72)
for i in range(10):
 body(337,563,.31,.079,rng.uniform(0,.136),.008,.054,96)
burst(535,3546,.33,.102,.02);save('spit')
init(1.9)
for r in (1,1.016,2.09,3.19,4.45,6.4):
 body(67*r,121*r,.45/r**.7,.48,.027,.076,.46,8*r)
burst(63,482,.34,.55,.02,.049);burst(965,2471,.13,.28,.13,.08);save('roar',.46)
init(.57);metal(973,0,.33,.137);metal(1460,.041,.156,.12);burst(1207,3521,.17,.03);save('confirm')
init(4)
burst(49,176,.32,6,0,.31);burst(744,1991,.058,4,.1,.45)
body(55,1,.17,8,0,.5,.75,.53);body(83,-1,.143,8,0,.6,.71,.7)
m*=.63+.21*np.cos(t*6)+.13*np.cos(t*9);m*=np.minimum(1,(4-t)/.56)
save('air',0)
# Spin release, a short metallic clack, and a second, softer latch.
init(.62)
burst(1250,6400,.29,.048,0,.008)
snap(.009,.57);snap(.079,.36)
metal(1787,.013,.35,.084);metal(2247,.073,.23,.12)
body(384,670,.16,.053,.04,.004,.054,18)
save('eject',.16)
# Short overlapping mechanical noises. The simulation triggers the three
# stages independently to keep the lock transient on the seating frame.
init(.257)
snap(0,.66);metal(515,.008,.37,.058)
body(86,132,.49,.041,rough=13)
burst(475,2390,.23,.088,.016,.021)
burst(151,530,.46,.106,.01,.02)
body(668,-510,.145,.115,.019,.024,.08,21)
body(189,235,.24,.086,.021,.012,.073,8)
for j in range(7): snap(.04+.013*j+.0008*j*j,.102)
save('retract',.055)
init(.248)
body(156,415,.265,.13,.002,.014,.088,9)
body(266,638,.155,.117,.01,.022,.08,23)
burst(217,782,.31,.145,.002,.02)
burst(1100,3710,.154,.072,.016,.031)
for j in range(8): snap(.022+j*.022,.083+.011*j)
burst(125,470,.51,.034,.174,.012)
save('extend',.06)
init(.292)
snap(0,.89);metal(713,.003,.31,.063)
burst(225,1193,.43,.04)
body(67,163,.92,.066,.001,.0009,.012,8)
snap(.034,.61);metal(352,.037,.42,.089)
burst(845,3530,.22,.021,.035)
save('select',.19)
print(len(bank),'samples',round(sum(map(len,bank.values()))/F,2),'seconds')
