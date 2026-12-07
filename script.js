function load(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || [];
  } catch (error) {
    return [];
  }
}

let entries = load("entries");     // { id, date, text, projectId?, reviewed? }
let nextUp = load("nextUp");       // { id, text, done }
let projects = load("projects");   // { id, name, description, status, tasks: [{ id, text, done }] }

function save() {
  localStorage.setItem("entries", JSON.stringify(entries));
  localStorage.setItem("nextUp", JSON.stringify(nextUp));
  localStorage.setItem("projects", JSON.stringify(projects));
}


// ---------- 2. SMALL HELPERS ----------

// One rule for dates across the whole app: YYYY-MM-DD in LOCAL time.
const formatDate = (d) => d.toLocaleDateString("en-CA");

// A Date object for "n days ago" (daysAgo(0) is today).
function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

// Makes an element with optional text and class. Saves typing.
function make(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;   // textContent = safe, never runs user input as HTML
  if (className) node.className = className;
  return node;
}

// Lets the Enter key do the same as clicking the Add button.
function onEnter(inputEl, action) {
  inputEl.addEventListener("keydown", function (event) {
    if (event.key === "Enter") action();
  });
}


// ---------- 3. TODAY: streak, week strip, entries, revisit ----------

function calculateStreak() {
  const dates = new Set(entries.map((e) => e.date));

  // If you haven't logged today yet, the streak is still alive: count from yesterday.
  let offset = dates.has(formatDate(new Date())) ? 0 : 1;
  let count = 0;

  while (dates.has(formatDate(daysAgo(offset)))) {
    count++;
    offset++;
  }
  return count;
}

function renderStreak() {
  document.getElementById("streak").textContent = calculateStreak() + " day streak";
}

function renderWeek() {
  const week = document.getElementById("week");
  week.innerHTML = "";

  const dates = new Set(entries.map((e) => e.date));

  for (let i = 6; i >= 0; i--) {          // 6 days ago ... today
    const day = make("div", "", "day");
    const dot = make("div", "", "dot");
    const d = daysAgo(i);

    if (dates.has(formatDate(d))) {
      dot.classList.add("on");             // logged that day
    } else if (i === 0) {
      dot.classList.add("today");          // today, not logged yet
    }

    const letter = d.toLocaleDateString("en-US", { weekday: "narrow" });
    day.append(dot, make("span", i === 0 ? "Today" : letter));
    week.appendChild(day);
  }
}

function renderProjectOptions() {
  const select = document.getElementById("entry-project");
  const current = select.value;            // remember what was chosen
  select.innerHTML = "";

  const none = make("option", "No project");
  none.value = "";
  select.appendChild(none);

  projects.forEach(function (p) {
    const opt = make("option", p.name);
    opt.value = p.id;
    select.appendChild(opt);
  });

  if (projects.some((p) => String(p.id) === current)) {
    select.value = current;
  }
}

function renderEntries() {
  const list = document.getElementById("entries");
  list.innerHTML = "";

  // slice() first: reverse() changes the array it is called on.
  entries.slice().reverse().slice(0, 5).forEach(function (item) {
    const li = document.createElement("li");
    li.append(make("span", item.date, "entry-date"), make("span", item.text));

    const project = projects.find((p) => p.id === item.projectId);
    if (project) li.append(make("span", project.name, "tag"));

    const del = make("button", "Delete", "btn btn-ghost btn-small push-right");
    del.setAttribute("aria-label", "Delete entry: " + item.text);
    del.addEventListener("click", function () {
      entries = entries.filter((e) => e.id !== item.id);
      save();
      renderToday();
    });

    li.appendChild(del);
    list.appendChild(li);
  });
}

// Revisit: the oldest entry that is at least 3 days old and not reviewed yet.
// Dates are YYYY-MM-DD strings, so comparing them as text also sorts them by date.
function findRevisit() {
  const cutoff = formatDate(daysAgo(3));
  return entries.find((e) => e.date <= cutoff && !e.reviewed);
}

function renderRevisit() {
  const card = document.getElementById("revisit");
  const item = findRevisit();

  if (!item) {
    card.hidden = true;
    return;
  }
  card.hidden = false;
  document.getElementById("revisit-when").textContent = "You learned this on " + item.date;
  document.getElementById("revisit-text").textContent = item.text;
}

function resolveRevisit(answer) {
  const item = findRevisit();
  if (!item) return;

  item.reviewed = answer;                  // "clear" or "refresh"
  if (answer === "refresh") {
    nextUp.push({ id: Date.now(), text: "Review: " + item.text, done: false });
  }
  save();
  renderToday();
  renderNextUp();
}

function renderToday() {
  renderStreak();
  renderWeek();
  renderProjectOptions();
  renderEntries();
  renderRevisit();
}

function addEntry() {
  const input = document.getElementById("entry-input");
  const text = input.value.trim();
  if (text === "") return;

  const entry = { id: Date.now(), date: formatDate(new Date()), text: text };

  const projectValue = document.getElementById("entry-project").value;
  if (projectValue !== "") entry.projectId = Number(projectValue);

  entries.push(entry);
  save();
  input.value = "";
  renderToday();
}

document.getElementById("add-btn").addEventListener("click", addEntry);
onEnter(document.getElementById("entry-input"), addEntry);
document.getElementById("revisit-clear").addEventListener("click", () => resolveRevisit("clear"));
document.getElementById("revisit-refresh").addEventListener("click", () => resolveRevisit("refresh"));


// ---------- 4. NEXT UP ----------

function renderNextUp() {
  const list = document.getElementById("nextup-list");
  list.innerHTML = "";

  const left = nextUp.filter((i) => !i.done).length;
  document.getElementById("nextup-left").textContent = left + " left";

  nextUp.forEach(function (item) {
    const li = document.createElement("li");

    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = item.done;                       // data -> screen
    box.setAttribute("aria-label", "Done: " + item.text);
    box.addEventListener("change", function () {
      item.done = box.checked;                     // screen -> data
      save();
      renderNextUp();
    });

    const label = make("span", item.text);
    if (item.done) label.classList.add("done-text");

    const del = make("button", "Delete", "btn btn-ghost btn-small push-right");
    del.setAttribute("aria-label", "Delete: " + item.text);
    del.addEventListener("click", function () {
      nextUp = nextUp.filter((i) => i.id !== item.id);
      save();
      renderNextUp();
    });

    li.append(box, label, del);
    list.appendChild(li);
  });
}

function addNextUp() {
  const input = document.getElementById("nextup-input");
  const text = input.value.trim();
  if (text === "") return;

  nextUp.push({ id: Date.now(), text: text, done: false });
  save();
  input.value = "";
  renderNextUp();
}

document.getElementById("nextup-btn").addEventListener("click", addNextUp);
onEnter(document.getElementById("nextup-input"), addNextUp);


// ---------- 5. PROJECTS ----------

const STATUSES = ["In Progress", "Paused", "Done"];

// A project change can affect the Today card too (project dropdown and tags).
function projectsChanged() {
  save();
  renderProjects();
  renderToday();
}

function renderProjects() {
  const list = document.getElementById("project-list");
  list.innerHTML = "";

  projects.forEach(function (p) {
    // class "in-progress" / "paused" / "done" drives the colours in CSS
    const card = make("div", "", "project " + p.status.replace(" ", "-").toLowerCase());

    // --- header: name + status dropdown ---
    const head = make("div", "", "project-head");
    const status = document.createElement("select");
    status.setAttribute("aria-label", "Status of " + p.name);
    STATUSES.forEach(function (s) {
      const opt = make("option", s);
      opt.value = s;
      status.appendChild(opt);
    });
    status.value = p.status;
    status.addEventListener("change", function () {
      p.status = status.value;
      projectsChanged();
    });
    head.append(make("h4", p.name), status);

    // --- progress: calculated, never stored ---
    const total = p.tasks.length;
    const doneCount = p.tasks.filter((t) => t.done).length;
    const percent = total === 0 ? 0 : Math.round((doneCount / total) * 100);

    const bar = make("div", "", "bar");
    const fill = make("div", "", "bar-fill");
    fill.style.width = percent + "%";
    bar.appendChild(fill);

    const summary = make("p", doneCount + " of " + total + " tasks · " + percent + "%", "muted");

    // --- tasks ---
    const taskList = make("ul", "", "tasks");
    p.tasks.forEach(function (t) {
      const li = document.createElement("li");

      const box = document.createElement("input");
      box.type = "checkbox";
      box.checked = t.done;
      box.setAttribute("aria-label", "Done: " + t.text);
      box.addEventListener("change", function () {
        t.done = box.checked;
        projectsChanged();
      });

      const label = make("span", t.text);
      if (t.done) label.classList.add("done-text");

      const delTask = make("button", "×", "btn btn-ghost btn-small push-right");
      delTask.setAttribute("aria-label", "Delete task: " + t.text);
      delTask.addEventListener("click", function () {
        p.tasks = p.tasks.filter((x) => x.id !== t.id);
        projectsChanged();
      });

      li.append(box, label, delTask);
      taskList.appendChild(li);
    });

    // --- add a task ---
    const addRow = make("div", "", "add-row");
    const taskInput = document.createElement("input");
    taskInput.type = "text";
    taskInput.placeholder = "Add a task";
    taskInput.setAttribute("aria-label", "New task for " + p.name);

    const taskBtn = make("button", "Add task", "btn btn-small");
    function addTask() {
      const text = taskInput.value.trim();
      if (text === "") return;
      p.tasks.push({ id: Date.now(), text: text, done: false });
      projectsChanged();
    }
    taskBtn.addEventListener("click", addTask);
    onEnter(taskInput, addTask);
    addRow.append(taskInput, taskBtn);

    // --- delete the project ---
    const del = make("button", "Delete project", "btn btn-ghost btn-small");
    del.addEventListener("click", function () {
      if (!confirm("Delete this project and its tasks?")) return;
      projects = projects.filter((x) => x.id !== p.id);
      projectsChanged();
    });

    card.append(head, make("p", p.description, "muted"), bar, summary, taskList, addRow, del);
    list.appendChild(card);
  });
}

function addProject() {
  const nameInput = document.getElementById("project-name");
  const descInput = document.getElementById("project-desc");
  const name = nameInput.value.trim();
  if (name === "") return;

  projects.push({
    id: Date.now(),
    name: name,
    description: descInput.value.trim(),
    status: "In Progress",
    tasks: []
  });
  nameInput.value = "";
  descInput.value = "";
  projectsChanged();
}

document.getElementById("project-btn").addEventListener("click", addProject);
onEnter(document.getElementById("project-name"), addProject);
onEnter(document.getElementById("project-desc"), addProject);


// ---------- 6. START ----------

renderToday();
renderNextUp();
renderProjects();