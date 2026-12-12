import json
p='src/cues.json'; d=json.load(open(p,encoding='utf8'))
def resplit(k, i, texts):
    a, b = d[k][i], d[k][i+1]
    tot = sum(len(t) for t in texts); s = a['start']; e = b['end']; out=[]; t=s
    for x in texts:
        du=(e-s)*len(x)/tot; out.append({'start':round(t,3),'end':round(t+du,3),'text':x}); t+=du
    d[k][i:i+2]=out
resplit('3',4,['each layer rendered by Clothsy AI','on top of the last.'])
resplit('4',0,['In our live run, the layers took','15.6, 18.0 and 24.4 seconds.'])
resplit('6',2,['with per-layer timings','and a thumbs up or down accuracy rating.'])
a,b=d['2'][4],d['2'][5]; d['2'][4:6]=[{'start':a['start'],'end':b['end'],'text':'resolution, framing, lighting, sharpness, background.'}]
json.dump(d,open(p,'w',encoding='utf8'),indent=1)
