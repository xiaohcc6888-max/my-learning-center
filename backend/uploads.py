import io
import os
import re
import secrets
import subprocess
import sys
import tempfile
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import FileResponse
from starlette.concurrency import run_in_threadpool
from PIL import Image, UnidentifiedImageError

from main import cache, current, db, change
from schedule_parser import parse_text

router=APIRouter()
DATA=Path(os.getenv("DATA_DIR",Path(__file__).parent/".data")).resolve()
Image.MAX_IMAGE_PIXELS=25000000


@router.patch("/api/user/avatar")
def avatar(data:dict,auth=Depends(current),session=Depends(db)):
    uid=auth["user"]["id"];value=str(data.get("avatar") or "")
    if value not in {str(i) for i in range(1,17)}|{"ai"} and not re.fullmatch(r"/api/user/avatar/file/"+re.escape(uid)+r"/[a-f0-9]+\.png",value):raise HTTPException(400,"头像无效")
    change(session,"User",uid,{"image":value});session.commit();return {"ok":True}


@router.post("/api/user/avatar/upload")
async def upload_avatar(request:Request,auth=Depends(current),session=Depends(db)):
    uid=auth["user"]["id"]
    if not cache.rate_allowed("avatar:"+uid,3,60):raise HTTPException(429,"上传过于频繁，请稍后重试")
    form=await request.form();file=form.get("file")
    if not file:raise HTTPException(400,"请选择图片")
    raw=await file.read(5*1024*1024+1)
    if len(raw)>5*1024*1024:raise HTTPException(413,"头像不能超过5MB")
    def store():
        try:
            with Image.open(io.BytesIO(raw)) as image:
                image.load();image.thumbnail((512,512));image=image.convert("RGBA")
                folder=DATA/"avatars"/uid;folder.mkdir(parents=True,exist_ok=True)
                name=secrets.token_hex(16)+".png";image.save(folder/name,format="PNG")
        except (UnidentifiedImageError,OSError,ValueError,Image.DecompressionBombError):raise HTTPException(400,"图片无法读取，请换一张图片")
        return f"/api/user/avatar/file/{uid}/{name}"
    url=await run_in_threadpool(store);change(session,"User",uid,{"image":url});session.commit();return {"ok":True,"publicUrl":url}


@router.get("/api/user/avatar/file/{uid}/{name}")
def avatar_file(uid:str,name:str,auth=Depends(current)):
    if auth["user"]["id"]!=uid or not re.fullmatch(r"[a-f0-9]+\.(png|jpg|jpeg|gif|webp)",name):raise HTTPException(404,"头像不存在")
    path=DATA/"avatars"/uid/name
    if not path.is_file():raise HTTPException(404,"头像不存在")
    return FileResponse(path)


def extract(raw,extension):
    with tempfile.TemporaryDirectory(prefix="learning-ocr-") as temporary:
        root=Path(temporary);source=root/("input."+extension);target=root/"output.txt";source.write_bytes(raw)
        script=Path(__file__).parent/"scripts"/("extract_pdf.py" if extension=="pdf" else "ocr_schedule.py")
        try:subprocess.run([sys.executable,str(script),str(source),str(target)],check=True,capture_output=True,timeout=90)
        except (subprocess.SubprocessError,OSError):raise ValueError("识别失败，请确认图片清晰、已安装OCR依赖")
        return target.read_text(encoding="utf-8")


@router.post("/api/schedule/import")
async def schedule_import(request:Request,auth=Depends(current)):
    uid=auth["user"]["id"]
    if not cache.rate_allowed("ocr:"+uid,3,60):raise HTTPException(429,"识别请求过多，请稍后重试")
    form=await request.form();files=form.getlist("files")+form.getlist("file")
    if not files or len(files)>12:raise HTTPException(400,"请选择1至12个课表文件")
    courses=[];texts=[];warnings=[];names=[]
    for file in files:
        name=getattr(file,"filename","") or "未命名文件";extension=name.lower().rsplit(".",1)[-1]
        if extension not in ("pdf","jpg","jpeg","png"):warnings.append(name+"：格式不支持");continue
        raw=await file.read(8*1024*1024+1)
        if len(raw)>8*1024*1024:warnings.append(name+"：文件超过8MB");continue
        try:
            text=await run_in_threadpool(extract,raw,extension);items=parse_text(text)
            if not items:warnings.append(name+"：没有识别出课程")
            courses.extend(items);names.append(name);texts.append(f"【{name}】\n{text[:12000]}")
        except ValueError as error:warnings.append(name+"："+str(error))
    if not courses:raise HTTPException(400,"；".join(warnings) or "没有识别出课程")
    return {"fileNames":names,"fileType":"multiple","courses":courses,"extractedText":"\n\n".join(texts),"warnings":warnings}
