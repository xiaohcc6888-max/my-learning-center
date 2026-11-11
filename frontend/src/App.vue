<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
let sceneTransitionTimer;
const scene = ref(
  localStorage.getItem("learning-scene") === "cloud" ? "cloud" : "snow",
);
watch(
  scene,
  (value) => {
    document.documentElement.classList.add("scene-transition");
    clearTimeout(sceneTransitionTimer);
    sceneTransitionTimer = setTimeout(
      () => document.documentElement.classList.remove("scene-transition"),
      420,
    );
    document.documentElement.dataset.scene = value;
    localStorage.setItem("learning-scene", value);
    document.querySelector('meta[name="theme-color"]').content =
      value === "snow" ? "#0a1118" : "#13110f";
  },
  { immediate: true },
);
const navPaths = {
  today: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  courses:
    "M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z M7 3v4 M17 3v4 M3 11h18 M7 15h3 M14 15h3",
  tasks: "m3 6 2 2 4-4 M12 6h9 M3 13l2 2 4-4 M12 13h9 M3 20l2 2 4-4 M12 20h9",
  focus: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z M12 7v5l3 2",
  notes:
    "M12 5C9 3 5 3 2 4v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-3-1-7-1-10 1Z M12 5v15",
  statistics: "M4 3v18h17 M9 17v-5 M14 17V7 M19 17v-8",
  assistant:
    "M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2Z M7 9h10 M7 13h7",
};
const user = ref(null),
  cover = ref(!sessionStorage.getItem("entered")),
  ready = ref(false),
  registering = ref(false),
  busy = ref(false),
  error = ref(""),
  notice = ref(""),
  page = ref("today");
const credentials = ref({ username: "", password: "" });
const courses = ref([]),
  tasks = ref([]),
  notes = ref([]),
  focus = ref([]),
  stats = ref({
    days: [],
    subjects: [],
    tasks_total: 0,
    tasks_completed: 0,
    today_minutes: 0,
  });
const messages = ref([]),
  aiStatus = ref({ configured: false }),
  question = ref(""),
  includeContext = ref(false),
  chatBusy = ref(false),
  search = ref("");
const courseForm = ref(null),
  taskForm = ref(null),
  noteForm = ref(null),
  focusSubject = ref(""),
  focusTask = ref("");
const tick = ref(Date.now() / 1000),
  synced = ref(Date.now() / 1000),
  weekdays = ["一", "二", "三", "四", "五", "六", "日"];
const nav = [
  ["today", "今日学习"],
  ["courses", "我的课表"],
  ["tasks", "学习任务"],
  ["focus", "专注时间"],
  ["notes", "学习笔记"],
  ["statistics", "学习统计"],
  ["assistant", "AI 学习助手"],
];
const activeFocus = computed(() =>
  focus.value.find((x) => x.status !== "finished"),
);
const elapsed = computed(() =>
  Math.floor(
    activeFocus.value?.status === "running"
      ? Math.min(
          (activeFocus.value.seconds || 0) + 14400,
          (activeFocus.value.elapsed || 0) +
            Math.max(0, tick.value - synced.value),
        )
      : activeFocus.value?.elapsed || 0,
  ),
);
const timerText = computed(
  () =>
    `${String(Math.floor(elapsed.value / 3600)).padStart(2, "0")}:${String(Math.floor(elapsed.value / 60) % 60).padStart(2, "0")}:${String(elapsed.value % 60).padStart(2, "0")}`,
);
const dateText = computed(() =>
  new Intl.DateTimeFormat("zh-CN", {
    month: "long",
    day: "numeric",
    weekday: "long",
    timeZone: "Asia/Shanghai",
  }).format(new Date(tick.value * 1000)),
);
const todayDay = computed(
  () => new Date((tick.value + 8 * 3600) * 1000).getUTCDay() || 7,
);
const todayKey = computed(() =>
  new Date((tick.value + 8 * 3600) * 1000).toISOString().slice(0, 10),
);
const todayCourses = computed(() =>
  courses.value
    .filter((x) => x.weekday === todayDay.value)
    .sort((a, b) => a.start.localeCompare(b.start)),
);
watch(todayKey, () => {
  if (user.value) action(reload);
});
const pending = computed(() => tasks.value.filter((x) => !x.completed));
const filteredNotes = computed(() =>
  notes.value.filter((x) =>
    `${x.title} ${x.subject} ${x.content}`
      .toLowerCase()
      .includes(search.value.toLowerCase()),
  ),
);
const maxMinutes = computed(() =>
  Math.max(1, ...stats.value.days.map((x) => x.minutes)),
);
async function api(path, method = "GET", data) {
  const response = await fetch("/api" + path, {
    method,
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
  });
  let body;
  try {
    body = await response.json();
  } catch {
    body = { detail: "服务返回异常，请稍后重试" };
  }
  if (!response.ok) {
    if (response.status === 401 && user.value) {
      user.value = null;
      ready.value = true;
    }
    throw new Error(
      typeof body.detail === "string"
        ? body.detail
        : "输入内容不符合要求，请检查后重试",
    );
  }
  return body;
}
async function action(fn) {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  notice.value = "";
  try {
    await fn();
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
async function reload() {
  const values = await Promise.all(
    [
      "/courses",
      "/tasks",
      "/notes",
      "/focus",
      "/statistics",
      "/assistant/status",
      "/assistant/messages",
    ].map((x) => api(x)),
  );
  [
    courses.value,
    tasks.value,
    notes.value,
    focus.value,
    stats.value,
    aiStatus.value,
    messages.value,
  ] = values;
  synced.value = Date.now() / 1000;
}
async function authenticate() {
  await action(async () => {
    user.value = await api(
      "/auth/" + (registering.value ? "register" : "login"),
      "POST",
      credentials.value,
    );
    credentials.value.password = "";
    await reload();
  });
}
function enter() {
  cover.value = false;
  sessionStorage.setItem("entered", "1");
}
async function logout() {
  await action(async () => {
    await api("/auth/logout", "POST");
    user.value = null;
    courses.value = [];
    tasks.value = [];
    notes.value = [];
    focus.value = [];
    messages.value = [];
    courseForm.value = null;
    taskForm.value = null;
    noteForm.value = null;
    question.value = "";
    page.value = "today";
  });
}
function editCourse(c) {
  courseForm.value = c
    ? { ...c }
    : {
        title: "",
        weekday: 1,
        start: "08:00",
        end: "09:35",
        room: "",
        teacher: "",
      };
}
function editTask(t) {
  taskForm.value = t
    ? { ...t }
    : { title: "", subject: "", due: "", completed: false };
}
function editNote(n) {
  noteForm.value = n ? { ...n } : { title: "", subject: "", content: "" };
}
async function save(kind, value) {
  await action(async () => {
    const data = { ...value };
    await api(
      "/" + kind + (data.id ? "/" + data.id : ""),
      data.id ? "PUT" : "POST",
      data,
    );
    ({ courses: courseForm, tasks: taskForm, notes: noteForm })[kind].value =
      null;
    await reload();
    notice.value = "已保存";
  });
}
async function remove(kind, id) {
  if (!confirm("确定删除这条记录？此操作不能撤销。")) return;
  await action(async () => {
    await api("/" + kind + "/" + id, "DELETE");
    await reload();
    notice.value = "已删除";
  });
}
async function toggleTask(t) {
  await action(async () => {
    await api("/tasks/" + t.id, "PUT", { ...t, completed: !t.completed });
    await reload();
  });
}
async function startFocus() {
  await action(async () => {
    await api("/focus", "POST", {
      subject: focusSubject.value,
      task_id: focusTask.value ? Number(focusTask.value) : null,
    });
    await reload();
  });
}
async function focusAction(a) {
  await action(async () => {
    await api("/focus/" + activeFocus.value.id, "POST", { action: a });
    await reload();
    if (a === "finish") notice.value = "本次专注已保存到学习统计";
  });
}
async function sendQuestion() {
  if (chatBusy.value || !question.value.trim()) return;
  chatBusy.value = true;
  error.value = "";
  const content = question.value;
  try {
    await api("/assistant/messages", "POST", {
      content,
      include_context: includeContext.value,
    });
    question.value = "";
    messages.value = await api("/assistant/messages");
  } catch (e) {
    error.value = e.message;
  } finally {
    chatBusy.value = false;
  }
}
function taskFromAnswer(content) {
  page.value = "tasks";
  taskForm.value = {
    title:
      content
        .split(String.fromCharCode(10))
        .map((x) => x.trim())
        .find(Boolean)
        ?.slice(0, 160) || "新的学习任务",
    subject: "",
    due: "",
    completed: false,
  };
  notice.value = "请编辑并确认任务内容，保存后才会加入任务列表";
}
async function clearChat() {
  if (!confirm("清空本站保存的对话历史？")) return;
  await action(async () => {
    await api("/assistant/messages", "DELETE");
    messages.value = [];
  });
}
let interval;
onMounted(async () => {
  interval = setInterval(() => (tick.value = Date.now() / 1000), 1000);
  try {
    user.value = await api("/auth/me");
    await reload();
  } catch (e) {
    if (e.message !== "请先登录") error.value = e.message;
  } finally {
    ready.value = true;
  }
});
onUnmounted(() => clearInterval(interval));
</script>

<template>
  <div v-if="!cover" class="scenic-backdrop" aria-hidden="true"></div>
  <div v-if="!cover" class="theme-switcher" role="group" aria-label="界面主题">
    <button :aria-pressed="scene === 'snow'" @click="scene = 'snow'">
      雪境
    </button>
    <button :aria-pressed="scene === 'cloud'" @click="scene = 'cloud'">
      云端
    </button>
  </div>
  <section v-if="cover" class="cover">
    <iframe src="/campus/cover.html" title="杭师大行政楼动态封面"></iframe>
    <div class="cover-entry">
      <h1>我的学习中心</h1>
      <p>把今天的计划，变成看得见的积累。</p>
      <button class="primary" @click="enter">
        进入学习中心 <span aria-hidden="true">→</span></button
      ><small>随时进入，无需等待动画结束</small>
    </div>
  </section>
  <main v-else-if="!ready" class="loading" role="status">
    正在打开学习中心…
  </main>
  <main v-else-if="!user" class="auth-layout">
    <section class="auth-story">
      <a href="#" @click.prevent="cover = true">查看校园封面</a>
      <h1>学习，从今天<br />的一小步开始。</h1>
      <p>
        整理课程，安排任务，留下一次专注的记录。<br />这是属于你的学习工作台。
      </p>
      <div class="story-line">杭师大 · 我的学习中心</div>
    </section>
    <form class="auth-form" @submit.prevent="authenticate">
      <h2>{{ registering ? "创建你的账号" : "继续你的学习" }}</h2>
      <p class="muted">
        {{
          registering
            ? "注册后即可开始记录，账号之间的数据独立保存。"
            : "登录后，继续安排课程、任务与专注时间。"
        }}
      </p>
      <label
        >用户名<input
          v-model.trim="credentials.username"
          required
          minlength="2"
          maxlength="32"
          autocomplete="username"
          placeholder="2–32 位中文、字母、数字或下划线"
      /></label>
      <label
        >密码<input
          v-model="credentials.password"
          type="password"
          required
          minlength="8"
          maxlength="128"
          :autocomplete="registering ? 'new-password' : 'current-password'"
          placeholder="至少 8 位"
      /></label>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="primary" :disabled="busy">
        {{ busy ? "正在处理…" : registering ? "创建账号" : "登录" }}
      </button>
      <button
        type="button"
        class="text-button"
        @click="
          registering = !registering;
          error = '';
        "
      >
        {{ registering ? "已有账号？返回登录" : "第一次使用？创建账号" }}
      </button>
    </form>
  </main>
  <div v-else class="app-shell">
    <aside class="sidebar">
      <a class="brand" href="#" @click.prevent="page = 'today'"
        ><span class="brand-mark" aria-hidden="true">学</span
        ><span>我的学习中心<small>每天，向前一点。</small></span></a
      >
      <nav aria-label="学习功能">
        <button
          v-for="[id, label] in nav"
          :key="id"
          :class="{ selected: page === id }"
          :aria-current="page === id ? 'page' : undefined"
          @click="
            page = id;
            error = '';
            notice = '';
          "
        >
          <svg
            class="nav-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path :d="navPaths[id]" />
          </svg>
          {{ label
          }}<span
            v-if="id === 'focus' && activeFocus"
            class="live-dot"
            aria-label="有未结束的专注"
          ></span>
        </button>
      </nav>
      <div class="sidebar-bottom">
        <button @click="cover = true">校园封面</button>
        <div class="account">
          <span>{{ user.username }}</span><button
            :disabled="busy || chatBusy"
            @click="logout"
          >
            退出
          </button>
        </div>
      </div>
    </aside>
    <main class="workspace">
      <header class="page-header">
        <div>
          <p class="date">{{ dateText }}</p>
          <h1>{{ nav.find((x) => x[0] === page)?.[1] }}</h1>
        </div>
        <span class="header-note">让学习有迹可循</span>
      </header>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <p v-if="notice" class="notice" role="status">{{ notice }}</p>
      <template v-if="page === 'today'">
        <section class="welcome">
          <div class="welcome-copy">
            <h2>{{ user.username }}，今天想完成什么？</h2>
            <p>从一项小任务开始，把注意力留给真正重要的事。</p>
            <button class="primary" @click="page = 'focus'">
              {{ activeFocus ? "继续这次专注" : "开始一段专注" }}
            </button>
            <div class="welcome-meta">
              <span>{{ todayCourses.length }} 门今日课程</span
              ><span>{{ pending.length }} 项待完成</span>
            </div>
          </div>
          <div class="campus-scene">
            <span class="scene-word">{{
              scene === "snow" ? "雪境" : "云端"
            }}</span><span>{{
              scene === "snow"
                ? "把纷扰留在外面。"
                : "留一点安静，给今天的自己。"
            }}</span
            ><span class="scene-caption">我的学习空间</span>
          </div>
        </section>
        <div class="today-columns">
          <section>
            <div class="section-heading">
              <h2>今日课程</h2>
              <button class="text-button" @click="page = 'courses'">
                完整课表 →
              </button>
            </div>
            <p v-if="!todayCourses.length" class="empty">
              今天还没有安排课程。可以添加课程，或留一点时间自主学习。
            </p>
            <article class="course-row" v-for="c in todayCourses" :key="c.id">
              <time
                >{{ c.start }}<small>{{ c.end }}</small></time
              >
              <div>
                <h3>{{ c.title }}</h3>
                <p>
                  {{ c.room || "未填写教室"
                  }}<span v-if="c.teacher"> · {{ c.teacher }}</span>
                </p>
              </div>
            </article>
          </section>
          <section>
            <div class="section-heading">
              <h2>待完成</h2>
              <button
                class="text-button"
                @click="
                  page = 'tasks';
                  editTask();
                "
              >
                添加任务 +
              </button>
            </div>
            <p v-if="!pending.length" class="empty">
              暂时没有待办。添加一项今天想完成的任务吧。
            </p>
            <div class="task-row" v-for="t in pending.slice(0, 5)" :key="t.id">
              <input
                type="checkbox"
                :aria-label="'完成任务：' + t.title"
                :checked="t.completed"
                :disabled="busy"
                @change="toggleTask(t)"
              />
              <div>
                <strong>{{ t.title }}</strong><small
                  >{{ t.subject || "未分类"
                  }}{{ t.due ? " · " + t.due + " 截止" : "" }}</small
                >
              </div>
            </div>
          </section>
        </div>
        <section class="daily-summary">
          <span
            >今日已记录专注
            <strong>{{ stats.today_minutes }} 分钟</strong></span
          ><span
            >已完成任务
            <strong
              >{{ stats.tasks_completed }} / {{ stats.tasks_total }}</strong
            ></span
          ><button class="text-button" @click="page = 'statistics'">
            查看统计 →
          </button>
        </section>
      </template>
      <template v-if="page === 'courses'">
        <div class="toolbar">
          <p>按每周固定时间安排课程。</p>
          <button class="primary" @click="editCourse()">添加课程</button>
        </div>
        <form
          v-if="courseForm"
          class="editor"
          @submit.prevent="save('courses', courseForm)"
        >
          <h2>{{ courseForm.id ? "编辑课程" : "添加课程" }}</h2>
          <div class="form-grid">
            <label
              >课程名称<input
                v-model.trim="courseForm.title"
                required
                maxlength="80" /></label
            ><label
              >星期<select v-model.number="courseForm.weekday">
                <option v-for="(w, i) in weekdays" :value="i + 1">
                  星期{{ w }}
                </option>
              </select></label
            ><label
              >开始时间<input
                type="time"
                v-model="courseForm.start"
                required /></label
            ><label
              >结束时间<input
                type="time"
                v-model="courseForm.end"
                required /></label
            ><label
              >教室<input
                v-model.trim="courseForm.room"
                maxlength="80" /></label
            ><label
              >教师<input v-model.trim="courseForm.teacher" maxlength="40"
            /></label>
          </div>
          <div class="form-actions">
            <button class="primary" :disabled="busy">保存课程</button
            ><button type="button" @click="courseForm = null">取消</button>
          </div>
        </form>
        <div class="week-grid">
          <section
            v-for="(w, i) in weekdays"
            :key="w"
            :class="{ isToday: i + 1 === todayDay }"
          >
            <h2>星期{{ w }}<small v-if="i + 1 === todayDay">今天</small></h2>
            <p v-if="!courses.some((c) => c.weekday === i + 1)" class="muted">
              暂无课程
            </p>
            <article
              class="week-course"
              v-for="c in courses
                .filter((c) => c.weekday === i + 1)
                .sort((a, b) => a.start.localeCompare(b.start))"
              :key="c.id"
            >
              <time>{{ c.start }}–{{ c.end }}</time>
              <h3>{{ c.title }}</h3>
              <p>{{ c.room || "教室待定" }}</p>
              <p v-if="c.teacher">{{ c.teacher }}</p>
              <div class="row-actions">
                <button @click="editCourse(c)">编辑</button
                ><button :disabled="busy" @click="remove('courses', c.id)">
                  删除
                </button>
              </div>
            </article>
          </section>
        </div>
      </template>
      <template v-if="page === 'tasks'">
        <div class="toolbar">
          <p>{{ pending.length }} 项待完成，按自己的节奏推进。</p>
          <button class="primary" @click="editTask()">添加任务</button>
        </div>
        <form
          v-if="taskForm"
          class="editor"
          @submit.prevent="save('tasks', taskForm)"
        >
          <h2>{{ taskForm.id ? "编辑任务" : "添加任务" }}</h2>
          <label
            >任务内容<input
              v-model.trim="taskForm.title"
              required
              maxlength="160"
          /></label>
          <div class="form-grid">
            <label
              >所属课程 / 学科<input
                v-model.trim="taskForm.subject"
                maxlength="80"
                list="subjects" /></label
            ><label
              >截止日期（可选）<input v-model="taskForm.due" type="date"
            /></label>
          </div>
          <div class="form-actions">
            <button class="primary" :disabled="busy">保存任务</button
            ><button type="button" @click="taskForm = null">取消</button>
          </div>
        </form>
        <p v-if="!tasks.length" class="empty large">
          还没有任务。把下一步要做的事写下来。
        </p>
        <div
          v-for="t in tasks"
          :key="t.id"
          class="task-row"
          :class="{ completed: t.completed }"
        >
          <input
            type="checkbox"
            :checked="t.completed"
            :disabled="busy"
            :aria-label="'切换完成状态：' + t.title"
            @change="toggleTask(t)"
          />
          <div class="grow">
            <strong>{{ t.title }}</strong><small
              >{{ t.subject || "未分类"
              }}{{ t.due ? " · " + t.due + " 截止" : "" }}</small
            >
          </div>
          <div class="row-actions">
            <button @click="editTask(t)">编辑</button
            ><button :disabled="busy" @click="remove('tasks', t.id)">
              删除
            </button>
          </div>
        </div>
      </template>
      <template v-if="page === 'focus'">
        <section class="focus-stage">
          <p>
            {{
              activeFocus
                ? activeFocus.status === "paused"
                  ? "已暂停，休息一下"
                  : "专注进行中"
                : "给自己一段不被打扰的时间"
            }}
          </p>
          <div class="timer" aria-label="专注计时">{{ timerText }}</div>
          <template v-if="!activeFocus"
            ><div class="focus-fields">
              <label
                >这次学习什么？<input
                  v-model.trim="focusSubject"
                  maxlength="80"
                  list="subjects"
                  placeholder="例如：高等数学" /></label
              ><label
                >关联任务（可选）<select v-model="focusTask">
                  <option value="">不关联任务</option>
                  <option v-for="t in pending" :value="t.id">
                    {{ t.title }}
                  </option>
                </select></label
              >
            </div>
            <button class="primary" :disabled="busy" @click="startFocus">
              开始专注
            </button></template
          ><template v-else
            ><h2>{{ activeFocus.subject || "自主学习" }}</h2>
            <div class="focus-actions">
              <button
                class="primary"
                :disabled="busy"
                @click="
                  focusAction(
                    activeFocus.status === 'paused' ? 'resume' : 'pause',
                  )
                "
              >
                {{
                  activeFocus.status === "paused" ? "继续专注" : "暂停"
                }}</button><button
                :disabled="busy"
                @click="focusAction('finish')"
              >
                结束并保存
              </button>
            </div></template
          ><small>刷新后可继续 · 暂停不计时 · 单次连续计时最多 4 小时</small>
        </section>
        <h2 class="spaced">最近的专注</h2>
        <p v-if="!focus.some((x) => x.status === 'finished')" class="empty">
          完成一次专注后，记录会出现在这里。
        </p>
        <div
          class="record-row"
          v-for="f in focus.filter((x) => x.status === 'finished').slice(0, 15)"
          :key="f.id"
        >
          <span>{{ f.subject || "自主学习" }}</span><time>{{
            new Date(f.started * 1000).toLocaleString("zh-CN")
          }}</time
          ><strong>{{ (f.seconds / 60).toFixed(1) }} 分钟</strong>
        </div>
      </template>
      <template v-if="page === 'notes'">
        <div class="toolbar">
          <label class="search"
            ><span class="sr-only">搜索笔记</span
            ><input
              v-model="search"
              placeholder="搜索标题、课程或正文" /></label
          ><button class="primary" @click="editNote()">新建笔记</button>
        </div>
        <form
          v-if="noteForm"
          class="editor"
          @submit.prevent="save('notes', noteForm)"
        >
          <h2>{{ noteForm.id ? "编辑笔记" : "新建笔记" }}</h2>
          <div class="form-grid">
            <label
              >标题<input
                v-model.trim="noteForm.title"
                required
                maxlength="160" /></label
            ><label
              >所属课程<input
                v-model.trim="noteForm.subject"
                maxlength="80"
                list="subjects"
            /></label>
          </div>
          <label
            >笔记正文<textarea
              v-model="noteForm.content"
              rows="14"
              maxlength="100000"
              placeholder="写下理解、疑问和下次复习的重点…"
            ></textarea>
          </label>
          <div class="form-actions">
            <button class="primary" :disabled="busy">保存笔记</button
            ><button type="button" @click="noteForm = null">取消</button>
          </div>
        </form>
        <p v-if="!filteredNotes.length" class="empty large">
          {{
            search
              ? "没有找到匹配的笔记。"
              : "还没有笔记，记录下今天的新理解吧。"
          }}
        </p>
        <article v-for="n in filteredNotes" :key="n.id" class="note-preview">
          <div class="section-heading">
            <h2>{{ n.title }}</h2>
            <div class="row-actions">
              <button @click="editNote(n)">编辑</button
              ><button :disabled="busy" @click="remove('notes', n.id)">
                删除
              </button>
            </div>
          </div>
          <small
            >{{ n.subject || "未分类" }} ·
            {{ new Date(n.updated * 1000).toLocaleDateString("zh-CN") }}</small
          >
          <p>
            {{ n.content.slice(0, 500) || "这篇笔记还没有正文。"
            }}{{ n.content.length > 500 ? "…" : "" }}
          </p>
        </article>
      </template>
      <template v-if="page === 'statistics'">
        <section class="statistics-intro">
          <h2>每一段投入，都有记录。</h2>
          <p>统计仅计算已结束并保存的专注，按北京时间归入每天。</p>
          <p>
            任务完成情况：<strong
              >{{ stats.tasks_completed }} / {{ stats.tasks_total }}</strong
            >
          </p>
        </section>
        <h2 class="spaced">最近七天的专注</h2>
        <div
          class="bar-chart"
          role="img"
          :aria-label="
            stats.days.map((d) => d.date + '：' + d.minutes + '分钟').join('，')
          "
        >
          <div v-for="d in stats.days" :key="d.date" class="bar-column">
            <strong>{{ d.minutes }}</strong>
            <div class="bar-track">
              <div
                :style="{ height: (d.minutes / maxMinutes) * 100 + '%' }"
              ></div>
            </div>
            <span>{{ d.date.slice(5) }}</span>
          </div>
        </div>
        <p class="muted">单位：分钟；当天可能仍有尚未结束的专注。</p>
        <h2 class="spaced">按学科累计</h2>
        <p v-if="!stats.subjects.length" class="empty">
          还没有已完成的专注记录。
        </p>
        <div class="record-row" v-for="s in stats.subjects" :key="s.name">
          <span>{{ s.name }}</span><strong>{{ s.minutes }} 分钟</strong>
        </div>
      </template>
      <template v-if="page === 'assistant'">
        <div class="toolbar">
          <p>
            {{
              aiStatus.configured
                ? "当前模型：" + aiStatus.model
                : "模型尚未配置"
            }}
          </p>
          <button
            :disabled="busy || chatBusy || !messages.length"
            @click="clearChat"
          >
            清空对话
          </button>
        </div>
        <aside v-if="!aiStatus.configured" class="configuration">
          <h2>连接你的 AI 模型</h2>
          <p>
            在项目本机的 .env 中填写 AI_BASE_URL、AI_MODEL 和
            AI_API_KEY，再重启应用。密钥由服务器保管，不会发送到浏览器。
          </p>
          <p>
            支持提供 Chat Completions 接口的模型服务。配置前不会产生模型调用。
          </p>
        </aside>
        <div class="conversation" aria-live="polite">
          <div v-if="!messages.length" class="chat-empty">
            <h2>把疑问说清楚，一起找到下一步。</h2>
            <p>可以解释一道题、梳理复习思路，或根据待办安排今天的学习。</p>
            <div class="suggestions">
              <button
                @click="
                  question = '请帮我把一个大作业拆分成可以逐步完成的任务。'
                "
              >
                拆解学习任务</button
              ><button
                @click="question = '请教我如何用主动回忆法复习一门课程。'"
              >
                寻找复习方法
              </button>
            </div>
          </div>
          <article
            v-for="m in messages"
            :key="m.id"
            class="message"
            :class="m.role"
          >
            <strong>{{ m.role === "user" ? "你" : "学习助手" }}</strong>
            <p>{{ m.content }}</p>
            <button
              v-if="m.role === 'assistant'"
              class="text-button"
              @click="taskFromAnswer(m.content)"
            >
              据此创建任务 →
            </button>
          </article>
          <p v-if="chatBusy" class="muted" role="status">
            正在思考，模型响应可能需要一点时间…
          </p>
        </div>
        <form class="chat-composer" @submit.prevent="sendQuestion">
          <label
            ><span class="sr-only">向学习助手提问</span
            ><textarea
              v-model="question"
              rows="3"
              maxlength="6000"
              placeholder="写下你想解决的学习问题…"
              :disabled="chatBusy"
            ></textarea>
          </label>
          <div class="composer-actions">
            <label class="checkbox-label"
              ><input
                type="checkbox"
                v-model="includeContext"
              />附带我的未完成任务（会发送给模型服务）</label
            ><button
              class="primary"
              :disabled="chatBusy || !aiStatus.configured || !question.trim()"
            >
              {{ chatBusy ? "回答中…" : "发送问题" }}
            </button>
          </div>
          <small
            >AI 回答可能有误，请核对重要知识；生成的任务需由你确认保存。</small
          >
        </form>
      </template>
      <datalist id="subjects">
        <option
          v-for="name in [...new Set(courses.map((c) => c.title))]"
          :value="name"
        ></option>
      </datalist>
    </main>
  </div>
</template>
