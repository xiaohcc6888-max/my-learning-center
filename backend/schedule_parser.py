"""Python port of the personal version's normalized timetable text parser."""
import re

PERIODS=[("08:05","08:50"),("08:50","09:35"),("09:45","10:30"),("10:40","11:25"),("11:25","12:10"),("13:20","14:05"),("14:10","14:55"),("15:05","15:50"),("15:55","16:40"),("18:00","18:45"),("18:50","19:35"),("19:40","20:25")]
DETAIL=r"周数|校区|课程地点|课地点|场地|教师|教学班组成|学班组成|班级"


def clean_name(value):
    name=re.sub(r"[★☆○〇●()（）【】\[\]]","",value)
    name=re.sub(r"(?:"+DETAIL+r")\s*[:：].*$","",name).strip()
    for _ in range(6):name=re.sub(r"^(?:数科|护理|历史|预防医学|科)\d{3}[;；,，]?\s*","",name)
    name=name.strip("-—至 :：;；")
    if re.search(r"校区|教师|场地|教学班|学班|号楼|周数",name):return ""
    if len(name)<2:name=re.sub(r"[^\u4e00-\u9fa5A-Za-z]","",value)[:20]
    return name


def junk(name):
    if re.fullmatch(r"(?:周|星期)[一二三四五六日天]",name):return True
    return not name or len(name)<2 or len(name)>30 or bool(re.search(r"校区|教师|场地|教学班|学班|号楼|周数|输出PDF|表格|列表|个人课表查询|节次|第\d学期|添加|我的课程安排|空白课表",name)) or not re.search(r"[\u4e00-\u9fff]",name) or bool(re.fullmatch(r"[\d:\-\s节周,]+",name))


def period_range(line):
    m=re.search(r"第?\s*(\d{1,2})(?:\s*[-—至]\s*(\d{1,2}))?\s*节",line)
    if not m:m=re.fullmatch(r"(?:第\s*)?(\d{1,2})(?:\s*[-—至]\s*(\d{1,2})?)?\s*节?",line.strip())
    if not m:return None
    a=int(m[1]);b=int(m[2]) if m[2] else a+1 if re.search(r"[-—至]",m[0]) else a
    return (a,b) if 1<=a<=b<=len(PERIODS) else None


def detail(text,label):
    for pattern,replacement in [(r"场\s+地","场地"),(r"教\s+师","教师"),(r"校\s+区","校区"),(r"教\s+学班组成","教学班组成")]:text=re.sub(pattern,replacement,text)
    m=re.search(label+r"\s*[:：]\s*([^;；|｜/]+?)(?=\s*(?:/|｜|\s+(?:"+DETAIL+r")\s*[:：])|$)",text)
    return m[1].strip() if m else None


def parse_text(text):
    results=[];day=None;slots=None;ready=False;pending=None;queued=None
    def flush():
        nonlocal pending
        if not pending:return
        if not junk(pending["name"]):
            a,b=pending["slots"];details=" ".join(pending["lines"])
            override=re.search(r"[（(]\s*(\d{1,2})\s*-\s*(\d{1,2})\s*节\s*[）)]",details)
            if override and 1<=int(override[1])<=int(override[2])<=12:a,b=int(override[1]),int(override[2])
            times=pending.get("times") or []
            results.append({"weekday":pending["day"],"courseName":pending["name"],"period":f"第{a}节" if a==b else f"第{a}-{b}节","startTime":times[0] if times else PERIODS[a-1][0],"endTime":times[-1] if times else PERIODS[b-1][1],"classroom":detail(details,r"(?:课程地点|课地点|场地)"),"teacher":detail(details,"教师")})
        pending=None
    for line in [re.sub(r"\s+"," ",s).strip() for s in text.splitlines() if s.strip()]:
        line=re.sub(r"[|｜]"," ",line);m=re.search(r"(?:周|星期)([一二三四五六日天])",line)
        if m:
            next_day="一二三四五六日".index("日" if m[1]=="天" else m[1])+1
            if day!=next_day:flush();queued=None;slots=None;ready=False
            day=next_day
        if not day:continue
        matches=list(re.finditer(r"\d{1,2}\s*[:：]\s*\d{2}",line));times=[re.sub(r"\s","",m[0]).replace("：",":").zfill(5) for m in matches]
        inline=period_range(line)
        before=line[:matches[0].start()] if matches else ""
        after=line[matches[-1].end():].strip() if matches else re.sub(r"(?:周|星期)[一二三四五六日天]","",line)
        name=clean_name((after or before) if times else (before or after))
        if inline and re.fullmatch(r"(?:第\s*)?\d+(?:\s*[-—至]\s*\d*)?\s*节?",line):name=""
        active=inline
        if not active and len(times)>=2:
            starts=[i for i,p in enumerate(PERIODS) if p[0]==times[0]];ends=[i for i,p in enumerate(PERIODS) if p[1]==times[-1]]
            if starts and ends and ends[0]>=starts[0]:active=(starts[0]+1,ends[0]+1)
        if active and name and not junk(name):
            queued=None;flush();pending={"day":day,"slots":active,"name":name,"lines":[line],"times":times};flush();slots=active;ready=False;continue
        if inline and not name:
            flush();slots=inline
            if queued:pending={**queued,"slots":inline};queued=None;ready=False
            else:ready=True
            continue
        if re.search(r"(?:"+DETAIL+r")\s*[:：]",line):
            if pending:pending["lines"].append(line)
            elif queued:queued["lines"].append(line)
            continue
        if (pending or queued) and len(line)<=2:(pending or queued)["lines"].append(line);continue
        name=clean_name(line)
        if junk(name):continue
        if not slots or not ready:
            flush();queued={"day":day,"name":name,"lines":[line],"times":times};continue
        flush();pending={"day":day,"slots":slots,"name":name,"lines":[line],"times":times};ready=False
    if queued and slots:pending={**queued,"slots":slots}
    flush();return results
