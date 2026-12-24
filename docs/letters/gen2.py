exec(open('gen.py').read())
F='font-family="Pretendard,Apple SD Gothic Neo,sans-serif" font-weight=900'
H='line-height:1.25;letter-spacing:-.03em'
# 5 끔 고쳐 그리기
t=112
s='<svg viewBox="0 0 1440 900">'
def g(x,w,y,h): return R(x,y,w,t)+R(x+w-t,y,t,h)
s+=g(300,390,84,300)+g(750,390,84,300)+btn(180,420,1080,t)
s+=f'<rect x={300+t/2} y={576+t/2} width={840-t} height={284-t} fill="none" stroke="{K}" stroke-width={t} /></svg>'
page('g5',s+top().replace('오전 9:00','오후 9:40')+txt(212,448,'끄기',36,700,'#fff')+txt(436,690,'끄셔도 됩니다.',38,700,K,'letter-spacing:-.03em')+txt(1172,580,'꺼도 달라질 것은<br>없습니다. 어차피<br>아무도 없으니까요.',19)+corner)
# 2 운영: 숫자와 막대
s=f'<svg viewBox="0 0 1440 900" {F}>'
for i,d in enumerate('1204'):
    x=40+i*232
    s+=R(x,84,216,440)+f'<text x={x+108} y=432 text-anchor=middle font-size=360 fill="#fff">{d}</text>'+f'<rect x={x} y=302 width=216 height=4 fill="#fff"/>'
hs=[150,215,120,250,300,350]
for i,h in enumerate(hs): s+=R(40+i*132,860-h*.8,116,h*.8)
s+=btn(40+6*132,600,116,248)
s+=btn(1000,84,400,440)+'</svg>'
days=''.join(txt(40+i*132+14,822,d,20,700,'#fff') for i,d in enumerate('월화수목금토'))+txt(40+6*132+14,812,'오늘',20,700,'#fff')
page('g2',s+top().replace('9:00','11:30')+days+txt(1032,112,'주문 넣기',52,800,'#fff','letter-spacing:-.03em')+txt(1000,580,'가게가 스스로<br>움직입니다.',40,700,K,H)+txt(1000,700,'주문이 들어오면 알아서 받고, 세고,<br>그립니다. 손댈 일이 없습니다.',19)+txt(1000,790,'사람이 처리한 주문 0건',19,700)+corner)
# 3 써 보기: ㅡ와 ㅇ은 손잡이, ㅁ은 확인란
s=f'<svg viewBox="0 0 1440 900" {F}>'
for i,c in enumerate('사람 살려'):
    x=40+i*275
    s+=f'<rect x={x} y=84 width=260 height=300 fill="{K if c!=" " else "#e9ecf3"}"/>'
    s+=f'<text x={x+130} y=318 text-anchor=middle font-size=236 fill="#fff">{c}</text>'
s+=R(40,560,860,112)+f'<rect x=40 y=560 width=560 height=112 fill="{B}"/>'
s+=f'<circle cx=620 cy=630 r=132 fill="#0d2f96"/><circle cx=620 cy=616 r=132 fill="{B}"/><circle cx=620 cy=616 r=52 fill="#fff"/>'
s+=f'<rect x=1036 y=476 width=308 height=280 fill="none" stroke="{K}" stroke-width=112 /></svg>'
page('g3',s+top().replace('오전 9:00','오후 2:30')+txt(72,594,'자동화 수준 70%',30,700,'#fff')+txt(1104,592,'저는 로봇이<br>아닙니다',28,700,K,'line-height:1.3')+txt(40,752,'직접 써 보세요.',40,700,K,H)+txt(360,752,'적고, 밀고, 누르면 됩니다.<br>나머지는 기계가 합니다.',19)+corner)
# 4 요금: 필요한 사람 0명
t=124
s=f'<svg viewBox="0 0 1440 900" {F}>'
s+=f'<rect x={40+t/2} y={84+t/2} width={420-t} height={620-t} rx=148 fill="none" stroke="{K}" stroke-width={t} />'
s+=btn(500,84,190,298)+btn(500,406,190,298)+'<path d="M548 233H642M595 186V280M548 555H642" stroke="#fff" stroke-width=22 />'
for i,(n,p,m) in enumerate((('개인','0원','페이지 1개'),('팀','19,000원','페이지 무제한'),('기업','49,000원','전용 서버'))):
    y=84+i*212
    s+=R(740,y,660,196)+f'<text x=772 y={y+58} font-size=30 font-weight=700 fill="#fff">{n}</text><text x=1368 y={y+56} text-anchor=end font-size=20 font-weight=500 fill="#fff">{m}</text><text x=1372 y={y+166} text-anchor=end font-size=104 letter-spacing=-4 fill="#fff">{p}</text>'
s+='</svg>'
page('g4',s+top().replace('오전 9:00','오후 6:40')+txt(182,356,'필요한<br>사람 0명',34,700,K,'line-height:1.3')+txt(40,756,'요금은 단순합니다.',40,700,K,H)+txt(400,752,'사람을 쓰지 않으니<br>사람값도 받지 않습니다.',19)+f'<div class=t style="left:740px;top:756px;width:480px;height:64px;background:#e9ecf3"></div><div class=t style="left:740px;top:756px;width:200px;height:64px;background:{B}"></div>'+txt(808,774,'월간',20,700,'#fff')+txt(1010,774,'연간 20% 할인',20,700)+corner)
# 휴대폰
t=72
s=f'<svg viewBox="0 0 390 844" width=390 height=844 {F}><rect width=390 height=844 fill="#fff"/>'
s+=f'<rect x={40+t/2} y={64+t/2} width={310-t} height={226-t} fill="none" stroke="{K}" stroke-width={t} />'+btn(20,312,350,t)+R(159,384,t,60)
s+=f'<circle cx=122 cy=562 r=66 fill="none" stroke="{K}" stroke-width={t*.9} />'+R(300,460,70,226)+R(60,680,70,130)+R(60,740,310,70)+'</svg>'
page('gm',s+txt(20,18,'오전 9:00',14,600)+txt(100,18,'근무 인원 0명',14,600)+txt(342,18,'채용',14,600)+txt(126,150,'아무도 없습니다.',19,700)+txt(38,330,'지금 시작하기',24,700,'#fff')+txt(146,692,'주문도, 재고도, 정산도<br>저절로 됩니다.',14)+'<div class=corner style="right:auto;left:334px;bottom:56px;width:56px;height:56px"></div>')
