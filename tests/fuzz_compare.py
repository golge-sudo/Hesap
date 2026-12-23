import asyncio, json, random, sys
from playwright.async_api import async_playwright
"""Karşılaştırma testi: tests/reference/g112_hesap.html (bağımsız referans) ile dist/PocketCAM.html Hızlı Araçlar
aynı rastgele girdilerle sürülür, çıktılar birebir karşılaştırılır.
Kullanım: python tests/fuzz_compare.py [işlemler] [vaka sayısı] [tohum]   (playwright + chromium gerekir)
Bilinen fark: referanstaki metrik ince (MF) tablo 3 vida eksik (M27/M30/M36x1.5), vida seçimi ada göre eşleştirilir."""
from pathlib import Path
_ROOT = Path(__file__).resolve().parent.parent
NEW = (_ROOT / "tests" / "reference" / "g112_hesap.html").as_uri()
CUR = (_ROOT / "dist" / "PocketCAM.html").as_uri()
OPS={
 'pol':dict(cont=['s2p','pol'],out=['out','chk','sum']),
 'dr': dict(cont=['s2d','dt'],out=['qout','qchk','qsum','qinfo']),
 'tp': dict(cont=['s2d','dt'],out=['qout','qchk','qsum','qinfo']),
 'fl': dict(cont=['s2f','fl'],out=['fout','fchk','fsum']),
 'ch': dict(cont=['s2c','pch'],out=['kout0','kout','kchk']),
 'tn': dict(cont=['sT','ptn'],out=['tout']),
 'ht': dict(cont=['sH','pht'],out=['hbody']),
 'ds': dict(cont=['s2s','pds'],out=['dsout0','dsout','dschk']),
 'tt': dict(cont=['ptt'],out=['ttout0','ttout','ttchk']),
}
SKIP={'op','mach','fm','dyer','dsh','kyer','ksh'}   # sekme/kutucukla yonetilenler
JS_COLLECT="""(cont)=>{const r=[];cont.forEach(c=>{const e=document.getElementById(c);if(!e)return;
 e.querySelectorAll('input,select').forEach(x=>{if(!x.id)return;
  r.push({id:x.id,tag:x.tagName,val:x.value,opts:x.tagName=='SELECT'?[...x.options].map(o=>o.value):null});});});return r;}"""
JS_SET="""(a)=>{const [op,sets,tiles,outs,cont]=a;
 window.__picked=window.__picked||{};const set=(id,v)=>{const e=document.getElementById(id);if(!e)return;if(typeof v=='string'&&v[0]=='@'&&e.tagName=='SELECT'){const os=[...e.options].filter(o=>o.value!=='');v=os.length?os[Math.min(os.length-1,Math.floor(parseFloat(v.slice(1))*os.length))].value:'';window.__picked[id]=v;}e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));};
 set('op',op);
 // machine profile first (sets polar code fields)
 if(sets.mach){set('mach',sets.mach);}
 for(const [k,v] of Object.entries(sets)){if(k!='mach')set(k,v);}
 for(const t of tiles){const el=document.querySelector(t);if(el)el.click();}
 // re-apply values after tiles (tiles may re-render)
 for(const [k,v] of Object.entries(sets)){if(k!='mach')set(k,v);}
 const o={};o.__picked=window.__picked;window.__picked={};for(const id of outs){const e=document.getElementById(id);o[id]=e?(id=='hbody'?e.innerText:e.textContent):null;}
 return o;}"""
async def mk(p,url,menu):
    b=await p.chromium.launch(args=["--no-sandbox"]); pg=await b.new_page(viewport={"width":900,"height":900})
    errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    await pg.goto(url); await pg.wait_for_timeout(500)
    return b,pg,errs
INTS={'n','qn','fn','tkn','dsN','dsFin','hn','dsCh'}
def rnd_val(rng,cur,id=''):
    try:
        x=float(cur.replace(',','.'))
    except: return cur
    if id in INTS:
        return str(max(1,int(round(x))+rng.choice([-1,0,0,1,2])))
    if x==0: return str(rng.choice([0,0,10,45,90]))
    f=rng.choice([0.7,0.85,1,1,1,1.15,1.3,1.6]); y=x*f
    return str(round(y*2)/2 if abs(y)>=5 else round(y,2))
async def main(ops,N,seed):
    rng=random.Random(seed); res={}
    async with async_playwright() as p:
        bA,A,eA=await mk(p,NEW,False); bB,B,eB=await mk(p,CUR,True)
        # legacy gorunumu ac (B)
        await B.evaluate("document.getElementById('mode-legacy').click()")
        for op in ops:
            await A.goto(NEW); await B.goto(CUR); await A.wait_for_timeout(300)
            await B.evaluate("document.getElementById('mode-legacy').click()")
            await A.evaluate("(o)=>{const e=document.getElementById('op');e.value=o;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}",op)
            DEF={c['id']:c['val'] for c in await A.evaluate(JS_COLLECT,OPS[op]['cont'])}
            cfg=OPS[op]; d=[];fails=0
            for i in range(N):
                tiles=[]
                # sec: ham kontroller
                ctrls=await A.evaluate(JS_COLLECT,cfg['cont'])
                sets={}
                for c in ctrls:
                    if c['id'] in SKIP: continue
                    if c['tag']=='SELECT':
                        o=[x for x in c['opts'] if x!='']
                        if c['id'] in ('qM','dsM','ttM'): sets[c['id']]='@'+str(rng.random())
                        elif o: sets[c['id']]=rng.choice(o)
                    else: sets[c['id']]=rnd_val(rng,DEF[c['id']] if c['id'] in DEF else c['val'],c['id'])
                # sekme secimleri (kutucuk)
                if op=='ch':
                    side=rng.choice(['od','id']); shp=rng.choice(['pah','ar','ra','cr','rs'] + (['pk'] if side=='od' else []))
                    tiles=[f'#kseg button[data-y="{side}"]',f'#ktiles button[data-t="{shp}"]']
                if op=='ds':
                    side=rng.choice(['od','id']); shp=rng.choice(['dd','kd','ca'])
                    tiles=[f'#dseg button[data-y="{side}"]',f'#dtiles button[data-t="{shp}"]']
                if op in('pol','dr','tp','fl'): sets['mach']=rng.choice(['mori','tak','doo','cmz'])
                outs=cfg['out']
                # B'de ayni kimlikler yoksa None doner
                try:
                    ra=await A.evaluate(JS_SET,[op,sets,tiles,outs,cfg['cont']])
                    sets_b={k:(ra['__picked'].get(k,v) if isinstance(v,str) and v.startswith('@') else v) for k,v in sets.items()}
                    rb=await B.evaluate(JS_SET,[op,sets_b,tiles,outs,cfg['cont']])
                except Exception as e:
                    d.append({'case':i,'exc':str(e)[:200]}); fails+=1; continue
                same=all((ra[k] or '')==(rb[k] or '') for k in outs)
                prim=(ra[outs[0]] or '') if op!='ch' else (ra['kout'] or '')
                errs_n=res.setdefault('_err',{}); 
                if prim.startswith('Eksik') or prim=='' : errs_n[op]=errs_n.get(op,0)+1
                if not same:
                    fails+=1
                    if len(d)<3: d.append({'case':i,'sets':sets,'tiles':tiles,'new':ra,'cur':rb})
            res[op]={'n':N,'diff':fails,'samples':d}
        res['_errors']={'new':eA[:5],'cur':eB[:5]}
        await bA.close(); await bB.close()
    return res
if __name__=='__main__':
    ops=sys.argv[1].split(',') if len(sys.argv)>1 else list(OPS)
    N=int(sys.argv[2]) if len(sys.argv)>2 else 40
    r=asyncio.run(main(ops,N,int(sys.argv[3]) if len(sys.argv)>3 else 1))
    pass
    for k,v in r.items():
        if k=='_errors': print('JS hatalari:',v); continue
        if k=='_err': print('bos/hata cikti sayisi:',v); continue
        print(f"{k:4s} {v['n']-v['diff']}/{v['n']} ayni")
