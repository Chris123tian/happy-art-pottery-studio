"""Add the 'take your lamp & shade home' line to the lamp class and service on preview + production.
Usage: rork env get ADMIN_PASSWORD --reveal | python3 scripts/add_lamp_takeaway.py"""
import json, sys, urllib.request
B=["https://zonel76zu1jyigyqonsw3-web-happy-art-api.rork.live","https://happy-art-pottery-studio-w0jnasy.rork.app"]
NOTE=" You take your finished lamp and shade home with you after painting."
def call(m,u,b=None,t=None):
    r=urllib.request.Request(u,data=json.dumps(b).encode() if b is not None else None,method=m)
    r.add_header("Content-Type","application/json");r.add_header("User-Agent","happy-art/1.0")
    if t:r.add_header("Authorization","Bearer "+t)
    return json.loads(urllib.request.urlopen(r).read() or b"null")
pw=sys.stdin.read().strip()
for b in B:
    t=call("POST",b+"/api/login",{"email":"happyartghana@gmail.com","password":pw})["token"]
    c=[x for x in call("GET",b+"/api/c/classes") if x["id"]=="lamp-shade-painting"][0]
    if NOTE.strip() not in c["description"]:
        call("PATCH",b+"/api/c/classes/lamp-shade-painting",{"description":c["description"].rstrip()+NOTE},t)
    s=call("GET",b+"/api/c/settings")[0]
    for x in s["services"]:
        if x["id"]=="lamp-shade-painting" and NOTE.strip() not in x["description"]:
            x["description"]=x["description"].rstrip()+NOTE
    call("PATCH",b+"/api/c/settings/main",{"services":s["services"]},t)
    print(b,"ok")
