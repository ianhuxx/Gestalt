'use strict';
const factoryCount = presets.length;
let personal = [], filterActive = false;
function validRows(input) {
    try {
        Settings.cleanRows(input);
        return true;
    }
    catch {
        return false;
    }
}
function libraryEntry(n) {
    return n < factoryCount ? Settings.factory(n) : Settings.read(personal[n - factoryCount]);
}
function presetData(name) {
    return Settings.read({ format: Settings.fmt, name, rows, channel, ms, knobs, fxOn });
}
function save() {
    try {
        const active = presetData(libraryEntry(sceneNo).name);
        localStorage.setItem(storageKey, JSON.stringify({ active, personal, cal, sceneNo, mirrorLabels }));
        return true;
    }
    catch {
        return false;
    }
}
function applyPreset(p) {
    const safe = Settings.read(p);
    ({ rows, channel, ms, knobs, fxOn } = safe);
    current = knobs.slice();
    $('smooth').value = ms;
    range('smooth', ' ms');
    bank = [];
    sent = [];
    filterActive = false;
}
function sceneMenu() {
    const el = $('scene');
    el.replaceChildren();
    for (const [label, items] of [['Factory', presets.map(p => p[0])], ['My presets', personal.map(p => p.name)]]) {
        if (!items.length)
            continue;
        const group = document.createElement('optgroup');
        group.label = label;
        for (const name of items)
            group.append(new Option(name, el.options.length + group.children.length));
        el.append(group);
    }
    el.value = sceneNo;
}
function choose(i) {
    if (transport !== 'idle')
        finishTake();
    const total = factoryCount + personal.length;
    sceneNo = (i + total) % total;
    applyPreset(libraryEntry(sceneNo));
    if(armed && typeof manualUntil!=='undefined')manualUntil.fill(clock()+250);
    sceneMenu();
    changed();
}
function changed() {
    if (transport !== 'idle')
        finishTake();
    showLanes();
    sent = [];
    save();
    renderRows();
    lastMotion = -1;switchStates.length=0;
    values = [];
}
function storePreset(candidate, replace = false) {
    const p = Settings.read(candidate);
    const match = personal.findIndex(x => x.name.toLowerCase() === p.name.toLowerCase());
    if (presets.some(x => x[0].toLowerCase() === p.name.toLowerCase()))
        throw Error('Choose a new name for your copy.');
    if (match >= 0 && !replace)
        throw Error('That name exists. Choose a different name.');
    if (match < 0 && personal.length >= 100)
        throw Error('Export a preset before removing one. This bank holds 100.');
    if (match >= 0)
        personal[match] = p;
    else
        personal.push(p);
    choose(factoryCount + (match >= 0 ? match : personal.length - 1));
    const persisted = save();
    $('modal').close();
    notice(persisted ? 'Preset saved · ' + p.name : 'Session only · Export JSON to keep this preset.', 5500);
}
function openBank() {
    dialog('Preset library', `
      <p>Save routing, response curves, MIDI assignments, smoothing and the effects rack. Hardware connections stay off when you reopen Gestalt.</p>
      <div class="setting"><label for="presetName">Name</label><input id="presetName" type="text" maxlength="40" autocomplete="off"></div>
      <div class="line"><button class="hot" id="saveNew">Save copy</button><button id="overwrite">Update current</button></div>
      <div class="line banktools"><button id="loadPreset">Import JSON</button><button id="share">Export JSON</button></div>
      <p id="bankMsg" role="status"></p><div id="savedList"></div>`);
    const selected = libraryEntry(sceneNo).name;
    $('presetName').value = sceneNo < factoryCount ? selected + ' II' : selected;
    $('overwrite').disabled = sceneNo < factoryCount;
    $('saveNew').onclick = () => {
        try {
            storePreset(presetData($('presetName').value.trim()));
        }
        catch (err) {
            $('bankMsg').textContent = err.message;
        }
    };
    $('overwrite').onclick = () => {
        if (sceneNo >= factoryCount)
            storePreset(presetData(selected), true);
    };
    $('loadPreset').onclick = () => $('presetFile').click();
    $('share').onclick = () => {
        const name = $('presetName').value.trim() || selected + ' II';
        download(JSON.stringify(presetData(name), null, 2), 'application/json', 'gestalt-preset.json');
    };
    personal.forEach((entry, i) => {
        const group = document.createElement('div'), open = document.createElement('button'), del = document.createElement('button');
        group.className = 'savedline';
        open.textContent = entry.name;
        open.onclick = () => { choose(factoryCount + i); $('modal').close(); };
        del.textContent = 'Remove';
        del.onclick = () => {
            if (del.textContent === 'Remove') {
                del.textContent = 'Confirm removal';
                return;
            }
            const index = factoryCount + i;
            personal.splice(i, 1);
            if (sceneNo === index)
                choose(0);
            else {
                if (sceneNo > index)
                    sceneNo--;
                sceneMenu();
                save();
            }
            openBank();
        };
        group.append(open, del);
        $('savedList').append(group);
    });
}
$('presetFile').onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file)
        return;
    try {
        if (file.size > 65536)
            throw Error('Preset exceeds 64 KB.');
        const preset = Settings.read(JSON.parse(await file.text()));
        const names = new Set([...personal.map(x => x.name), ...presets.map(p => p[0])].map(s => s.toLowerCase()));
        const base = preset.name.slice(0, 34);
        let suffix = 2;
        while (names.has(preset.name.toLowerCase()))
            preset.name = base + ' ' + suffix++;
        setHold(true);
        storePreset(preset);
    }
    catch (err) {
        if ($('bankMsg'))
            $('bankMsg').textContent = 'Import failed. ' + err.message;
    }
};
$('manage').onclick = openBank;
$('scene').onchange = e => choose(+e.target.value);
$('prev').onclick = () => choose(sceneNo - 1);
$('next').onclick = () => choose(sceneNo + 1);
$('reset').onclick = () => choose(sceneNo);
$('onlyActive').onclick = () => { filterActive = !filterActive; renderRows(); };
applyPreset(Settings.factory(12));
try {
    const state = JSON.parse(localStorage.getItem(storageKey));
    if (state) {
        personal = state.personal.slice(0, 100).map(Settings.read);
        if(state.active?.format==='gestalt.preset.v1'&&state.sceneNo>=12)state.sceneNo+=6;
        sceneNo = Number.isInteger(state.sceneNo) && state.sceneNo >= 0 && state.sceneNo < factoryCount + personal.length ? state.sceneNo : 0;
        applyPreset(state.active);
        cal = Settings.validCalibration(state.cal);
        mirrorLabels = !!state.mirrorLabels;
    }
}
catch {
    personal = [];
    sceneNo = 0;
    applyPreset(Settings.factory(0));
}
sceneMenu();
