"""88星座の星・線・絵・名前を作る。使い方: python3 tools/data.py <素材フォルダ>
素材: Stellarium の skycultures/modern/index.json と illustrations、po/stellarium-skycultures/*.po、
      d3-celestial の stars.6.json / stars.8.json / starnames.json（入手先は docs/素材と出典.md）"""
import json,math,re,sys,datetime
from opencc import OpenCC  # pip install opencc-python-reimplemented（星の名前を繁体字にする時だけ使う）
S2T=OpenCC('s2twp').convert
from PIL import Image
import art3
S=sys.argv[1].rstrip('/')+'/'
MAXS=11
LANG=dict(ja='ja',en='en',es='es',**{'pt-BR':'pt_BR','zh-Hans':'zh_CN'},fr='fr',de='de',ko='ko',ru='ru',it='it',**{'zh-Hant':'zh_TW'},id='id',tr='tr',vi='vi',th='th')
sky=json.load(open(S+'index.json'));names=json.load(open(S+'starnames.json'))
stars={f['id']:f for f in json.load(open(S+'stars.8.json'))['features']}
stars.update({f['id']:f for f in json.load(open(S+'stars.6.json'))['features']})
# 見慣れた形になるよう、線を手で選んだもの
HAND={
'uma':[(67301,65378),(65378,62956),(62956,59774),(59774,58001),(58001,53910),(53910,54061),(54061,59774),(54061,46733),(46733,41704),(41704,48319),(48319,53910),(58001,50372)],
'vir':[(57380,60129),(60129,61941),(61941,63090),(63090,63608),(61941,65474),(63090,66249),(66249,65474),(66249,68520)],
'leo':[(57632,54879),(54879,49669),(49669,49583),(49583,50583),(50583,54872),(54872,57632),(54872,54879),(50583,50335),(50335,48455),(48455,47908)],
'cyg':[(102098,100453),(100453,98110),(98110,95947),(100453,97165),(97165,95853),(95853,94779),(100453,102488),(102488,104732)],
'sco':[(78820,78401),(78401,78265),(78401,80763),(80763,81266),(81266,82396),(82396,82671),(82671,84143),(84143,86228),(86228,87073),(87073,85927)],
'and':[(677,3092),(3092,5447),(5447,9640),(5447,4436),(4436,3881)],
'peg':[(677,1067),(1067,113963),(113963,113881),(113881,677),(113963,112029),(112029,109427),(109427,107315),(113881,112158)],
'tau':[(26451,21421),(25428,20889),(21421,20205),(20889,20205),(20205,18724),(20889,17702)],
'gem':[(36850,34693),(34693,32246),(32246,30343),(30343,29655),(37826,36962),(36962,35550),(35550,34088),(34088,31681),(36962,34693)],
'ori':[(26207,27989),(26207,25336),(27989,26727),(25336,25930),(26727,26311),(26311,25930),(26727,27366),(25930,24436),(27366,24436)],
'lep':[(25985,24305),(24305,24845),(24305,24327),(24305,23685),(23685,25606),(25606,25985),(25985,27288),(27288,28103),(25606,27072),(27072,27654),(27654,25985)],
}
co=lambda h:[math.radians(v) for v in stars[h]['geometry']['coordinates']]
mag=lambda h:float(stars[h]['properties']['mag'])
def gn(ra,de,r0,d0):
    c=math.sin(d0)*math.sin(de)+math.cos(d0)*math.cos(de)*math.cos(ra-r0);c=max(c,.12)
    return -math.cos(de)*math.sin(ra-r0)/c,(math.cos(d0)*math.sin(de)-math.sin(d0)*math.cos(de)*math.cos(ra-r0))/c
def solve3(A,b):
    m=[r[:]+[v] for r,v in zip(A,b)]
    for i in range(3):
        p=max(range(i,3),key=lambda k:abs(m[k][i]));m[i],m[p]=m[p],m[i]
        for k in range(3):
            if k!=i:
                f=m[k][i]/m[i][i];m[k]=[x-f*y for x,y in zip(m[k],m[i])]
    return [m[i][3]/m[i][i] for i in range(3)]
def simplify(E,P):
    """星が多い星座は、形があまり変わらない暗い星から省く"""
    E={frozenset(e) for e in E if len(set(e))==2}
    while True:
        N={h for e in E for h in e}
        if len(N)<=MAXS:return [tuple(e) for e in E]
        best=None
        for h in N:
            nb=[next(iter(e-{h})) for e in E if h in e]
            if len(nb)==1:geo=math.dist(P[h],P[nb[0]])*1.3
            elif len(nb)==2:
                a,b=P[nb[0]],P[nb[1]];L=math.dist(a,b) or 1e-6
                geo=abs((b[0]-a[0])*(a[1]-P[h][1])-(a[0]-P[h][0])*(b[1]-a[1]))/L+.15*min(math.dist(P[h],a),math.dist(P[h],b))
            else:continue
            cost=geo*(1+max(0,4.5-mag(h))*.7)
            if best is None or cost<best[0]:best=(cost,h,nb)
        _,h,nb=best;E={e for e in E if h not in e}
        if len(nb)==2:E.add(frozenset(nb))
def po(l):
    o={}
    for b in open(S+f'po_{l}.po',encoding='utf8').read().split('\n\n'):
        if '#, fuzzy' in b:continue
        g=lambda k:''.join(re.findall(r'"(.*)"',m.group(1))) if(m:=re.search(rf'^{k} ((?:".*"\n?)+)',b,re.M)) else ''
        if g('msgstr'):o.setdefault(g('msgid'),{})[g('msgctxt')]=g('msgstr')
    return o
IMG={c['id'].split()[-1].lower():c['image'] for c in sky['constellations'] if 'image' in c}
out={};cname={l:{} for l in LANG};sname={l:{} for l in LANG};PO={l:po(f) for l,f in LANG.items()};count=[]
for c in sky['constellations']:
    k=c['id'].split()[-1].lower();E=HAND.get(k) or [(a,b) for L in c['lines'] for a,b in zip(L,L[1:]) if isinstance(a,int) and isinstance(b,int)]
    ids=sorted({h for e in E for h in e})
    v=[sum(math.cos(co(h)[1])*math.cos(co(h)[0]) for h in ids),sum(math.cos(co(h)[1])*math.sin(co(h)[0]) for h in ids),sum(math.sin(co(h)[1]) for h in ids)]
    r0=math.atan2(v[1],v[0]);d0=math.atan2(v[2],math.hypot(v[0],v[1]))
    P={h:gn(*co(h),r0,d0) for h in ids}
    if len(ids)>MAXS:E=simplify(E,P)
    ids=[]
    for e in E:
        for h in e:
            if h not in ids:ids.append(h)
    ids.sort(key=lambda h:P[h][0]);pts=[P[h] for h in ids]
    sx=[p[0] for p in pts];sy=[p[1] for p in pts];cx=(min(sx)+max(sx))/2;cy=(min(sy)+max(sy))/2;s=max(max(sx)-min(sx),max(sy)-min(sy))/2
    N=lambda x,y:[round((x-cx)/s,3),round((y-cy)/s,3)]
    lo=[(min(sx)-cx)/s,(min(sy)-cy)/s];hi=[(max(sx)-cx)/s,(max(sy)-cy)/s];q=None
    if k in IMG or k in art3.SRC:
        im=IMG.get(k) or IMG[art3.SRC[k]];W,H=im['size'];A=[];X=[];Y=[]
        for a in im['anchors']:
            x,y=gn(*co(a['hip']),r0,d0);A.append([a['pos'][0]/W,a['pos'][1]/H,1]);X.append(x);Y.append(y)
        ax=solve3(A,X);ay=solve3(A,Y);f=lambda u,w:N(ax[0]*u+ax[1]*w+ax[2],ay[0]*u+ay[1]*w+ay[2])
        file=S+'art/'+im['file'].split('/')[-1]
        if k in art3.SRC:img,bb=art3.make(k,file);u0,w0,u1,w1=bb;q=[f(u0,w0),f(u1,w0),f(u1,w1),f(u0,w1)]
        else:q=[f(0,0),f(1,0),f(1,1),f(0,1)];img=Image.open(file).convert('L');bb=img.point(lambda v:255 if v>26 else 0).getbbox() or (0,0,*img.size);bb=[bb[0]/W,bb[1]/H,bb[2]/W,bb[3]/H]
        for u in(bb[0],bb[2]):
            for w in(bb[1],bb[3]):
                p=f(u,w);lo=[min(lo[i],p[i]) for i in(0,1)];hi=[max(hi[i],p[i]) for i in(0,1)]
        if max(img.size)>384:img=img.resize((384,384*img.size[1]//img.size[0]),Image.LANCZOS)
        img.save(f'assets/art/{k}.webp',quality=80)
    st=[]
    for h in ids:
        n=names.get(str(h),{});en=(n.get('name') or '').strip()
        m=re.match(r'[α-ω]',n.get('bayer') or '')
        st.append([*N(*P[h]),round(mag(h),2),round(float(stars[h]['properties']['bv'] or 0),2),h if en else 0,m.group(0) if m else ''])
        if en:
            for l in LANG:
                t=next(iter(PO[l].get(en,{}).values()),'') if l!='en' else en
                if l=='ja':t=(n.get('ja') or t)
                if not t or t==en:t=n.get({'zh-Hans':'zh','ko':'ko','ru':'ru'}.get(l,'-')) or (S2T(n['zh']) if l=='zh-Hant' and n.get('zh') else t)
                sname[l][h]=re.sub(r'\s*[(（].*','',t or en).strip()
    ra=math.degrees(r0)/15%24;dec=math.degrees(d0);d=datetime.date(2025,9,22)+datetime.timedelta(((ra-20)%24)/24*365.25)
    season=4 if dec<-38 else 3 if 3.3<=ra<8.5 else 0 if 8.5<=ra<15.5 else 1 if 15.5<=ra<21 else 2
    out[k]=dict(s=st,e=[[ids.index(a),ids.index(b)] for a,b in E],a=q,f=[round(v,3) for v in((lo[0]+hi[0])/2,(lo[1]+hi[1])/2,max(hi[0]-lo[0],hi[1]-lo[1])/2)],m=d.month,q=(d.day-1)//10 if d.day<31 else 2,season=season)
    count.append((k,len(ids),season))
    n=c['common_name'];nat=n['native']
    for l in LANG:
        o=PO[l].get(nat,{}) or PO[l].get(n['english'],{});t=nat if l=='en' else o.get('IAU constellation name') or next(iter(o.values()),nat)
        if l=='ja' and not t.endswith('座'):t+='座'
        if l=='ko' and not t.endswith('자리'):t+='자리'
        if l=='th' and not t.startswith('กลุ่มดาว'):t='กลุ่มดาว'+t
        cname[l][k]=t
open('src/core/stars.js','w').write('// 88星座。s:[x,y,等級,色指数,名前の番号,記号] e:線 a:絵の四すみ f:全体が入る枠[中心x,中心y,半径] m,q:午後8時ごろ南に来る月と旬 season:季節。tools/data.py で作成\nexport const SKY = {\n'+',\n'.join(json.dumps(k)+':'+json.dumps(v,ensure_ascii=False,separators=(',',':')) for k,v in out.items())+'\n};\n')
# 元の訳にない・まぎらわしい星座名を補う
FIX={'es':'ara Altar,cet Ballena,boo Boyero,car Quilla,col Paloma,cra Corona Austral,del Delfín,nor Escuadra,sge Flecha,ant Máquina Neumática,dor Dorado,hyi Hidra Macho,cru Cruz del Sur,ind Indio',
'pt-BR':'ara Altar,hya Hidra,leo Leão',
'fr':"aql L'Aigle,cet La Baleine,ari Le Bélier,cnc Le Cancer,aur Le Cocher,crt La Coupe,cra La Couronne australe,crb La Couronne boréale,crv Le Corbeau,cyg Le Cygne,del Le Dauphin,dra Le Dragon,cma Le Grand Chien,cmi Le Petit Chien,psc Les Poissons,aqr Le Verseau,cae Le Burin,cvn Les Chiens de chasse,col La Colombe,cir Le Compas,cru La Croix du Sud,dor La Dorade,cam La Girafe,ant La Machine pneumatique,aps L'Oiseau de paradis,pic Le Peintre,men La Table",
'de':'ara Altar,cen Zentaur,leo Löwe,umi Kleine Bärin','it':'leo Leone,vel Vele','ru':'ara Жертвенник,leo Лев','tr':'ara Sunak,cet Balina',
'vi':'cru Nam Thập Tự','ko':'her 헤르쿨레스자리','zh-Hans':'ara 天坛座,leo 狮子座,cap 摩羯座','zh-Hant':'gru 天鶴座'}
for l,v in FIX.items():
    for q in v.split(','):cname[l][q[:3]]=q[4:]
cname['th']={k:v.replace('กลุ่มดาว','') for k,v in cname['th'].items()}
# 日本語の星座名と星の名前は漢字にして、読みを《》で付ける
KANJI=dict(l.split('|') for l in open('tools/text/kanji-names.txt').read().split('\n') if '|' in l)
cname['ja']={k:KANJI.get(k,v) for k,v in cname['ja'].items()};sname['ja']={h:KANJI.get(v,v) for h,v in sname['ja'].items()}
for l in LANG:open(f'src/i18n/lang/names-{l}.js','w').write('export default '+json.dumps(dict(cons=cname[l],stars=sname[l]),ensure_ascii=False,separators=(',',':'))+';\n')
for q in range(5):print(q,[(k,n) for k,n,t in count if t==q])
if __name__=='__main__':
    for l in LANG:print(l,[cname[l][k] for k in('lep','uma','ant','cma','oct')],[sname[l].get(h) for h in(49669,27989,91262)],'英名のまま',sum(sname[l][h]==sname['en'][h] for h in sname[l]),'/',len(sname[l]))
