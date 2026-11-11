"""Run with python backend/test_api.py. Uses an isolated temporary SQLite DB."""
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch

temp = tempfile.TemporaryDirectory()
os.environ["DATABASE_URL"] = "sqlite:///" + str(Path(temp.name)/"test.db").replace("\\", "/")
os.environ["STATIC_DIR"] = str(Path(temp.name)/"missing")
import main
from fastapi.testclient import TestClient
import httpx
from sqlalchemy import select


class WorkflowTests(unittest.TestCase):
    def setUp(self):
        main.Base.metadata.drop_all(main.engine)
        main.Base.metadata.create_all(main.engine)
        self.a, self.b = TestClient(main.app), TestClient(main.app)
        for client, name in [(self.a,"student_a"),(self.b,"student_b")]:
            response = client.post('/api/auth/register',json={'username':name,'password':'test-password-123'})
            self.assertEqual(response.status_code,201,response.text)

    def test_login_logout_and_source(self):
        self.assertEqual(TestClient(main.app).get('/api/tasks').status_code,401)
        self.assertEqual(self.a.get('/api/auth/me').json()['username'],'student_a')
        self.assertEqual(self.a.post('/api/tasks',headers={'Origin':'https://other.example'},json={'title':'bad'}).status_code,403)
        self.a.post('/api/auth/logout')
        self.assertEqual(self.a.get('/api/tasks').status_code,401)
        self.assertEqual(self.a.post('/api/auth/login',json={'username':'student_a','password':'wrong-password'}).status_code,401)
        result=self.a.post('/api/auth/login',json={'username':'student_a','password':'test-password-123'})
        self.assertEqual(result.status_code,200)
        self.assertIn('HttpOnly',result.headers['set-cookie'])

    def test_crud_and_user_isolation(self):
        for kind,data in [('courses',{'title':'数学','weekday':1,'start':'08:00','end':'09:30'}),('tasks',{'title':'作业','due':'2026-11-12'}),('notes',{'title':'笔记','content':'<script>alert(1)</script>'})]:
            created=self.a.post('/api/'+kind,json=data)
            self.assertEqual(created.status_code,201,created.text)
            key=created.json()['id']
            self.assertEqual(self.b.get('/api/'+kind).json(),[])
            self.assertEqual(self.b.put(f'/api/{kind}/{key}',json=data).status_code,404)
            self.assertEqual(self.b.delete(f'/api/{kind}/{key}').status_code,404)
            self.assertEqual(self.a.put(f'/api/{kind}/{key}',json={**data,'title':'已修改'}).status_code,200)
            self.assertEqual(self.a.delete(f'/api/{kind}/{key}').status_code,200)
        self.assertEqual(self.a.post('/api/courses',json={'title':'bad','weekday':1,'start':'10:00','end':'09:00'}).status_code,422)
        self.assertEqual(self.a.post('/api/tasks',json={'title':'bad','due':'2026-99-99'}).status_code,422)

    def test_focus_persistence_pause_and_stats(self):
        record=self.a.post('/api/focus',json={'subject':'数学'}).json()
        fid=record['id']
        self.assertEqual(self.a.post('/api/focus',json={}).status_code,409)
        self.assertEqual(self.b.post(f'/api/focus/{fid}',json={'action':'finish'}).status_code,404)
        with main.DB() as db:
            f=db.get(main.Focus,fid);f.tick-=120;f.started-=120;db.commit()
        paused=self.a.post(f'/api/focus/{fid}',json={'action':'pause'}).json()
        self.assertAlmostEqual(paused['elapsed'],120,delta=3)
        self.assertEqual(self.a.get('/api/focus').json()[0]['status'],'paused')
        # Repeated pause cannot count additional elapsed time.
        again=self.a.post(f'/api/focus/{fid}',json={'action':'pause'}).json()
        self.assertEqual(again['seconds'],paused['seconds'])
        self.a.post(f'/api/focus/{fid}',json={'action':'resume'})
        with main.DB() as db:
            f=db.get(main.Focus,fid);f.tick-=60;db.commit()
        ended=self.a.post(f'/api/focus/{fid}',json={'action':'finish'}).json()
        self.assertAlmostEqual(ended['seconds'],180,delta=3)
        self.assertEqual(self.a.post(f'/api/focus/{fid}',json={'action':'finish'}).json()['seconds'],ended['seconds'])
        self.assertAlmostEqual(self.a.get('/api/statistics').json()['today_minutes'],3,delta=.1)
        self.assertEqual(self.b.get('/api/statistics').json()['today_minutes'],0)
        self.assertEqual(self.a.post('/api/focus',json={}).status_code,201)

    def test_ai_configuration_error_and_success(self):
        with patch.dict(os.environ,{'AI_API_KEY':'','AI_MODEL':'','AI_BASE_URL':''}):
            self.assertEqual(self.a.post('/api/assistant/messages',json={'content':'你好'}).status_code,503)
        env={'AI_API_KEY':'local-test-key','AI_MODEL':'test-model','AI_BASE_URL':'https://model.example/v1'}
        with patch.dict(os.environ,env):
            with patch.object(main.httpx.AsyncClient,'post',new_callable=AsyncMock) as post:
                post.return_value=httpx.Response(200,json={'choices':[{'message':{'content':'先复习概念，再完成两道练习。'}}]},request=httpx.Request('POST','https://model.example/v1/chat/completions'))
                result=self.a.post('/api/assistant/messages',json={'content':'安排复习'})
                self.assertEqual(result.status_code,200,result.text)
                self.assertEqual(len(self.a.get('/api/assistant/messages').json()),2)
                self.assertEqual(self.b.get('/api/assistant/messages').json(),[])
                post.side_effect=httpx.ConnectError('offline')
                self.assertEqual(self.a.post('/api/assistant/messages',json={'content':'再问一次'}).status_code,502)
                self.assertEqual(len(self.a.get('/api/assistant/messages').json()),2)
        self.a.delete('/api/assistant/messages')
        self.assertEqual(self.a.get('/api/assistant/messages').json(),[])


if __name__=='__main__':
    try:
        unittest.main(verbosity=2)
    finally:
        main.engine.dispose()
        temp.cleanup()
