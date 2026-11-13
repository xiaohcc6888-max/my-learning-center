import hashlib
import hmac
import json
import os
import secrets
import re
import unicodedata
from datetime import datetime, timedelta

from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy import delete, insert, select, update
from sqlalchemy.exc import IntegrityError

from cache import cache
from database import db, now, tables, wire

app = FastAPI(title="个人学习空间 · FastAPI", version="0.1.0", docs_url="/api/docs", openapi_url="/api/openapi.json", redoc_url="/api/redoc")
COOKIE = "better-auth.session_token"
user_fields = {"id", "name", "email", "username", "displayUsername", "emailVerified", "image", "bio", "theme", "createdAt", "updatedAt"}


@app.exception_handler(HTTPException)
async def api_error(request, error):
    return JSONResponse({"error": error.detail, "message": error.detail}, status_code=error.status_code)


@app.exception_handler(RequestValidationError)
async def validation_error(request, error):
    return JSONResponse({"error": "输入格式不正确，请检查内容", "message": "输入格式不正确，请检查内容"}, status_code=422)


@app.middleware("http")
async def guard(request, call_next):
    origin = request.headers.get("origin")
    allowed = [x.rstrip("/") for x in os.getenv("ALLOWED_ORIGINS", "http://localhost:3800,http://localhost:3820,http://localhost:3830").split(",")]
    if request.method not in ("GET", "HEAD", "OPTIONS") and origin and origin.rstrip("/") not in allowed:
        return JSONResponse({"error": "请求来源不匹配"}, status_code=403)
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


def record(session, model, **where):
    table = tables[model]
    return session.execute(select(table).where(*[table.c[k] == v for k,v in where.items()])).mappings().first()


def owned(session, model, key, uid):
    row = record(session, model, id=key, userId=uid)
    if not row:
        raise HTTPException(404, "记录不存在")
    return dict(row)


def create(session, model, values):
    table = tables[model]
    key = session.execute(insert(table).values(**values)).inserted_primary_key[0]
    return dict(record(session, model, id=key))


def change(session, model, key, values):
    table = tables[model]
    if "updatedAt" in table.c:
        values["updatedAt"] = now()
    session.execute(update(table).where(table.c.id == key).values(**values))
    return dict(record(session, model, id=key))


def current(request: Request, session=Depends(db)):
    token = request.headers.get("authorization", "")
    token = token[7:] if token.lower().startswith("bearer ") else request.cookies.get(COOKIE, "")
    # Old Better Auth cookies contain token.signature; the token itself is secret.
    token = token.split(".", 1)[0]
    login = record(session, "Session", token=token)
    if not login or login["expiresAt"] <= now():
        raise HTTPException(401, "请先登录")
    user = record(session, "User", id=login["userId"])
    if not user:
        raise HTTPException(401, "请重新登录")
    return {"session": dict(login), "user": {k:v for k,v in user.items() if k in user_fields}}


def password_hash(password, salt=None):
    salt = salt or secrets.token_hex(16)
    key = hashlib.scrypt(unicodedata.normalize("NFKC", password).encode(), salt=salt.encode(), n=16384, r=16, p=1, dklen=64, maxmem=67108864).hex()
    return salt + ":" + key


def valid_password(password, hashed):
    if not hashed or ":" not in hashed:
        return False
    return hmac.compare_digest(password_hash(password, hashed.split(":")[0]), hashed)


def login_response(user, response, session):
    token = secrets.token_urlsafe(32)
    login = create(session, "Session", {"token": token, "userId": user["id"], "expiresAt": now()+timedelta(days=7)})
    session.commit()
    response.set_cookie(COOKIE, token, httponly=True, samesite="lax", secure=os.getenv("COOKIE_SECURE") == "1", max_age=604800, path="/")
    return wire({"token": token, "user": {k:v for k,v in user.items() if k in user_fields}, "redirect": False})


class Credentials(BaseModel):
    username: str = Field(min_length=2, max_length=30, pattern=r"^[\w.-]+$")
    password: str = Field(min_length=8, max_length=128)
    name: str = Field(default="", max_length=80)
    email: str = Field(default="", max_length=200)


@app.get("/api/health")
def health(session=Depends(db)):
    session.execute(select(1))
    return {"status": "ok", "backend": "fastapi", "cache": "redis" if cache.client else "disabled"}


@app.post("/api/auth/sign-up/email")
def register(data: Credentials, request: Request, response: Response, session=Depends(db)):
    if not cache.rate_allowed("register:"+request.client.host, 10, 60):
        raise HTTPException(429, "注册请求过多，请稍后重试")
    if record(session,"User",username=data.username):
        raise HTTPException(409,"用户名已存在")
    try:
        user=create(session,"User",{"username":data.username,"displayUsername":data.username,"name":data.name or data.username,"email":data.email or f"{secrets.token_hex(12)}@local.study"})
        create(session,"Account",{"userId":user["id"],"accountId":user["id"],"providerId":"credential","password":password_hash(data.password)})
        return login_response(user,response,session)
    except IntegrityError:
        session.rollback()
        raise HTTPException(409,"用户名或账号标识已存在")


@app.post("/api/auth/sign-in/username")
def login(data: Credentials, request: Request, response: Response, session=Depends(db)):
    if not cache.rate_allowed("login:"+request.client.host,20,60):
        raise HTTPException(429,"登录尝试过多，请稍后重试")
    user=record(session,"User",username=data.username)
    account=record(session,"Account",userId=user["id"],providerId="credential") if user else None
    if not valid_password(data.password, account["password"] if account else None):
        raise HTTPException(401,"用户名或密码不正确")
    return login_response(dict(user),response,session)


@app.get("/api/auth/get-session")
def get_session(request: Request, session=Depends(db)):
    try:
        return wire(current(request,session))
    except HTTPException:
        return None


@app.post("/api/auth/sign-out")
def logout(response: Response, auth=Depends(current), session=Depends(db)):
    session.execute(delete(tables["Session"]).where(tables["Session"].c.id==auth["session"]["id"]))
    session.commit()
    response.delete_cookie(COOKIE,path="/")
    return {"success":True}


@app.patch("/api/user/profile")
def profile(data: dict, auth=Depends(current), session=Depends(db)):
    values={k:str(v)[:500] if v is not None else None for k,v in data.items() if k in ("name","bio","image")}
    user=change(session,"User",auth["user"]["id"],values)
    session.commit()
    return wire({"user":{k:v for k,v in user.items() if k in user_fields}})


class PasswordChange(BaseModel):
    currentPassword: str
    newPassword: str = Field(min_length=8,max_length=128)


@app.post("/api/auth/change-password")
def change_password(data: PasswordChange, auth=Depends(current), session=Depends(db)):
    uid=auth["user"]["id"]
    account=record(session,"Account",userId=uid,providerId="credential")
    if not account or not valid_password(data.currentPassword,account["password"]):
        raise HTTPException(400,"当前密码不正确")
    change(session,"Account",account["id"],{"password":password_hash(data.newPassword)})
    session.execute(delete(tables["Session"]).where(tables["Session"].c.userId==uid,tables["Session"].c.id!=auth["session"]["id"]))
    session.commit()
    return {"status":True}


@app.get("/api/schedule")
def schedule(auth=Depends(current),session=Depends(db)):
    uid=auth["user"]["id"];table=tables["CourseSchedule"]
    return cache.read(uid,"schedule",lambda:wire({"courses":[dict(r) for r in session.execute(select(table).where(table.c.userId==uid).order_by(table.c.weekday,table.c.startTime,table.c.period)).mappings()]}))


class CourseInput(BaseModel):
    weekday: int = Field(ge=1,le=7)
    courseName: str = Field(min_length=1,max_length=80)
    period: str = Field(min_length=1,max_length=40)
    startTime: str = Field(pattern=r"^(?:[01]\d|2[0-3]):[0-5]\d$")
    endTime: str = Field(pattern=r"^(?:[01]\d|2[0-3]):[0-5]\d$")
    classroom: str | None = Field(default=None,max_length=80)
    teacher: str | None = Field(default=None,max_length=40)


@app.post("/api/schedule",status_code=201)
def add_course(data: CourseInput,auth=Depends(current),session=Depends(db)):
    if data.endTime<=data.startTime:
        raise HTTPException(400,"结束时间应晚于开始时间")
    uid=auth["user"]["id"]
    course=create(session,"CourseSchedule",{**data.model_dump(),"userId":uid})
    session.commit();cache.invalidate(uid)
    return wire({"course":course})


@app.delete("/api/schedule/{key}")
def delete_course(key:str,auth=Depends(current),session=Depends(db)):
    uid=auth["user"]["id"];owned(session,"CourseSchedule",key,uid)
    session.execute(delete(tables["CourseSchedule"]).where(tables["CourseSchedule"].c.id==key));session.commit();cache.invalidate(uid)
    return {"success":True}


def user_rows(session,model,uid,order=None):
    t=tables[model];query=select(t).where(t.c.userId==uid)
    if order:query=query.order_by(*[t.c[x].desc() for x in order])
    return [dict(r) for r in session.execute(query).mappings()]


def plan_hash(plan):
    text="\n\n".join(str(plan.get(k)) for k in ("document","goal","description") if plan.get(k))
    return hashlib.sha256(text.encode()).hexdigest()


def sync_tasks(session,plan):
    uid=plan["userId"];t=tables["PlanTask"]
    existing=[dict(r) for r in session.execute(select(t).where(t.c.planId==plan["id"],t.c.userId==uid)).mappings()]
    norm=lambda s:re.sub(r"\s+"," ",s.strip().lower())
    known={norm(r["title"]):r for r in existing};active=False;created=updated=0
    for line in (plan.get("document") or "").splitlines():
        if re.match(r"^#{1,6}\s*(任务安排|任务清单)\s*$",line.strip()):active=True;continue
        if active and re.match(r"^#{1,6}\s+",line.strip()):break
        match=re.match(r"^\s*[-*+]\s+\[([ xX])\]\s+(.+?)\s*$",line)
        if not active or not match:continue
        title=match[2].strip();done=match[1].lower()=="x";old=known.get(norm(title))
        if old:
            if done!=(old["status"]=="done"):
                change(session,"PlanTask",old["id"],{"status":"done" if done else "pending","completedAt":now() if done else None});updated+=1
        else:
            item=create(session,"PlanTask",{"userId":uid,"planId":plan["id"],"title":title,"status":"done" if done else "pending","completedAt":now() if done else None})
            known[norm(title)]=item;created+=1
    change(session,"Plan",plan["id"],{"tasksSourceHash":plan_hash(plan)})
    return {"created":created,"updated":updated}


@app.get("/api/plans")
def plans(auth=Depends(current),session=Depends(db)):
    uid=auth["user"]["id"]
    def load():
        items=user_rows(session,"Plan",uid,["createdAt"]);tasks=user_rows(session,"PlanTask",uid)
        for p in items:
            pt=[x for x in tasks if x["planId"]==p["id"]];done=sum(x["status"]=="done" for x in pt)
            p.update(tasks=pt,totalTasks=len(pt),completedTasks=done,pendingTasks=len(pt)-done,progress=round(done/len(pt)*100) if pt else 0)
        return wire({"plans":items})
    return cache.read(uid,"plans",load)


@app.post("/api/plans",status_code=201)
def add_plan(data:dict,auth=Depends(current),session=Depends(db)):
    uid=auth["user"]["id"];name=str(data.get("name") or "未命名计划").strip()[:120]
    values={"userId":uid,"name":name,"goal":str(data.get("goal") or "")[:500] or None,"description":str(data.get("description") or "")[:2000] or None}
    values["document"]=data.get("document") or f"# {name}\n\n## 目标\n{values['goal'] or '填写学习目标'}\n\n## 计划说明\n\n## 学习指导\n\n## 任务安排\n"
    if data.get("startDate"):
        try:values["startDate"]=datetime.fromisoformat(data["startDate"].replace("Z","+00:00")).replace(tzinfo=None)
        except ValueError:raise HTTPException(400,"开始日期不正确")
    plan=create(session,"Plan",values);sync_tasks(session,plan);session.commit();cache.invalidate(uid)
    return wire({"plan":plan})


@app.get("/api/plans/{key}")
def get_plan(key:str,auth=Depends(current),session=Depends(db)):
    return wire(owned(session,"Plan",key,auth["user"]["id"]))


@app.patch("/api/plans/{key}")
def update_plan(key:str,data:dict,auth=Depends(current),session=Depends(db)):
    uid=auth["user"]["id"];owned(session,"Plan",key,uid)
    values={k:v for k,v in data.items() if k in ("name","goal","description","document","status","startDate")}
    if values.get("status") and values["status"] not in ("active","paused","completed","archived"):raise HTTPException(400,"计划状态不正确")
    for k in ("name","goal","description","document"):
        if k in values and values[k] is not None and not isinstance(values[k],str):raise HTTPException(400,"计划内容格式不正确")
    if len(values.get("document") or "")>500000:raise HTTPException(413,"文档内容过大")
    if values.get("startDate"):
        try:values["startDate"]=datetime.fromisoformat(values["startDate"].replace("Z","+00:00")).replace(tzinfo=None)
        except ValueError:raise HTTPException(400,"开始日期不正确")
    result=change(session,"Plan",key,values)
    if "document" in values:sync_tasks(session,result)
    session.commit();cache.invalidate(uid)
    return wire(result)


@app.delete("/api/plans/{key}")
def remove_plan(key:str,auth=Depends(current),session=Depends(db)):
    uid=auth["user"]["id"];owned(session,"Plan",key,uid)
    session.execute(delete(tables["PlanTask"]).where(tables["PlanTask"].c.planId==key,tables["PlanTask"].c.userId==uid))
    session.execute(update(tables["Checkin"]).where(tables["Checkin"].c.planId==key,tables["Checkin"].c.userId==uid).values(planId=None))
    session.execute(delete(tables["Plan"]).where(tables["Plan"].c.id==key));session.commit();cache.invalidate(uid)
    return {"success":True}


@app.get("/api/plans/{key}/tasks")
def tasks(key:str,auth=Depends(current),session=Depends(db)):
    uid=auth["user"]["id"];plan=owned(session,"Plan",key,uid);t=tables["PlanTask"]
    result=[dict(r) for r in session.execute(select(t).where(t.c.planId==key,t.c.userId==uid).order_by(t.c.weekNumber,t.c.dayNumber,t.c.id)).mappings()]
    return wire({"tasks":result,"stale":bool(plan.get("tasksSourceHash") and plan["tasksSourceHash"]!=plan_hash(plan))})


@app.post("/api/plans/{key}/tasks")
def synchronize_tasks(key:str,auth=Depends(current),session=Depends(db)):
    uid=auth["user"]["id"];plan=owned(session,"Plan",key,uid);result=sync_tasks(session,plan)
    session.commit();cache.invalidate(uid);return result


@app.patch("/api/plans/{key}/tasks")
def update_task(key:str,data:dict,auth=Depends(current),session=Depends(db)):
    uid=auth["user"]["id"];plan=owned(session,"Plan",key,uid);task=owned(session,"PlanTask",str(data.get("taskId","")),uid)
    if task["planId"]!=key:raise HTTPException(404,"任务不存在")
    values={k:v for k,v in data.items() if k in ("status","title","dayNumber")}
    if "status" in values:
        if values["status"] not in ("pending","in_progress","done","skipped"):raise HTTPException(400,"任务状态不正确")
        values["completedAt"]=now() if values["status"]=="done" else None
    if "title" in values and (not isinstance(values["title"],str) or not values["title"].strip() or "\n" in values["title"] or "\r" in values["title"]):raise HTTPException(400,"任务标题格式不正确")
    result=change(session,"PlanTask",task["id"],values)
    # The task drawer and Markdown editor share one checklist. Persist both directions.
    active=False;lines=[];normalize=lambda text:re.sub(r"\s+"," ",text.strip().lower())
    for line in (plan.get("document") or "").splitlines(keepends=True):
        if re.match(r"^#{1,6}\s*(任务安排|任务清单)\s*$",line.strip()):active=True
        elif active and re.match(r"^#{1,6}\s+",line.strip()):active=False
        match=re.match(r"^(\s*[-*+]\s+\[)[ xX](\]\s+)(.*?)(\r?\n|$)",line)
        if active and match and normalize(match[3])==normalize(task["title"]):
            line=match[1]+("x" if result["status"]=="done" else " ")+match[2]+result["title"]+match[4]
        lines.append(line)
    document="".join(lines)
    if document!=(plan.get("document") or ""):
        plan=change(session,"Plan",key,{"document":document})
        change(session,"Plan",key,{"tasksSourceHash":plan_hash(plan)})
    session.commit();cache.invalidate(uid);return wire(result)


@app.get("/api/todos")
def todos(auth=Depends(current),session=Depends(db)):
    items=user_rows(session,"Todo",auth["user"]["id"],["createdAt"]);items.sort(key=lambda r:r["completed"])
    return wire({"todos":items})


class TodoInput(BaseModel):
    title:str=Field(min_length=1,max_length=500)
    completed:bool=False


@app.post("/api/todos",status_code=201)
def add_todo(data:TodoInput,auth=Depends(current),session=Depends(db)):
    row=create(session,"Todo",{**data.model_dump(),"userId":auth["user"]["id"]});session.commit();return wire({"todo":row})


@app.patch("/api/todos/{key}")
def update_todo(key:str,data:dict,auth=Depends(current),session=Depends(db)):
    owned(session,"Todo",key,auth["user"]["id"]);values={k:v for k,v in data.items() if k in ("title","completed")}
    if "completed" in values and not isinstance(values["completed"],bool):raise HTTPException(400,"完成状态不正确")
    row=change(session,"Todo",key,values);session.commit();return wire({"todo":row})


@app.delete("/api/todos/{key}")
def remove_todo(key:str,auth=Depends(current),session=Depends(db)):
    owned(session,"Todo",key,auth["user"]["id"]);session.execute(delete(tables["Todo"]).where(tables["Todo"].c.id==key));session.commit();return {"success":True}


@app.get("/api/documents")
def documents(auth=Depends(current),session=Depends(db)):
    return wire({"documents":[{k:r[k] for k in ("id","title","createdAt","updatedAt")} for r in user_rows(session,"Document",auth["user"]["id"],["updatedAt"])][:100]})


@app.post("/api/documents",status_code=201)
async def add_document(request:Request,auth=Depends(current),session=Depends(db)):
    if "multipart/form-data" in request.headers.get("content-type",""):
        form=await request.form();file=form.get("file")
        if not file:raise HTTPException(400,"请选择文件")
        raw=await file.read(500001)
        if len(raw)>500000:raise HTTPException(413,"文档过大")
        try:content=raw.decode("utf-8-sig")
        except UnicodeDecodeError:raise HTTPException(400,"请导入 UTF-8 编码文本")
        title=str(form.get("title") or re.sub(r"\.(md|markdown|txt)$","",file.filename or "未命名文档",flags=re.I))
    else:
        body=await request.json();title=str(body.get("title") or "未命名文档");content=str(body.get("content") or "")
    if len(content)>500000:raise HTTPException(413,"文档过大")
    row=create(session,"Document",{"userId":auth["user"]["id"],"title":title[:120],"content":content});session.commit();return wire({"document":row})


@app.get("/api/documents/{key}")
def get_document(key:str,auth=Depends(current),session=Depends(db)):
    uid=auth["user"]["id"];doc=owned(session,"Document",key,uid)
    t=tables["DocumentChunk"];indexed=session.execute(select(t.c.id).where(t.c.userId==uid,t.c.sourceName.in_([doc["title"]+".md",doc["title"]+".markdown"]))).first()
    return wire({"document":doc,"readOnly":bool(indexed)})


@app.patch("/api/documents/{key}")
def update_document(key:str,data:dict,auth=Depends(current),session=Depends(db)):
    uid=auth["user"]["id"];owned(session,"Document",key,uid)
    values={k:v for k,v in data.items() if k in ("title","content")}
    if any(not isinstance(v,str) for v in values.values()):raise HTTPException(400,"文档格式不正确")
    if len(values.get("content", ""))>500000:raise HTTPException(413,"文档过大")
    if "title" in values:values["title"]=values["title"][:120]
    doc=change(session,"Document",key,values);session.commit();return wire({"document":doc})


@app.delete("/api/documents/{key}")
def remove_document(key:str,auth=Depends(current),session=Depends(db)):
    owned(session,"Document",key,auth["user"]["id"]);session.execute(delete(tables["Document"]).where(tables["Document"].c.id==key));session.commit();return {"success":True}


@app.post("/api/focus/sessions")
def focus_record(data:dict,auth=Depends(current),session=Depends(db)):
    uid=auth["user"]["id"];duration=data.get("durationMinutes");key=data.get("sessionId","")
    if not isinstance(duration,int) or duration not in (25,45,60) or not isinstance(key,str) or not key.startswith("focus-") or len(key)>100:raise HTTPException(400,"专注记录格式不正确")
    # Per-user row lock serializes duplicate completions across API processes.
    u=tables["User"];session.execute(select(u.c.id).where(u.c.id==uid).with_for_update())
    old=record(session,"StudyRecord",userId=uid,checkinId=key)
    if old:return {"ok":True,"duplicate":True,"recordId":old["id"],"durationMinutes":duration}
    row=create(session,"StudyRecord",{"userId":uid,"date":now(),"totalMinutes":duration,"checkinId":key});session.commit();cache.invalidate(uid)
    return {"ok":True,"recordId":row["id"],"durationMinutes":duration,"sessionId":key}


@app.get("/api/stats")
def stats(auth=Depends(current),session=Depends(db)):
    uid=auth["user"]["id"]
    return {"stats":{"courses":len(user_rows(session,"CourseSchedule",uid)),"plans":len(user_rows(session,"Plan",uid)),"doneTasks":sum(t["status"]=="done" for t in user_rows(session,"PlanTask",uid)),"documents":len(user_rows(session,"Document",uid))}}


@app.get("/api/views/statistics")
def statistics_view(auth=Depends(current),session=Depends(db)):
    uid=auth["user"]["id"]
    return wire({"user":auth["user"],"plans":plans(auth,session)["plans"],"focusRecords":user_rows(session,"StudyRecord",uid,["date"]),"checkins":user_rows(session,"Checkin",uid)})


@app.get("/api/conversations")
def conversations(auth=Depends(current),session=Depends(db)):
    items=user_rows(session,"Conversation",auth["user"]["id"],["updatedAt"]);t=tables["ConversationMessage"]
    for item in items:
        item["messages"]=[dict(r) for r in session.execute(select(t).where(t.c.conversationId==item["id"]).order_by(t.c.createdAt).limit(1)).mappings()]
    return wire({"conversations":items})


@app.post("/api/conversations")
def add_conversation(data:dict,auth=Depends(current),session=Depends(db)):
    item=create(session,"Conversation",{"userId":auth["user"]["id"],"title":str(data.get("title") or "新对话")[:100]});session.commit();return wire({"conversation":item})


@app.delete("/api/conversations")
def remove_conversation(id:str,auth=Depends(current),session=Depends(db)):
    owned(session,"Conversation",id,auth["user"]["id"])
    session.execute(delete(tables["ConversationMessage"]).where(tables["ConversationMessage"].c.conversationId==id))
    session.execute(delete(tables["Conversation"]).where(tables["Conversation"].c.id==id));session.commit();return {"success":True}


@app.get("/api/conversations/{key}")
def conversation_messages(key:str,auth=Depends(current),session=Depends(db)):
    owned(session,"Conversation",key,auth["user"]["id"]);t=tables["ConversationMessage"]
    return wire({"messages":[dict(r) for r in session.execute(select(t).where(t.c.conversationId==key).order_by(t.c.createdAt)).mappings()]})


@app.patch("/api/conversations/{key}/title")
def conversation_title(key:str,data:dict,auth=Depends(current),session=Depends(db)):
    owned(session,"Conversation",key,auth["user"]["id"]);title=str(data.get("title") or "新对话")[:100]
    row=change(session,"Conversation",key,{"title":title});session.commit();return wire({"conversation":row,"title":title})


@app.get("/api/notifications")
def notifications(limit:int=20,offset:int=0,unreadOnly:bool=False,type:str|None=None,auth=Depends(current),session=Depends(db)):
    all_items=user_rows(session,"Notification",auth["user"]["id"],["createdAt"])
    items=[r for r in all_items if (not unreadOnly or not r["read"]) and (not type or r["type"]==type)]
    offset=max(0,offset);limit=max(1,min(limit,100))
    return wire({"notifications":items[offset:offset+limit],"total":len(items),"unreadCount":sum(not r["read"] for r in all_items),"hasMore":offset+limit<len(items)})


@app.post("/api/notifications")
def read_notifications(data:dict,auth=Depends(current),session=Depends(db)):
    if data.get("action")!="markAllRead":raise HTTPException(400,"不支持此操作")
    t=tables["Notification"];result=session.execute(update(t).where(t.c.userId==auth["user"]["id"],t.c.read==False).values(read=True));session.commit();return {"success":True,"markedRead":result.rowcount}


@app.patch("/api/notifications/{key}")
def read_notification(key:str,data:dict,auth=Depends(current),session=Depends(db)):
    owned(session,"Notification",key,auth["user"]["id"]);item=change(session,"Notification",key,{"read":bool(data.get("read",True))});session.commit();return wire({"success":True,"notification":item})


@app.delete("/api/notifications/{key}")
def remove_notification(key:str,auth=Depends(current),session=Depends(db)):
    owned(session,"Notification",key,auth["user"]["id"]);session.execute(delete(tables["Notification"]).where(tables["Notification"].c.id==key));session.commit();return {"success":True}


@app.get("/api/usage")
def usage(auth=Depends(current),session=Depends(db)):
    midnight=(now()+timedelta(hours=8)).replace(hour=0,minute=0,second=0,microsecond=0)-timedelta(hours=8)
    used=sum(r["totalTokens"] for r in user_rows(session,"TokenUsage",auth["user"]["id"]) if r["createdAt"]>=midnight)
    limit=max(0,int(os.getenv("AI_TOKEN_LIMIT","200000")))
    return {"used":used,"limit":limit,"remaining":max(0,limit-used) if limit else 9007199254740991,"unlimited":limit==0}


@app.get("/api/knowledge/documents")
def knowledge_list(auth=Depends(current),session=Depends(db)):
    groups={}
    for r in user_rows(session,"DocumentChunk",auth["user"]["id"],["createdAt"]):
        key=(r["sourceName"],r["sourceType"])
        if key not in groups:groups[key]={"sourceName":r["sourceName"],"sourceType":r["sourceType"],"chunkCount":0,"totalChars":0,"createdAt":r["createdAt"]}
        groups[key]["chunkCount"]+=1;groups[key]["totalChars"]+=len(r["content"])
    return wire({"documents":list(groups.values())})


@app.get("/api/knowledge/documents/{source_name:path}")
def knowledge_document(source_name:str,auth=Depends(current),session=Depends(db)):
    uid=auth["user"]["id"];t=tables["DocumentChunk"]
    chunks=[dict(r) for r in session.execute(select(t).where(t.c.userId==uid,t.c.sourceName==source_name).order_by(t.c.chunkIndex,t.c.createdAt)).mappings()]
    if not chunks:raise HTTPException(404,"文档不存在")
    original=record(session,"KnowledgeDoc",userId=uid,sourceName=source_name)
    return wire({"document":{"sourceName":source_name,"sourceType":chunks[0]["sourceType"],"content":original["content"] if original else "\n\n".join(r["content"] for r in chunks),"chunkCount":len(chunks),"createdAt":chunks[0]["createdAt"]}})


@app.delete("/api/knowledge/documents/{source_name:path}")
def remove_knowledge(source_name:str,auth=Depends(current),session=Depends(db)):
    uid=auth["user"]["id"]
    for model in ("DocumentChunk","KnowledgeDoc"):
        t=tables[model];session.execute(delete(t).where(t.c.userId==uid,t.c.sourceName==source_name))
    session.commit();return {"success":True}


@app.get("/api/agent/runs")
def agent_runs(auth=Depends(current),session=Depends(db)):
    runs=user_rows(session,"AgentRun",auth["user"]["id"],["createdAt"])
    for run in runs:run.update(latestStep=None,pendingApproval=None)
    return wire({"runs":runs})


@app.get("/api/agent/runs/{key}")
def agent_run(key:str,auth=Depends(current),session=Depends(db)):
    run=owned(session,"AgentRun",key,auth["user"]["id"])
    for prop,model in (("steps","AgentStep"),("approvals","AgentApproval"),("toolCalls","AgentToolCall")):
        t=tables[model];run[prop]=[dict(r) for r in session.execute(select(t).where(t.c.runId==key)).mappings()]
    return wire({"run":run})


@app.post("/api/agent/runs/{key}/cancel")
def cancel_run(key:str,auth=Depends(current),session=Depends(db)):
    owned(session,"AgentRun",key,auth["user"]["id"]);run=change(session,"AgentRun",key,{"status":"cancelled","completedAt":now()});session.commit();return wire({"run":run})


@app.get("/api/agent/decisions")
def decisions(auth=Depends(current),session=Depends(db)):
    items=user_rows(session,"AgentDecision",auth["user"]["id"],["createdAt"])
    return wire({"decisions":items[:100],"stats":{"total":len(items),"executed":sum(x["status"]=="executed" for x in items)}})


@app.patch("/api/agent/decisions/{key}")
def decision_feedback(key:str,data:dict,auth=Depends(current),session=Depends(db)):
    owned(session,"AgentDecision",key,auth["user"]["id"]);item=change(session,"AgentDecision",key,{"feedback":str(data.get("feedback") or "")[:2000]});session.commit();return wire({"decision":item})


def ai_unavailable(auth=Depends(current)):
    raise HTTPException(503,"AI 接口暂未配置；当前迁移版尚未启用模型执行器")


for path in ("/api/ai","/api/plans/ai","/api/plans/{key}/split","/api/agent/runs","/api/agent/runs/{key}/approval"):
    app.add_api_route(path,ai_unavailable,methods=["POST"])


@app.get("/api/agent/cron/daily")
def daily_agent(auth=Depends(current)):
    return {"executed":False,"reason":"AI 尚未配置，后台自动执行未启用"}


@app.get("/api/oss/presign")
def oss_status(auth=Depends(current)):
    raise HTTPException(503,"对象存储未配置，请使用本地头像上传")


@app.post("/api/knowledge/documents")
def knowledge_upload_disabled(auth=Depends(current)):
    raise HTTPException(503,"向量模型尚未配置，知识库索引未启用；普通文档可正常导入")


from uploads import router as uploads_router
app.include_router(uploads_router)
