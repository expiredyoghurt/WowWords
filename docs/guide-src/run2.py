import subprocess,re,os
src=open('build_guide.py').read()
def build(vals):
    t=src
    for k,v in vals.items(): t=t.replace('{'+k+'}',v)
    open('_b.py','w').write(t); r=subprocess.run(['python3','_b.py'],capture_output=True,text=True); assert r.returncode==0,r.stderr
build({'ADMIN':'?','TEACHER':'?','PUPIL':'?','NEWCODE':'?','DATANOTE':'?'})
n=int(re.search(r'Pages:\s+(\d+)',subprocess.run(['pdfinfo','Wow-Words-Guide.pdf'],capture_output=True,text=True).stdout).group(1))
pg={}
for i in range(1,n+1):
    t=subprocess.run(['pdftotext','-f',str(i),'-l',str(i),'Wow-Words-Guide.pdf','-'],capture_output=True,text=True).stdout
    for key,pat in [('P1','Part 1: Admin'),('P2','Part 2: Teacher'),('P3','Part 3: Pupils'),('Q','Pupil quick card'),('NC','2.8 Looking after'),('DN','Data note for your school')]:
        if pat in t and key not in pg: pg[key]=i
admin=f"{pg['P1']} to {pg['P2']-1}"; teacher=f"{pg['P2']} to {pg['P3']-1}"; pupil=f"{pg['P3']} to {pg['Q']}"
build({'ADMIN':admin,'TEACHER':teacher,'PUPIL':pupil,'NEWCODE':str(pg['NC']),'DATANOTE':str(pg['DN'])})
print(n,pg,admin,teacher,pupil)
