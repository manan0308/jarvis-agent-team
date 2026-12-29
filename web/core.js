// All dynamic content is data. Never render a saved name, note or brief as HTML.
const words = text => text.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
const string = (s, max, optional = false) => {
  if (typeof s !== 'string' || s.length > max || (!optional && !s.trim())) {
    throw new Error('Check for missing or overlong text.');
  }
  return s.trim();
};
function validTeam(agents) {
  if (!Array.isArray(agents) || agents.length < 2 || agents.length > 32) {
    throw new Error('Choose a lead and 1 to 31 specialists.');
  }
  const ids = new Set();
  return agents.map((a, i) => {
    if (!a || typeof a.id !== 'string' || !/^[a-z][a-z0-9_-]{0,39}$/.test(a.id) ||
        ids.has(a.id) || (i === 0 && a.id !== 'main')) {
      throw new Error('Each agent needs a unique lowercase ID. List main first.');
    }
    ids.add(a.id);
    if (!Array.isArray(a.terms) || a.terms.length > 64) throw new Error('Use up to 64 phrases per agent.');
    const terms = a.terms.map(t => string(t, 64));
    if (terms.some(t => !words(t) || /[,\n]/.test(t))) throw new Error('Separate phrases with commas or line breaks.');
    return {id: a.id, name: string(a.name, 48), role: string(a.role, 72), brief: string(a.brief, 4000), terms};
  });
}
function workspace(obj) {
  if (!obj || obj.version !== 1 || !Array.isArray(obj.tasks) || obj.tasks.length > 1000) {
    throw new Error('Select a Jarvis workspace or team file.');
  }
  const team = validTeam(obj.team);
  const ids = new Set();
  const tasks = obj.tasks.map(t => {
    if (!t || !Number.isSafeInteger(t.id) || t.id < 1 || t.id > 8640000000000000 || ids.has(t.id) ||
        typeof t.done !== 'boolean' || !team.some(a => a.id === t.owner)) throw new Error('Invalid task in workspace.');
    ids.add(t.id);
    return {id: t.id, owner: t.owner, request: string(t.request, 20000), notes: string(t.notes, 30000, true), done: t.done};
  });
  return {version: 1, team, tasks};
}
function route(request, team) {
  const text = ' ' + words(request) + ' ';
  const matching = [];
  for (const member of team.slice(1)) {
    const seen = new Set();
    const terms = [...member.terms, member.name].filter(term => {
      const key = words(term);
      if (!key || seen.has(key) || !text.includes(' ' + key + ' ')) return false;
      seen.add(key);
      return true;
    });
    if (terms.length) matching.push({member, terms});
  }
  matching.sort((a,b) => b.terms.length - a.terms.length);
  if (!matching.length) return {member: team[0], reason: 'No matching phrase. The lead takes it.'};
  const top = matching.filter(m => m.terms.length === matching[0].terms.length);
  if (top.length > 1) return {member: team[0], reason: 'Tied between ' + top.map(m => m.member.name).join(', ') + '.'};
  return {member: top[0].member, reason: 'Matched ' + top[0].terms.join(', ') + '.'};
}
function assignment(member, request) {
  return [member.name + ' · ' + member.role, member.brief, BASE.rules, 'Request', request.trim()].join('\n\n');
}
function openClaw(team, path) {
  const root = path.trim().replace(/\/+$/, '');
  if (!/^(~?\/)[\p{L}\p{N}._ -]+(\/[\p{L}\p{N}._ -]+)*$/u.test(root) ||
      root.split('/').slice(1).some(s => !s.trim() || s.trim() === '.' || s.trim() === '..')) {
    throw new Error('Use a new folder inside ~/ or an absolute path beginning with /.');
  }
  const files = {};
  const list = validTeam(team).map(a => {
    const {id, name} = a;
    const folder = 'workspaces/' + id;
    const entry = {id, name, workspace: root + '/' + folder};
    let text = '# ' + name + ' · ' + a.role + '\n\n' + a.brief + '\n\n' + BASE.rules + '\n\n';
    if (id === 'main') {
      entry.tools = {allow: BASE.tools};
      entry.subagents = {allowAgents: team.slice(1).map(m => m.id)};
      const roster = team.slice(1).map(m => '- \x60' + m.id + '\x60 (' + m.name + ') — ' + m.brief);
      text += BASE.routing + '\n\n' + roster.join('\n') + '\n';
    } else {
      entry.tools = {deny: ['*']};
      text += 'Return a draft to ' + team[0].name + '. Do not delegate further.\n';
    }
    files[folder + '/AGENTS.md'] = text;
    return entry;
  });
  files['openclaw.json'] = JSON.stringify({agents: {list}}, null, 2) + '\n';
  files['team.json'] = JSON.stringify(team, null, 2) + '\n';
  files['README.txt'] = [
    'Jarvis team for OpenClaw 2026.4.2',
    'Extract all files into a new folder at ' + root + '. Keep them separate from any existing installation.',
    'Review every instruction before configuring a model. No provider, keys, tasks or gateway are included.',
    'From that directory, run the following on macOS or Linux to check the schema in isolation.',
    '',
    'OPENCLAW_STATE_DIR="$PWD/state" OPENCLAW_CONFIG_PATH="$PWD/openclaw.json" openclaw config validate',
    '',
    'For other versions verify that the installed OpenClaw schema supports agents.list.',
    'To move this team, generate a new ZIP with the correct path or use team.py --team team.json generate <new-folder>.',
    ''
  ].join('\n');
  return files;
}

// ZIP32 store format. All files are bounded, UTF-8 and generated here.
function archive(files) {
  const encoder = new TextEncoder(), local = [], central = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const filename = encoder.encode(name), data = encoder.encode(text);
    let crc = -1;
    for (const byte of data) {
      crc ^= byte;
      for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
    const head = new Uint8Array(30 + filename.length);
    const view = new DataView(head.buffer);
    view.setUint32(0, 0x04034b50, true);
    view.setUint16(4, 20, true);
    view.setUint16(6, 0x800, true);
    view.setUint16(12, 33, true);
    view.setUint32(14, ~crc, true);
    view.setUint32(18, data.length, true);
    view.setUint32(22, data.length, true);
    view.setUint16(26, filename.length, true);
    head.set(filename, 30);
    local.push(head, data);
    const header = new Uint8Array(46 + filename.length);
    const index = new DataView(header.buffer);
    index.setUint32(0, 0x02014b50, true);
    index.setUint16(4, 20, true);
    header.set(head.slice(4,30), 6);
    index.setUint32(42, offset, true);
    header.set(filename, 46);
    central.push(header);
    offset += head.length + data.length;
  }
  const end = new Uint8Array(22), view = new DataView(end.buffer);
  view.setUint32(0, 0x06054b50, true);
  view.setUint16(8, central.length, true);
  view.setUint16(10, central.length, true);
  view.setUint32(12, central.reduce((n, file) => n + file.length, 0), true);
  view.setUint32(16, offset, true);
  return new Blob([...local, ...central, end], {type:'application/zip'});
}
