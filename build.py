import json, gzip, base64, sys
R='/home/claude/v2src/'
def gz64(obj):
    b=json.dumps(obj,separators=(',',':')).encode()
    return base64.b64encode(gzip.compress(b,9)).decode()
data={'presets':{}}
for n in ['calder','levels','lewes','wareham']:
    j=json.load(open(R+f'presets/{n}.json')); j.pop('vec',None)
    c=json.load(open(R+f'presets/{n}.ctx.json'))
    data['presets'][n]={'name':j['name'],'focus':j['focus'],'j':gz64(j),'sp':gz64(c.get('sp',{})),'cx':gz64({k:c[k] for k in ('alc','peat','cond','rock','sup') if k in c})}
s41=json.load(open(R+'s41.json'))
data['s41']=gz64([{k:v for k,v in x.items() if k in ('k','n','v','g','r','b')} for x in s41])
t=open('src/template.html').read()
out=(t.replace('/*{{CSS}}*/',open('src/style.css').read())
      .replace('/*{{ENGINE}}*/',open('src/engine.js').read())
      .replace('/*{{D3}}*/',open('src/d3-contour.js').read())
      .replace('/*{{DATA}}*/','window.__DATA='+json.dumps(data,separators=(',',':'))+';')
      .replace('/*{{APP}}*/',open('src/app.js').read()))
open('dist/index.html','w').write(out)
print('built',len(out)//1024,'KB')
