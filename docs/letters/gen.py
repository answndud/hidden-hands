HEAD='''<!doctype html><meta charset=utf-8><style>*{box-sizing:border-box;margin:0}body{width:1440px;height:900px;overflow:hidden;background:#fff;color:#14161c;font-family:Pretendard,"Apple SD Gothic Neo",sans-serif;position:relative;word-break:keep-all}svg{position:absolute;inset:0}
.t{position:absolute;white-space:nowrap}.corner{position:absolute;right:0;bottom:0;width:70px;height:70px;background:linear-gradient(135deg,#dfe3ec 0 49.5%,#15110d 50%)}</style>'''
B='#1f5eff';K='#14161c'
def page(name,body): open(name+'.html','w').write(HEAD+body)
def txt(x,y,s,size=17,w=500,c=K,extra=''): return f'<div class=t style="left:{x}px;top:{y}px;font-size:{size}px;font-weight:{w};color:{c};line-height:1.5;{extra}">{s}</div>'
corner='<div class=corner></div>'
def btn(x,y,w,h,r=0): # 눌리는 파란 획: 두께가 있는 유일한 것
    return f'<rect x={x} y={y+12} width={w} height={h} fill="#0d2f96" rx={r} /><rect x={x} y={y} width={w} height={h} fill="{B}" rx={r} />'
def top(c=K): return txt(40,26,'오전 9:00',17,600,c)+txt(168,26,'근무 인원 0명',17,600,c)+txt(1362,26,'채용',17,600,c)
R=lambda x,y,w,h,c=K:f'<rect x={x} y={y} width={w} height={h} fill="{c}"/>'
# ---- 글자가 기계 1: 무인
t=124
s='<svg viewBox="0 0 1440 900">'
s+=f'<rect x={102} y={92+t/2} width={516} height={430-t} fill="none" stroke="{K}" stroke-width={t} />'
s+=R(298,700,t,152)+btn(40,572,640,t)
s+=f'<ellipse cx=950 cy=300 rx={210-t/2} ry={208-t/2} fill="none" stroke="{K}" stroke-width={t} />'
s+=R(1276,92,t,480)+R(770,612,t,240)+R(770,852-t,630,t)+'</svg>'
page('g1',s+top()+txt(178,268,'아무도<br>없습니다.',40,700,K,'line-height:1.25;letter-spacing:-.03em')+txt(72,606,'지금 시작하기',36,700,'#fff')+txt(930,616,'주문도, 재고도, 정산도 저절로 됩니다.<br>무인은 사람의 손이 닿지 않는 가게입니다.',19)+corner)
# ---- 글자가 기계 5: 끔
s='<svg viewBox="0 0 1440 900">'
def g(x,w,y,h): return R(x,y,w,t)+R(x+w-t,y,t,h)
s+=g(300,390,92,330)+g(750,390,92,330)
s+=btn(180,470,1080,t)
s+=f'<rect x={300+t/2} y={652+t*.4} width={840-t} height={200-t*.8} fill="none" stroke="{K}" stroke-width={t*.8} />'+'</svg>'
page('g5',s+top().replace('오전 9:00','오후 9:40')+txt(212,504,'끄기',36,700,'#fff')+txt(56,640,'끄셔도<br>됩니다.',40,700,K,'line-height:1.25;letter-spacing:-.03em')+txt(1172,640,'꺼도 달라질 것은 없습니다.<br>어차피 아무도<br>없으니까요.',19)+corner)
# ---- 자판기
def can(x,y,label,kind,p):
    w,h=108,168; o=f'<g transform="translate({x} {y})">'
    fill,ink={'b':(B,'#fff'),'w':('#fff',B),'k':(K,'#fff')}[kind]
    o+=f'<path d="M10 14 L20 2 H88 L98 14 V{h-12} L88 {h} H20 L10 {h-12} Z" fill="{fill}" stroke="{K}" stroke-width=3 stroke-linejoin=round />'
    o+=f'<path d="M10 14 H98 M10 {h-12} H98" stroke="{ink if kind!="w" else K}" stroke-width=3 />'
    o+={0:f'<circle cx=54 cy=122 r=20 fill="{ink}"/>',1:''.join(f'<rect x=22 y={100+i*14} width=64 height=6 fill="{ink}"/>' for i in range(4)),2:f'<path d="M20 142 L54 98 L88 142Z" fill="{ink}"/>',3:f'<path d="M22 102h30v20h-30zM56 122h30v20h-30z" fill="{ink}"/>'}[p]
    o+=f'<text x=54 y=66 text-anchor=middle font-size=30 font-weight=800 fill="{ink}">{label}</text></g>'
    return o
s='<svg viewBox="0 0 1440 900" font-family="Pretendard,Apple SD Gothic Neo,sans-serif"><rect width=1440 height=900 fill="#fff"/>'
s+=f'<rect x=40 y=84 width=980 height=560 fill="#e9eef9" stroke="{K}" stroke-width=4 rx=14 />'
row1=[('주문','b',0),('재고','w',1),('정산','k',3),('응대','w',2),('청소','b',1),('배송','w',0)]
row2=[('기억','w',3),('사과','k',0),('새벽','b',2),None,('주말','w',1),('명절','k',2)]
for j,row in enumerate((row1,row2)):
    y=118+j*266
    s+=f'<rect x=42 y={y+170} width=976 height=10 fill="{K}"/>'
    for i,c in enumerate(row):
        x=74+i*156
        if c: s+=can(x,y,*c)
        else: s+=f'<path d="M{x+10} {y+14} L{x+20} {y+2} H{x+88} L{x+98} {y+14} V{y+156} L{x+88} {y+168} H{x+20} L{x+10} {y+156} Z" fill="none" stroke="{K}" stroke-width=3 stroke-dasharray="7 7"/><text x={x+54} y={y+92} text-anchor=middle font-size=30 font-weight=800 fill="{K}">사람</text>'
        s+=f'<rect x={x} y={y+192} width=108 height=34 rx=17 fill="{K if not c else "#fff"}" stroke="{K}" stroke-width=3 /><text x={x+54} y={y+216} text-anchor=middle font-size=18 font-weight=700 fill="{"#fff" if not c else K}">{"품절" if not c else "0원"}</text>'
# 오른쪽: 이름, 동전, 표시창
s+=f'<text x=1060 y=196 font-size=150 font-weight=900 letter-spacing=-6 fill="{K}">무인</text>'
s+=f'<rect x=1068 y=440 width=332 height=84 rx=10 fill="{K}"/><text x=1092 y=494 font-size=32 font-weight=700 fill="#fff">근무 인원</text><text x=1376 y=494 text-anchor=end font-size=32 font-weight=700 fill="#fff">0명</text>'
s+=btn(1068,560,332,84,14)+'<text x=1234 y=614 text-anchor=middle font-size=30 font-weight=700 fill="#fff">지금 시작하기</text>'
s+=f'<rect x=40 y=690 width=980 height=170 rx=14 fill="{K}"/><path d="M64 690H996V772H64Z" fill="#2a2e39"/><text x=530 y=742 text-anchor=middle font-size=26 font-weight=700 fill="#fff">꺼내는 곳</text></svg>'
page('v1',s+txt(40,28,'오전 9:00',17,600)+txt(1362,28,'채용',17,600)+txt(1068,232,'아무도 없습니다.',34,800,K,'letter-spacing:-.03em')+txt(1068,296,'주문도, 재고도, 정산도 저절로 됩니다.<br>무인은 사람의 손이 닿지 않는<br>가게입니다.',19)+txt(1068,700,'안에 사람이 없으니<br>두드리지 마세요.',24,700)+corner)
