import json,sys,os
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
d=json.load(open(os.path.join(root,'data/candidates.json')))
for k in sys.argv[1:]:
  print('##',k); print(' | '.join(f"{i}:{c['name'][:26]}" for i,c in enumerate(d[k][:30])))
