"""Isolated contract tests; never drops or writes the configured production database."""
import os
import tempfile
import unittest
import uuid
from pathlib import Path
from unittest.mock import patch

temp=tempfile.TemporaryDirectory()
os.environ["DATABASE_URL"]="sqlite:///"+str(Path(temp.name)/"test.db").replace("\\","/")
import main
from database import engine
from fastapi.testclient import TestClient
from cache import UserCache
from schedule_parser import parse_text


class MigrationTests(unittest.TestCase):
    def setUp(self):
        self.limit=patch.object(main.cache,"rate_allowed",return_value=True);self.limit.start()
        self.a=TestClient(main.app);self.b=TestClient(main.app)
        self.name="u"+uuid.uuid4().hex[:14]
        for c,n in [(self.a,self.name),(self.b,self.name+"b")]:
            r=c.post('/api/auth/sign-up/email',json={'username':n,'password':'test-password-123'})
            self.assertEqual(r.status_code,200,r.text)

    def tearDown(self):self.limit.stop()

    def test_auth_compatible_and_isolated(self):
        self.assertEqual(TestClient(main.app).get('/api/schedule').status_code,401)
        me=self.a.get('/api/auth/get-session').json()
        self.assertEqual(me['user']['username'],self.name)
        self.assertNotIn('password',me['user'])
        token=me['session']['token']
        bearer=TestClient(main.app)
        self.assertEqual(bearer.get('/api/schedule',headers={'Authorization':'Bearer '+token}).status_code,200)
        self.a.post('/api/auth/sign-out')
        self.assertIsNone(self.a.get('/api/auth/get-session').json())
        self.assertEqual(bearer.get('/api/schedule',headers={'Authorization':'Bearer '+token}).status_code,401)
        self.assertEqual(self.a.post('/api/auth/sign-in/username',json={'username':self.name,'password':'test-password-123'}).status_code,200)

    def test_schedule_cache_invalidation_and_ownership(self):
        self.assertEqual(self.a.get('/api/schedule').json()['courses'],[])
        data={'weekday':1,'courseName':'高等数学','period':'第1-2节','startTime':'08:05','endTime':'09:35'}
        r=self.a.post('/api/schedule',json=data);self.assertEqual(r.status_code,201,r.text)
        key=r.json()['course']['id']
        self.assertEqual(len(self.a.get('/api/schedule').json()['courses']),1)
        self.assertEqual(self.b.get('/api/schedule').json()['courses'],[])
        self.assertEqual(self.b.delete('/api/schedule/'+key).status_code,404)
        self.assertEqual(self.a.delete('/api/schedule/'+key).status_code,200)
        self.assertEqual(self.a.get('/api/schedule').json()['courses'],[])

    def test_plan_document_and_tasks(self):
        self.a.get('/api/plans')
        r=self.a.post('/api/plans',json={'name':'复习计划','document':'# 复习\n## 任务安排\n- [ ] 理解极限\n- [x] 完成例题\n'})
        self.assertEqual(r.status_code,201,r.text);key=r.json()['plan']['id']
        tasks=self.a.get(f'/api/plans/{key}/tasks').json()['tasks']
        self.assertEqual(len(tasks),2)
        self.assertEqual(len(self.a.get('/api/plans').json()['plans']),1)
        self.assertEqual(self.b.get('/api/plans/'+key).status_code,404)
        task=next(t for t in tasks if t['title']=='理解极限')
        self.assertEqual(self.a.patch(f'/api/plans/{key}/tasks',json={'taskId':task['id'],'status':'done'}).status_code,200)
        self.assertEqual(self.a.get('/api/plans').json()['plans'][0]['completedTasks'],2)
        document=self.a.get('/api/plans/'+key).json()['document']
        self.assertIn('- [x] 理解极限',document)
        self.assertEqual(self.a.patch('/api/plans/'+key,json={'document':document+'\n## 学习笔记\n追加笔记\n'}).status_code,200)
        self.assertEqual(self.a.get('/api/plans').json()['plans'][0]['completedTasks'],2)
        self.assertEqual(self.a.patch(f'/api/plans/{key}/tasks',json={'taskId':task['id'],'title':'理解连续性','status':'pending'}).status_code,200)
        document=self.a.get('/api/plans/'+key).json()['document']
        self.assertIn('- [ ] 理解连续性',document)
        self.assertFalse(self.a.get(f'/api/plans/{key}/tasks').json()['stale'])
        self.assertEqual(self.b.patch('/api/plans/'+key,json={'name':'wrong'}).status_code,404)
        self.assertEqual(self.a.delete('/api/plans/'+key).status_code,200)

    def test_documents_todos_focus(self):
        doc=self.a.post('/api/documents',json={'title':'学习记录','content':'正文'}).json()['document']
        self.assertEqual(self.b.patch('/api/documents/'+doc['id'],json={'content':'wrong'}).status_code,404)
        self.assertEqual(self.a.patch('/api/documents/'+doc['id'],json={'content':'更新正文'}).status_code,200)
        self.assertEqual(self.a.get('/api/documents/'+doc['id']).json()['document']['content'],'更新正文')
        todo=self.a.post('/api/todos',json={'title':'练习'}).json()['todo']
        self.assertEqual(self.a.patch('/api/todos/'+todo['id'],json={'completed':True}).json()['todo']['completed'],True)
        data={'sessionId':'focus-'+uuid.uuid4().hex,'durationMinutes':25}
        first=self.a.post('/api/focus/sessions',json=data);self.assertEqual(first.status_code,200,first.text)
        second=self.a.post('/api/focus/sessions',json=data)
        self.assertTrue(second.json()['duplicate'])
        self.assertEqual(len(self.a.get('/api/views/statistics').json()['focusRecords']),1)
        self.assertEqual(self.a.post('/api/ai',json={'messages':[]}).status_code,503)


class CacheTests(unittest.TestCase):
    def test_redis_isolation_invalidation_and_shared_limit(self):
        if not os.getenv('REDIS_URL'):self.skipTest('Run in backend container for real Redis checks')
        c=UserCache();other=UserCache();uid=uuid.uuid4().hex;calls=[]
        def load():calls.append(1);return {'value':len(calls)}
        self.assertEqual(c.read(uid,'x',load),{'value':1})
        self.assertEqual(other.read(uid,'x',load),{'value':1})
        self.assertEqual(c.read(uid+'other','x',load),{'value':2})
        c.invalidate(uid)
        self.assertEqual(other.read(uid,'x',load),{'value':3})
        scope=uuid.uuid4().hex
        self.assertTrue(c.rate_allowed(scope,2));self.assertTrue(other.rate_allowed(scope,2));self.assertFalse(c.rate_allowed(scope,2))

    def test_redis_down_falls_back(self):
        c=UserCache('redis://127.0.0.1:1/0')
        self.assertEqual(c.read('u','x',lambda:{'database':'ok'}),{'database':'ok'})

    def test_timetable_text(self):
        rows=parse_text('星期一\n第1-2节\n高等数学\n教师：张老师\n场地：201')
        self.assertEqual(len(rows),1)
        self.assertEqual(rows[0]['courseName'],'高等数学')
        self.assertEqual(rows[0]['startTime'],'08:05')


if __name__=='__main__':
    try:unittest.main(verbosity=2)
    finally:engine.dispose();temp.cleanup()
