const $ = id => document.getElementById(id);
const storageKey = 'jarvis.workspace.v1';
const page = {closed: false, agent: null, task: null, model: null, initialAgent: ''};
const initial = () => workspace({version: 1, team: BASE.team, tasks: []});
let state = initial(), lastSaved = null, protectedSave = false, timer;
function warning(text) {
  $('warning').textContent = text;
  $('warning').hidden = !text;
}
function load() {
  try {
    lastSaved = localStorage.getItem(storageKey);
    if (lastSaved) state = workspace(JSON.parse(lastSaved));
  } catch {
    protectedSave = true;
    warning('Could not load the saved workspace. New changes stay in this tab. Export a backup before closing.');
    $('persistence').lastElementChild.textContent = 'This tab only';
  }
}
function save(next) {
  state = workspace(next);
  try {
    if (protectedSave || localStorage.getItem(storageKey) !== lastSaved) throw new Error();
    const value = JSON.stringify(state);
    if (value.length > 2200000) throw new Error();
    localStorage.setItem(storageKey, value);
    lastSaved = value;
    $('persistence').lastElementChild.textContent = 'Saved in this browser';
    warning('');
  } catch {
    $('persistence').lastElementChild.textContent = 'This tab only';
    warning('Browser storage is unavailable, full, or changed in another tab. Export your workspace before closing to keep these changes.');
  }
  render();
}
function toast(message) {
  clearTimeout(timer);
  $('toast').textContent = message;
  $('toast').hidden = false;
  timer = setTimeout(() => $('toast').hidden = true, 3600);
}
function download(name, file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function jsonFile(name, data) {
  download(name + '.json', new Blob([JSON.stringify(data, null, 2) + '\n'], {type:'application/json'}));
}
function showError(dialog, text = '') {
  const error = dialog.querySelector('.error');
  error.textContent = text;
  if (text && dialog.open) error.scrollIntoView({block:'nearest'});
}
function elem(tag, style, text) {
  const el = document.createElement(tag);
  if (style) el.className = style;
  if (text !== undefined) el.textContent = text;
  return el;
}
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  use.setAttribute('href', '#i-' + name);
  svg.setAttribute('aria-hidden', 'true');
  svg.append(use);
  return svg;
}
// Hand-drawn marks are fixed assets. User content is added through textContent.
const marks = [
  '<path d="m5 7 7 4 7-4m-13 4v6l6 4 6-4v-6M7 5l5-3 5 3m-5 6v9"/>',
  '<path d="M7 17l-4 3 1-6a8 8 0 1 1 3 3zM8 9h8M8 13h5"/>',
  '<rect x="5" y="4" width="14" height="16" rx="2"/><path d="M8 8h8m-8 4h5m-5 4h6"/>',
  '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
  '<path d="M3 12h18q-2 8-9 8t-9-8zM7 9c3-2-3-3 0-6M12 9c3-2-3-3 0-6m5 6c3-2-3-3 0-6"/>',
  '<path d="M5 19V12M12 19V5M19 19V9"/>',
  '<path d="M4 10v4m4-8v12m4-15v18m4-15v12m4-8v4"/>',
];
const ids = BASE.team.map(a => a.id);
function face(agent) {
  const i = ids.indexOf(agent.id);
  const avatar = elem('span','face tone' + (i < 0 ? (agent.id.length % 6) + 1 : i));
  avatar.setAttribute('aria-hidden','true');
  if (i >= 0) avatar.innerHTML = '<svg viewBox="0 0 24 24">' + marks[i % marks.length] + '</svg>';
  else avatar.textContent = Array.from(agent.name)[0].toUpperCase();
  return avatar;
}
function description(title, subtitle) {
  const node = elem('span', 'details');
  node.append(elem('strong','',title), elem('small','',subtitle));
  return node;
}
const member = key => state.team.find(a => a.id === key);
function ownerList(select, id, automatic = false) {
  select.replaceChildren();
  if (automatic) select.add(new Option('Auto-assign',''));
  for (const a of state.team) select.add(new Option(a.name + ' · ' + a.role, a.id));
  select.value = member(id) ? id : automatic ? '' : 'main';
}
function suggestion() {
  const text = $('task').value.trim();
  const choice = member($('assignee').value);
  const result = route(text, state.team);
  $('reason').hidden = !text;
  $('reason').textContent = choice ? 'Selected ' + choice.name + ' · ' + choice.role :
    result.member.name + ' · ' + result.reason;
}
function render() {
  ownerList($('assignee'), $('assignee').value, true);
  suggestion();
  $('members').replaceChildren();
  for (const a of state.team) {
    const b = elem('button','member');
    b.dataset.agent = a.id;
    b.setAttribute('aria-label','Edit ' + a.name + ', ' + a.role);
    b.append(face(a),description(a.name, a.role),icon('edit'));
    b.onclick = () => editAgent(a);
    $('members').append(b);
  }
  $('add').disabled = state.team.length >= 32;
  queue();
}
function focusTask(id) {
  const items = state.tasks.filter(t => t.done === page.closed);
  const i = items.findIndex(t => t.id === id);
  const target = $('queue').querySelectorAll('.task-body')[i] || $(page.closed ? 'done' : 'open');
  target.focus({preventScroll:true});
  target.scrollIntoView({block:'nearest'});
}
function queue() {
  const closed = state.tasks.filter(t => t.done).length;
  $('open').textContent = 'Open ' + (state.tasks.length - closed);
  $('done').textContent = 'Done ' + closed;
  $('open').setAttribute('aria-pressed', !page.closed);
  $('done').setAttribute('aria-pressed', page.closed);
  const list = $('queue');
  list.replaceChildren();
  for (const t of state.tasks.filter(t => t.done === page.closed)) {
    const a = member(t.owner);
    const row = elem('article','card task' + (t.done ? ' closed' : ''));
    const check = elem('button', 'toggle');
    check.setAttribute('aria-label', (t.done ? 'Reopen ' : 'Complete ') + t.request.slice(0,80));
    check.title = t.done ? 'Reopen task' : 'Mark as done';
    check.append(icon('check'));
    check.onclick = () => {
      save({...state, tasks: state.tasks.map(item => item.id === t.id ? {...item,done:!item.done} : item)});
      focusTask(t.id);
      toast(t.done ? 'Moved to Open' : 'Moved to Done');
    };
    const body = elem('button','task-body');
    const time = new Date(t.id).toLocaleDateString(undefined,{month:'short',day:'numeric'});
    body.append(description(t.request, [a.name, time, t.notes ? 'Notes saved' : ''].filter(Boolean).join(' · ')), icon('next'));
    body.onclick = () => editTask(t);
    row.append(check,body);
    list.append(row);
  }
  if (!list.children.length) {
    const empty = elem('div','empty');
    empty.innerHTML = '<svg viewBox="0 0 132 65" aria-hidden="true"><path d="M4 48C22 52 41 52 43 41S22 37 33 49Q50 64 75 36" stroke-dasharray="3 5"/><path d="m53 21 64-13-22 45-14-19-10 8 2-13z" fill="#d6e7d3"/><path fill="#fff" d="m53 21 64-13-44 21zm64-13L95 53 81 34z"/><path d="m71 42 10-8 36-26"/><path d="M27 14h10m-5-5v10m82 24h8m-4-4v8"/></svg>';
    empty.append(elem('strong','',page.closed ? 'No completed tasks' : 'Your queue is clear'),
      elem('span','',page.closed ? 'Mark a task as done to move it here.' : 'New assignments will appear here.'));
    list.append(empty);
  }
}
$('open').onclick = () => {page.closed = false; queue();};
$('done').onclick = () => {page.closed = true; queue();};
$('assignee').onchange = suggestion;
$('task').oninput = () => {$('task').setCustomValidity(''); suggestion();};
$('compose').onsubmit = e => {
  e.preventDefault();
  const request = $('task').value.trim();
  if (!request || state.tasks.length >= 1000) {
    $('task').setCustomValidity(!request ? 'Enter a request.' : 'Back up your workspace and remove some tasks first.');
    $('task').reportValidity();
    return;
  }
  const owner = $('assignee').value || route(request,state.team).member.id;
  let id = Date.now();
  while (state.tasks.some(t => t.id === id)) id++;
  const task = {id, owner, request, notes:'', done: false};
  page.closed = false;
  $('task').value = '';
  $('assignee').value = '';
  save({...state, tasks:[task,...state.tasks]});
  toast('Assigned to ' + member(owner).name);
  focusTask(id);
};
$('add').onclick = () => editAgent(null);
function agentValues() {
  return JSON.stringify(['agentName','agentId','role','brief','terms'].map(id => $(id).value));
}
function editAgent(a) {
  page.agent = a;
  const lead = a?.id === 'main';
  $('agentTitle').textContent = a ? 'Edit agent' : 'Add agent';
  $('agentName').value = a?.name || '';
  $('agentId').value = a?.id || '';
  $('agentId').readOnly = !!a;
  $('role').value = a?.role || '';
  $('brief').value = a?.brief || '';
  $('terms').value = a?.terms.join(', ') || '';
  $('phrases').hidden = lead;
  $('leadHint').hidden = !lead;
  $('remove').hidden = !a || lead || state.team.length === 2;
  showError($('editAgent'));
  page.initialAgent = agentValues();
  $('editAgent').showModal();
  $('editAgent').scrollTop = 0;
  // Focus a field when the user is creating. Reviewing an existing role
  // should leave the touch keyboard closed until a field is selected.
  if (!a || !matchMedia('(pointer:coarse)').matches) $('agentName').focus();
}
$('agentName').oninput = () => {
  if (!page.agent && !$('agentId').dataset.manuallyEdited) {
    $('agentId').value = $('agentName').value.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^[^a-z]+|-+$/g,'').slice(0,40);
  }
};
$('agentId').oninput = () => $('agentId').dataset.manuallyEdited='1';
$('editAgent').onclose = () => delete $('agentId').dataset.manuallyEdited;
$('agentForm').onsubmit = e => {
  e.preventDefault();
  const a = {id:$('agentId').value, name:$('agentName').value, role:$('role').value, brief:$('brief').value,
    terms:$('terms').value.split(',').map(t => t.trim()).filter(Boolean)};
  const team = page.agent ? state.team.map(other => other.id === a.id ? a : other) : [...state.team,a];
  try {
    save({...state, team});
    $('editAgent').close();
    document.querySelector('[data-agent="'+a.id+'"]').focus();
    toast('Saved ' + a.name);
  } catch (err) {showError($('editAgent'),err.message);}
};
$('remove').onclick = () => {
  const a = page.agent;
  if (!a || a.id === 'main' || !confirm('Remove ' + a.name + '? Their tasks will move to ' + state.team[0].name + '.')) return;
  save({...state,team:state.team.filter(b => b.id !== a.id),tasks:state.tasks.map(t => t.owner === a.id ? {...t,owner:'main'} : t)});
  $('editAgent').close();
  $('add').focus();
};
function activeTask() {
  return {id:page.task.id,owner:$('owner').value,request:$('request').value.trim(),notes:$('notes').value.trim(),done:$('completed').checked};
}
const brief = () => assignment(member($('owner').value),$('request').value);
const noModel = 'On-device AI is unavailable here. Copy the agent instructions and request together with Copy brief.';
async function editTask(t) {
  page.task = t;
  ownerList($('owner'),t.owner);
  $('request').value = t.request;
  $('notes').value = t.notes;
  $('completed').checked = t.done;
  $('copy').lastChild.textContent = 'Copy brief';
  $('draft').hidden = true;
  $('modelInfo').textContent = noModel;
  showError($('taskEditor'));
  $('taskEditor').showModal();
  $('taskEditor').scrollTop = 0;
  try {
    const status = await globalThis.LanguageModel?.availability();
    if (page.task !== t || !['available','downloadable','downloading'].includes(status)) return;
    $('draft').hidden = false;
    $('modelInfo').textContent = status === 'available' ?
      'Draft locally with your browser’s AI. Check any output before use.' :
      'Drafting will download your browser’s on-device model first. This may require several GB.';
  } catch { /* Optional capability. The queue and exports always work. */ }
}
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(brief());
    $('copy').lastChild.textContent = 'Copied';
    setTimeout(() => $('copy').lastChild.textContent = 'Copy brief',1800);
  } catch {
    download('agent-brief.txt',new Blob([brief()],{type:'text/plain'}));
    showError($('taskEditor'),'Clipboard unavailable. Saved the brief as a text file.');
  }
};
$('saveText').onclick = () => {
  download('task-' + page.task.id + '.txt', new Blob([brief(), '\n\nNotes\n\n', $('notes').value], {type:'text/plain'}));
};
$('draft').onclick = async () => {
  if (page.model) {page.model.abort();return;}
  const t = activeTask();
  if (!t.request) return showError($('taskEditor'),'Enter your request first.');
  if (t.notes && !confirm('Append a new draft to your existing notes?')) return;
  const controller = new AbortController();
  page.model = controller;
  let session;
  showError($('taskEditor'));
  $('draft').lastChild.textContent = 'Stop drafting';
  $('modelInfo').textContent = 'Preparing on-device AI…';
  for (const field of ['owner','request','notes','saveTask']) $(field).disabled = true;
  try {
    session = await LanguageModel.create({
      signal:controller.signal,
      monitor(m) {m.addEventListener('downloadprogress', e => {
        if (!controller.signal.aborted) $('modelInfo').textContent = 'Downloading local model · ' + Math.round(e.loaded * 100) + '%';
      });}
    });
    if (controller.signal.aborted) return;
    $('modelInfo').textContent = 'Writing a draft on this device…';
    const output = await session.prompt(assignment(member(t.owner), t.request),{signal:controller.signal});
    if (controller.signal.aborted) return;
    const draft = [t.notes,output].filter(Boolean).join('\n\n');
    if (!output.trim()) throw new Error();
    if (draft.length > 30000) {
      download('agent-draft.txt',new Blob([output],{type:'text/plain'}));
      $('modelInfo').textContent = 'Draft exceeded the notes limit. Saved it as a text file instead.';
    } else {
      $('notes').value = draft;
      $('modelInfo').textContent = 'Review the draft below, then save your changes.';
    }
  } catch {
    if (page.model === controller) $('modelInfo').textContent = controller.signal.aborted ? 'Drafting stopped.' : 'Draft failed. Try a shorter request or copy the brief.';
  } finally {
    session?.destroy?.();
    if (page.model === controller) finishModel();
  }
};
function finishModel() {
  page.model = null;
  $('draft').lastChild.textContent = 'Draft on device';
  for (const field of ['owner','request','notes','saveTask']) $(field).disabled = false;
}
$('taskEditor').onclose = () => {
  page.task = null;
  page.model?.abort();
  finishModel();
};
$('taskForm').onsubmit = e => {
  e.preventDefault();
  const t = activeTask();
  if (!t.request) return showError($('taskEditor'),'Enter a request.');
  page.closed = t.done;
  save({...state,tasks:state.tasks.map(item => item.id === t.id ? t : item)});
  $('taskEditor').close();
  focusTask(t.id);
  toast('Task saved');
};
$('delete').onclick = () => {
  if (!confirm('Delete this task and its notes?')) return;
  save({...state,tasks:state.tasks.filter(t => t.id !== page.task.id)});
  $('taskEditor').close();
  $(page.closed ? 'done' : 'open').focus();
};
function changed(dialog) {
  if (dialog === $('editAgent')) return page.initialAgent !== agentValues();
  if (dialog === $('taskEditor')) return page.model || JSON.stringify(activeTask()) !== JSON.stringify(page.task);
  return false;
}
function canClose(dialog) {
  return !changed(dialog) || confirm('Discard unsaved changes?');
}
for (const dialog of [$('taskEditor'),$('editAgent')]) {
  dialog.oncancel = e => { if (!canClose(dialog)) e.preventDefault(); };
}
window.addEventListener('beforeunload',event => {
  const dialog = document.querySelector('dialog[open]');
  if (changed(dialog) || $('task').value.trim()) {
    event.preventDefault();
    event.returnValue = true;
  }
});
// Leave plain Enter available for paragraphs, form fields and native controls.
document.addEventListener('keydown',event => {
  if (event.key !== 'Enter' || (!event.ctrlKey && !event.metaKey) || event.isComposing || event.repeat) return;
  const form = event.target.closest('form');
  if (!form || !['compose','agentForm','taskForm'].includes(form.id)) return;
  event.preventDefault();
  if (!page.model) form.requestSubmit();
});
for (const close of document.querySelectorAll('.dismiss')) {
  close.onclick = () => {
    const dialog = close.closest('dialog');
    if (canClose(dialog)) dialog.close();
  };
}
$('export').onclick = () => {
  $('exportInfo').textContent = state.team.length + ' agents · One configuration file and a separate workspace for each agent.';
  showError($('package'));
  $('package').showModal();
  $('package').scrollTop = 0;
};
$('teamFile').onclick = () => jsonFile('team', state.team);
$('exportForm').onsubmit = e => {
  e.preventDefault();
  try {
    const files = openClaw(state.team, $('folder').value);
    download('jarvis-team.zip',archive(files));
    $('package').close();
    toast('OpenClaw package ready');
  } catch (err) {showError($('package'),err.message);}
};
$('settings').onclick = () => {
  $('summary').textContent = state.team.length + ' agents · ' + state.tasks.length + ' tasks';
  showError($('data'));
  $('data').showModal();
  $('data').scrollTop = 0;
};
$('backup').onclick = () => jsonFile('jarvis-workspace',state);
$('import').onclick = () => $('file').click();
$('file').onchange = async () => {
  const file = $('file').files[0];
  if (!file) return;
  $('file').value = '';
  try {
    if (file.size > 10000000) throw new Error('Choose a JSON file smaller than 10 MB.');
    const raw = JSON.parse(await file.text());
    if (!$('data').open) return;
    const teamOnly = Array.isArray(raw);
    const next = teamOnly ? {version:1, team:validTeam(raw), tasks:state.tasks} : workspace(raw);
    if (teamOnly) next.tasks = state.tasks.map(t => next.team.some(a => a.id === t.owner) ? t : {...t,owner:'main'});
    const prompt = teamOnly ? 'Replace your team? Tasks without a matching agent will move to the new lead.' :
      'Replace this entire workspace, including tasks and notes?';
    if (!confirm(prompt + '\n\nImporting ' + next.team.length + ' agents and ' + next.tasks.length + ' tasks.')) return;
    page.closed = false;
    save(next);
    $('data').close();
    toast('Workspace updated');
  } catch (err) {
    showError($('data'),err instanceof SyntaxError ? 'Invalid JSON file.' : err.message);
  }
};
$('erase').onclick = () => {
  if (!confirm('Delete the saved Jarvis workspace from this browser, including tasks and notes? The original team will be restored.')) return;
  try {
    localStorage.removeItem(storageKey);
    protectedSave = false;
    lastSaved = null;
    warning('');
    $('persistence').lastElementChild.textContent = 'Saved in this browser';
  } catch {
    showError($('data'),'This browser blocks storage access. Use browser settings to clear site data.');
    return;
  }
  $('task').value = '';
  $('assignee').value = '';
  page.closed = false;
  state = initial();
  render();
  $('data').close();
  toast('Workspace cleared');
};
window.addEventListener('storage',e => {
  if (e.key === storageKey || e.key === null) warning('Another tab changed your workspace. Export any unsaved work and refresh this page.');
});
load();
render();
