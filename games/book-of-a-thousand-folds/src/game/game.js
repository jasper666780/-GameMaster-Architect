// The game: modes (title, explore, dialogue, turn, map, menu), rendering, interaction and saving.
import { Renderer, GPUMesh } from '../render/renderer.js';
import { Mesh } from '../render/mesh.js';
import { Input, DEFAULT_BINDINGS } from '../core/input.js';
import { perspective, lookAt, mul, trs, clamp, lerp, rotY, add, smooth, mix } from '../core/math.js';
import { buildWorld, HX, HZ } from '../world/builder.js';
import { buildBook, buildPageSurface } from '../book/book.js';
import { Player } from '../player/controller.js';
import { formBuilder, human } from '../player/forms.js';
import { animalForm, stepAnimal } from '../actors/animals.js';
import { Progress } from './progress.js';
import { QuestRunner, questsFor } from './quests.js';
import { Dialogue } from './dialogue.js';
import { PageTurn, SPINE_X, HURDLES } from './pageturn.js';
import { SaveStore, newSave } from '../save/save.js';
import { PaperAudio } from '../audio/audio.js';
import { UI } from '../ui/ui.js';
import { hex } from '../world/colours.js';
import * as Props from '../world/props.js';

const GOLD = hex('#e8c04a'), NOTE = hex('#f6f0dc'), RED = hex('#c8352e');

export class Game {
  constructor({ canvas, uiRoot, data, storage }) {
    this.data = data; this.canvas = canvas;
    this.r = new Renderer(canvas); this.input = new Input(canvas); this.ui = new UI(uiRoot); this.audio = new PaperAudio();
    this.store = new SaveStore(storage); this.mode = 'title'; this.time = 0; this.fps = 0; this.frameMs = [];
    this.cam = { yaw: Math.PI / 2, pitch: 0.35, dist: 10, eye: [0, 20, 30], target: [0, 0, 0] };
    this.player = new Player(data.folds); this.overlayStack = []; this.mapChapter = 1; this.cine = null; this.turn = null;
    this.dyn = new GPUMesh(this.r.gl, null, true); this.pdyn = new GPUMesh(this.r.gl, null, true); this.shadow = new GPUMesh(this.r.gl, null, true); this.sheet = new GPUMesh(this.r.gl, null, true);
    this.audio.onCaption = (t) => this.ui.caption(t);
    this.skyMesh = new GPUMesh(this.r.gl, null); this.skyFor = null;
    this.bindUI();
    window.addEventListener('pointerdown', () => this.audio.start(), { once: false });
    window.addEventListener('keydown', () => this.audio.start());
    this.save = this.store.load();
    this.applySettings((this.save || newSave()).settings);
    this.showTitle();
    this.loadPage(this.save?.current || 1, { quiet: true });
  }
  // ---------------- setup ----------------
  applySettings(s) {
    this.settings = s; this.ui.applySettings(s); this.audio.setVolumes(s.musicVolume, s.sfxVolume);
    this.input.invertX = s.invertX; this.input.invertY = s.invertY; this.input.sensitivity = s.sensitivity;
    if (s.bindings) this.input.bindings = { ...DEFAULT_BINDINGS, ...s.bindings };
    const touch = s.touchControls === 'on' || (s.touchControls === 'auto' && matchMedia('(pointer: coarse)').matches);
    this.touch = touch; this.ui.enableTouch(this.input, touch && this.mode !== 'title');
  }
  startGame(fresh) {
    if (fresh || !this.save) this.save = newSave();
    this.save.settings = this.settings;
    this.progress = new Progress(this.save, this.data.folds);
    this.progress.on((e) => this.onProgress(e));
    const pos = this.save.position;
    this.loadPage(this.save.current, { pos: pos && pos.page === this.save.current ? pos.pos : null, form: pos?.form });
    this.setMode('explore'); this.ui.overlay(''); this.ui.show('hud', true); this.ui.enableTouch(this.input, this.touch);
    this.maybeIntro();
    this.persist();
  }
  showTitle() { this.setMode('title'); this.ui.show('hud', false); this.ui.title({ hasSave: !!this.save }); }
  setMode(m) { this.mode = m; }
  bindUI() {
    const u = this.ui;
    u.on('title-continue', () => this.startGame(false)); u.on('title-new', () => this.startGame(true)); u.on('title-settings', () => this.openOverlay('settings'));
    u.on('menu', () => this.openMenu());
    u.on('pause-resume', () => this.closeOverlays()); u.on('pause-map', () => this.openOverlay('map')); u.on('pause-folds', () => this.openOverlay('folds'));
    u.on('pause-settings', () => this.openOverlay('settings')); u.on('pause-save', () => { this.persist(); this.ui.toast('Saved.'); });
    u.on('pause-export', () => this.openOverlay('export')); u.on('pause-title', () => { this.persist(); this.closeOverlays(); this.showTitle(); });
    u.on('overlay-back', () => this.backOverlay());
    u.on('map-close', () => this.backOverlay()); u.on('map-chapter', (c) => { this.mapChapter = c; this.renderOverlay('map'); });
    u.on('map-page', (p) => this.travelTo(p));
    u.on('setting', ({ k, v }) => { this.settings[k] = v; this.applySettings(this.settings); this.persist(); });
    u.on('rebind', ({ action, code }) => { this.input.rebind(action, code); this.settings.bindings = this.input.bindings; this.persist(); this.renderOverlay('settings'); });
    u.on('import', (code) => { try { this.save = this.store.import(code); this.store.save(this.save); this.closeOverlays(); this.startGame(false); this.ui.toast('Save imported.'); } catch { this.ui.toast('That code could not be read.', 'warn'); } });
    u.on('dialogue-next', () => this.dialogueNext(null)); u.on('dialogue-choice', (i) => this.dialogueNext(i));
  }
  // ---------------- overlays ----------------
  openMenu() { if (this.mode === 'explore') { this.overlayStack = ['pause']; this.setMode('menu'); this.renderOverlay('pause'); } }
  openOverlay(name) { this.overlayStack.push(name); if (this.mode !== 'title') this.setMode('menu'); this.renderOverlay(name); }
  renderOverlay(name) {
    const u = this.ui;
    if (name === 'pause') u.pause();
    if (name === 'settings') u.settings(this.settings, this.input.bindings);
    if (name === 'map') { this.mapChapter = this.mapChapter || Math.ceil(this.save.current / 50); u.bookMap({ chapters: this.data.chapters, pages: this.data.pages, unlocked: new Set(this.save.unlocked), current: this.save.current, tracker: this.data.tracker, chapter: this.mapChapter }); }
    if (name === 'folds') u.foldCollection(this.data.folds, new Set(this.save.folds));
    if (name === 'export') u.exportBox(this.store.export(this.save));
  }
  backOverlay() {
    this.overlayStack.pop();
    if (this.mode === 'title' || !this.progress) { this.overlayStack = []; this.ui.title({ hasSave: !!this.save }); return; }
    const top = this.overlayStack.at(-1); if (top) this.renderOverlay(top); else this.closeOverlays();
  }
  closeOverlays() { this.overlayStack = []; this.ui.overlay(''); if (this.mode === 'menu') this.setMode('explore'); }
  // ---------------- pages ----------------
  loadPage(n, { pos = null, form = null, quiet = false, popFrom = null } = {}) {
    const entry = this.data.pages[n - 1];
    const t0 = performance.now();
    this.world = buildWorld(entry);
    this.buildMs = performance.now() - t0;
    for (const g of Object.values(this.gpu || {})) g?.dispose();
    this.gpu = { ground: new GPUMesh(this.r.gl, this.world.meshes.ground), props: new GPUMesh(this.r.gl, this.world.meshes.props), water: new GPUMesh(this.r.gl, this.world.meshes.water) };
    this.rebuildBook(n);
    this.r.env = { ...this.r.env, ...this.world.env };
    this.skyMesh.update(buildSky(this.world.env, n));
    this.pop = popFrom ?? 99; this.entry = entry;
    this.animals = this.world.entities.filter((e) => e.type === 'animal');
    this.npcs = this.world.entities.filter((e) => e.type === 'npc');
    this.player.place(pos || this.world.spawn, Math.PI / 2);
    if (form && this.save?.folds.includes(form)) this.player.form = form; else this.player.form = 'human';
    this.cam.yaw = Math.PI / 2; this.cam.eye = add(this.player.pos, [-10, 5, 0]);
    if (this.progress) {
      this.progress.visit(n);
      this.quests = new QuestRunner(this.progress, questsFor(entry, this.world));
      this.dialogue = new Dialogue(this.data.dialogue, this.quests, this.progress);
      if (!quiet) this.audio.playPage(entry);
    }
  }
  rebuildBook(n) {
    const { mesh } = buildBook({ current: n, unlocked: new Set(this.save?.unlocked || [1]) });
    this.gpu.book?.dispose(); this.gpu.book = new GPUMesh(this.r.gl, mesh);
    this.gpu.surface?.dispose(); this.gpu.surface = new GPUMesh(this.r.gl, buildPageSurface(n));
  }
  maybeIntro() {
    const n = this.save.current, st = this.data.story.pages[String(n)], seen = this.save.seenCinematics;
    if (seen.includes(`intro-${n}`)) return;
    const lines = [];
    if ((n - 1) % 50 === 0) lines.push(`<b>${this.data.story.chapters[String(Math.ceil(n / 50))]}</b>`);
    if (st?.intro) lines.push(...st.intro);
    else if (this.entry.cinematic) lines.push(`Page ${n}: ${this.entry.name}`, this.entry.brief);
    if (!lines.length) return;
    seen.push(`intro-${n}`); this.playCinematic(lines);
  }
  playCinematic(lines, after) { this.cine = { lines, i: 0, t: 0, after }; this.setMode('cine'); this.ui.cinematic(lines[0]); }
  // ---------------- progress events ----------------
  onProgress(e) {
    if (e.type === 'page-unlocked') { this.ui.toast(`Page ${e.page} unlocked: ${this.data.pages[e.page - 1].name}`, 'good'); this.audio.play('unlock'); }
    if (e.type === 'fold-unlocked') { const f = this.data.folds.find((x) => x.id === e.fold); this.ui.toast(`New fold: ${f.name}! Press ${this.save.folds.length} or Q to fold.`, 'good'); this.audio.play('unlock'); }
    if (e.type === 'quest-start') this.ui.toast('Quest started.');
    if (e.type === 'quest-ready') { this.ui.toast('Quest objectives done. Return to the quest-giver.', 'good'); }
    if (e.type === 'quest-complete') this.persist();
  }
  persist() {
    if (!this.save) return;
    if (this.progress) this.save.position = { page: this.save.current, pos: this.player.safe, form: this.player.form };
    this.store.save(this.save);
  }
  // ---------------- main loop ----------------
  frame(dt, draw = true) {
    dt = Math.min(dt, 1 / 20); this.time += dt;
    this.input.update();
    if (this.save && this.mode !== 'title') this.save.playTime += dt;
    switch (this.mode) {
      case 'explore': this.updateExplore(dt); break;
      case 'dialogue': if (this.input.pressed('interact') || this.input.pressed('jump')) this.dialogueNext(null); for (let k = 1; k <= 4; k++) if (this.input.edges.has(`Digit${k}`)) this.dialogueNext(k - 1); this.updateActors(dt); this.followCam(dt); break;
      case 'turn': this.updateTurn(dt); break;
      case 'cine': this.updateCine(dt); break;
      case 'menu': if (this.input.pressed('pause')) this.backOverlay(); break;
      case 'title': this.titleCam(dt); break;
      default: break;
    }
    if (this.pop < 99) { this.pop += dt * 0.9; if (this.pop > 1.2) this.pop = 99; }
    if (draw) this.render();
    this.input.endFrame();
    this.autosave = (this.autosave || 0) + dt; if (this.autosave > 30 && this.mode === 'explore') { this.autosave = 0; this.persist(); }
  }
  updateExplore(dt) {
    const inp = this.input, p = this.player;
    if (inp.pressed('pause')) { this.openMenu(); return; }
    if (inp.pressed('map')) { this.overlayStack = []; this.openOverlay('map'); return; }
    // Folding: Q cycles owned folds, number keys choose directly.
    const owned = this.data.folds.filter((f) => this.save.folds.includes(f.id) && f.form);
    let want = null;
    if (inp.pressed('fold') || inp.pressed('foldNext')) { const i = owned.findIndex((f) => f.id === p.form); want = owned[(i + 1) % owned.length]?.id; }
    for (let k = 1; k <= owned.length; k++) if (inp.edges.has(`Digit${k}`)) want = owned[k - 1].id;
    if (want && want !== p.form && p.fold(want)) this.audio.play('fold');
    p.update(dt, inp, this.world, this.cam.yaw);
    for (const e of p.events.splice(0)) this.onPlayerEvent(e);
    this.updateActors(dt);
    this.interact();
    this.followCam(dt);
    this.updateHud();
  }
  updateHud() {
    const q = this.quests.quests.find((x) => this.quests.state(x) === 'active' || this.quests.state(x) === 'ready');
    const pg = this.entry.page, tot = this.progress.totals();
    const owned = this.data.folds.filter((f) => this.save.folds.includes(f.id) && f.form);
    this.ui.setHud({ page: `Page ${pg} · ${this.entry.name}`, quest: q ? `${q.title}: ${this.quests.state(q) === 'ready' ? 'return to ' + (this.npcs.find((n) => n.id === q.turnIn)?.name || 'the giver') : this.quests.progressText(q)}` : '',
      counts: `Notes ${this.progress.count(pg, 'note')}/${this.world.entities.filter((e) => e.item === 'note').length} · Creases ${tot.creases} · Pages ${this.save.unlocked.length}/500`, folds: owned, current: this.player.form });
  }
  onPlayerEvent(e) {
    if (e.type === 'jump') this.audio.play('jump');
    if (e.type === 'land') this.audio.play('land');
    if (e.type === 'climb') this.audio.play('climb');
    if (e.type === 'respawn') { this.audio.play(e.reason === 'soggy' ? 'soggy' : 'fail'); this.ui.toast(e.reason === 'soggy' ? 'Too soggy! Paper sinks in deep water. Find a way to float.' : 'Refolded at a safe spot.', 'warn'); }
  }
  updateActors(dt) {
    for (const a of this.animals) stepAnimal(a, dt, this.player.pos, this.world);
    for (const n of this.npcs) { const dx = this.player.pos[0] - n.pos[0], dz = this.player.pos[2] - n.pos[2]; n.near = Math.hypot(dx, dz) < 7; const target = n.near ? Math.atan2(dx, dz) : (n.idleYaw ?? 0); n.yaw = lerp(n.yaw ?? 0, target, Math.min(1, dt * 4)); }
  }
  interact() {
    const p = this.player.pos, ents = this.world.entities; let hint = '';
    for (const e of ents) {
      if (e.type !== 'collectible' || this.progress.isCollected(this.entry.page, e.id)) continue;
      if (Math.hypot(p[0] - e.pos[0], p[2] - e.pos[2]) < e.radius && Math.abs(p[1] + 1 - e.pos[1]) < 2.6) this.collect(e);
    }
    for (const e of ents) if (e.type === 'target' && Math.hypot(p[0] - e.pos[0], p[2] - e.pos[2]) < e.radius && Math.abs(p[1] - e.pos[1]) < 3) {
      const q = this.quests.quests.find((x) => x.objectives.some((o) => o.type === 'reach' && o.targets.includes(e.id)));
      if (q && this.quests.state(q) === 'active' && !this.progress.questState(q.id).reached.includes(e.id)) { this.quests.onReach(e.id); this.ui.toast(`${e.label} found!`, 'good'); this.audio.play('collect'); }
      else if (q && this.quests.state(q) === 'available') hint = 'Something is here... talk to the quest-giver first.';
    }
    const npc = this.npcs.find((n) => Math.hypot(p[0] - n.pos[0], p[2] - n.pos[2]) < n.radius);
    const exit = ents.find((e) => e.type === 'exit' && Math.hypot(p[0] - e.pos[0], p[2] - e.pos[2]) < e.radius && Math.abs(p[1] - e.pos[1]) < 2.5);
    if (npc) { hint = `${this.touch ? 'Talk' : 'E'}: talk to ${npc.name}`; if (this.input.pressed('interact')) this.talk(npc); }
    else if (exit) {
      const ok = this.progress.meets(exit.requires);
      hint = ok ? `${this.touch ? 'Talk' : 'E'}: turn the page${exit.opens.length ? ` to page ${exit.opens[0]}` : ''}` : 'The page will not turn yet. Help someone on this page first.';
      if (ok && this.input.pressed('interact')) this.useExit(exit);
    }
    this.ui.hint(hint);
  }
  collect(e) {
    if (!this.progress.collect(this.entry.page, e.id)) return;
    this.audio.play('collect');
    if (e.item === 'crease') { this.ui.toast('A golden crease!', 'good'); for (const n of e.opens || []) this.progress.unlock(n); }
    else this.ui.toast(e.item === 'note' ? 'Fold-note collected.' : 'Lantern found!');
    this.quests.onCollect(e.item, this.entry.page);
    this.persist();
  }
  talk(npc) {
    this.setMode('dialogue'); this.talking = npc; this.audio.play('talk');
    this.ui.dialogue(this.dialogue.open(npc));
  }
  dialogueNext(choice) {
    if (this.mode !== 'dialogue') return;
    const r = this.dialogue.next(choice);
    for (const ef of r.effects) {
      if (ef.type === 'start') this.quests.start(ef.quest);
      if (ef.type === 'talked') { this.quests.onTalk(ef.npc); this.ui.toast('Letter delivered.'); }
      if (ef.type === 'turnIn') { const rw = this.quests.turnIn(ef.quest); if (rw) this.onQuestDone(ef.quest); }
      if (ef.type === 'lore') { if (!this.save.lore.includes(ef.id)) this.save.lore.push(ef.id); }
    }
    this.audio.play('talk');
    if (r.done) { this.ui.dialogue(null); this.setMode('explore'); this.persist(); if (this.pendingOutro) { const o = this.pendingOutro; this.pendingOutro = null; this.playCinematic(o); } }
    else this.ui.dialogue(this.dialogue.node());
  }
  onQuestDone(q) {
    this.player.happy = true; setTimeout(() => (this.player.happy = false), 2500);
    const st = this.data.story.pages[String(this.entry.page)];
    if (st?.outro && !this.save.seenCinematics.includes(`outro-${this.entry.page}`)) { this.save.seenCinematics.push(`outro-${this.entry.page}`); this.pendingOutro = st.outro; }
  }
  // ---------------- page turns ----------------
  useExit(exit) {
    for (const n of exit.opens) this.progress.unlock(n);
    if (!exit.opens.length) { this.ui.toast('This is the last page... for now.'); return; }
    this.startTurn(exit.opens[0], this.settings.skipChallengeTurns ? 'calm' : exit.style);
  }
  travelTo(n) {
    if (!this.save.unlocked.includes(n)) { this.ui.toast('That page is still sealed.', 'warn'); return; }
    this.closeOverlays();
    if (n === this.save.current) return;
    this.startTurn(n, 'calm');
  }
  startTurn(to, style) {
    this.turn = new PageTurn({ from: this.save.current, to, style, reducedMotion: this.settings.reducedMotion });
    this.setMode('turn'); this.ui.hint(''); this.ui.show('hud', false); this.audio.play('turn'); this.persist();
  }
  updateTurn(dt) {
    const t = this.turn; t.update(dt, this.input);
    for (const e of t.events.splice(0)) {
      if (e.type === 'phase' && e.phase === 'curl') this.pop = 0;
      if (e.type === 'turn-fail') { this.audio.play('fail'); this.ui.toast('The page curled under you! Run to the spine and jump the folds.', 'warn'); }
      if (e.type === 'turn-success') this.ui.toast('Made it!', 'good');
      if (e.type === 'jump') this.audio.play('jump');
      if (e.type === 'arrive-page') { this.loadPage(e.page, { popFrom: 0 }); this.pop = 0; this.audio.playPage(this.entry); }
      if (e.type === 'turn-done') { this.turn = null; this.setMode('explore'); this.ui.turnHud(false); this.ui.show('hud', true); this.persist(); this.maybeIntro(); return; }
    }
    if (t.phase === 'foldDown') this.pop = t.pop;
    if (t.phase === 'unfold') this.pop = t.pop;
    const challenge = t.style === 'challenge' && t.phase === 'curl';
    this.ui.turnHud(challenge, 'Run to the spine! (W / stick) Jump the folds!', 1 - (t.px - SPINE_X) / (HX - SPINE_X), clamp(1 - (t.front() - SPINE_X) / (HX + 6 - SPINE_X), 0, 1));
    this.turnCam(dt);
  }
  // ---------------- cameras ----------------
  followCam(dt) {
    const c = this.cam, p = this.player.pos;
    c.yaw -= this.input.look[0]; c.pitch = clamp(c.pitch + this.input.look[1], -0.15, 1.2);
    if (Math.abs(this.input.look[0]) < 1e-4 && Math.hypot(this.player.vel[0], this.player.vel[2]) > 2 && !this.settings.reducedMotion) {
      let d = this.player.yaw - c.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); c.yaw += d * dt * 0.6; // gentle auto-follow
    }
    const dist = this.player.form === 'crane' || this.player.gliding ? 12 : 9.5;
    const target = [p[0], p[1] + 1.5, p[2]];
    let d = dist;
    const dir = [-Math.sin(c.yaw) * Math.cos(c.pitch), Math.sin(c.pitch), -Math.cos(c.yaw) * Math.cos(c.pitch)];
    for (let s = 1; s <= 8; s++) { const k = (s / 8) * dist; const q = [target[0] + dir[0] * k, target[1] + dir[1] * k, target[2] + dir[2] * k]; if (this.world.surfaceAt(q[0], q[2], q[1] + 0.2) > q[1] - 0.4) { d = Math.max(2.5, k - 1); break; } }
    const want = [target[0] + dir[0] * d, target[1] + dir[1] * d, target[2] + dir[2] * d];
    want[1] = Math.max(want[1], this.world.surfaceAt(want[0], want[2], 500) + 0.8);
    const k = 1 - Math.exp(-dt * 10);
    c.eye = c.eye.map((v, i) => lerp(v, want[i], k)); c.target = c.target.map((v, i) => lerp(v, target[i], 1 - Math.exp(-dt * 14)));
  }
  turnCam(dt) {
    const t = this.turn, c = this.cam; let eye, target;
    if (t.phase === 'foldDown') { eye = add(this.player.pos, [12, 14, 10]); target = this.player.pos; }
    else if (t.phase === 'curl' && t.style === 'challenge' && !this.settings.reducedMotion) { eye = [t.px + 13, 7 + t.py, 9]; target = [t.px - 14, 1, -2]; }
    else if (t.phase === 'curl') { eye = [10, 70, 140]; target = [0, 0, 0]; }
    else if (t.phase === 'flip') { eye = [-90, 140, 210]; target = [-60, 0, 0]; }
    else { const k = smooth(t.t / 2.2); eye = add(this.world.spawn, [lerp(-60, -10, k), lerp(70, 5, k), lerp(90, 0, k)]); target = add(this.world.spawn, [0, 1.5, 0]); }
    const f = 1 - Math.exp(-dt * (this.settings.reducedMotion ? 2 : 3.5));
    c.eye = c.eye.map((v, i) => lerp(v, eye[i], f)); c.target = c.target.map((v, i) => lerp(v, target[i], f));
  }
  titleCam(dt) { const a = this.time * 0.05; this.cam.eye = [Math.cos(a) * 220 - 80, 130, Math.sin(a) * 220]; this.cam.target = [-60, -10, 0]; }
  updateCine(dt) {
    const c = this.cine; c.t += dt;
    const a = this.time * 0.08; this.cam.eye = [Math.cos(a) * 90, 45, Math.sin(a) * 90]; this.cam.target = [0, 2, 0];
    if (c.t > 0.4 && (this.input.pressed('interact') || this.input.pressed('jump') || this.input.pressed('pause') || c.t > 4.2)) {
      c.i++; c.t = 0;
      if (c.i >= c.lines.length) { this.cine = null; this.ui.cinematic(null); this.setMode('explore'); this.cam.eye = add(this.player.pos, [-10, 6, 0]); c.after?.(); return; }
      this.ui.cinematic(c.lines[c.i]);
    }
  }
  // ---------------- rendering ----------------
  render() {
    const r = this.r, aspect = r.resize(), c = this.cam;
    const vp = mul(perspective(0.9, aspect, 0.3, 1400), lookAt(c.eye, c.target));
    r.begin(vp, c.eye, this.time);
    r.draw(this.gpu.book);
    const turning = this.turn && (this.turn.phase === 'curl' || this.turn.phase === 'flip');
    r.draw(this.skyMesh, { unlit: true, model: trs(c.eye) });
    if (!turning) {
      if (this.pop < 0.9) r.draw(this.gpu.surface);
      r.draw(this.gpu.ground, { pop: this.pop, crease: 0.45 });
      r.draw(this.gpu.props, { pop: this.pop });
      if (this.pop > 0.6) r.draw(this.gpu.water, { model: trs([Math.sin(this.time * 0.7) * 0.35, 0, Math.cos(this.time * 0.5) * 0.25]), alpha: 0.9, wind: 0 });
    } else {
      // The page under the turn: next page's blank surface is revealed below.
      r.draw(this.gpu.surface);
      this.sheet.update(this.turnSheet()); r.draw(this.sheet, { crease: 0.3 });
    }
    if (this.mode !== 'title') {
      this.pdyn.update(this.playerMesh()); r.draw(this.pdyn, { pop: 99 });
      if (!turning && this.pop > 0.8) { this.dyn.update(this.actorMesh()); r.draw(this.dyn); }
      this.shadow.update(this.shadowMesh(turning)); r.draw(this.shadow, { unlit: true, alpha: 0.22, crease: 0 });
    }
  }
  playerMesh() {
    const p = this.player, m = new Mesh().setPaper('washi');
    let pos = p.pos, yaw = p.yaw, panels;
    if (this.turn && (this.turn.phase === 'curl' || this.turn.phase === 'flip')) {
      const t = this.turn; pos = t.curl([t.px, t.py, 0]); yaw = -Math.PI / 2;
      panels = formBuilder('human')({ t: this.time, speed: t.style === 'challenge' ? (this.input.move[1] > 0.1 ? 2 : 0) : 2, phase: this.time * 11, air: t.py > 0.05 });
      if (t.phase === 'flip') pos = [SPINE_X + 6, 0, 0];
    } else panels = p.morph ? p.morph.sample({ ...p.anim(), t: this.time }, { ...p.anim(), t: this.time }) : formBuilder(p.form)({ ...p.anim(), t: this.time });
    addPanels(m, panels, pos, yaw);
    return m;
  }
  actorMesh() {
    const m = new Mesh(), t = this.time, pg = this.entry.page;
    m.setPaper('washi');
    for (const n of this.npcs) addPanels(m, human({ t: t + n.pos[0], wave: n.near && Math.sin(t * 0.5) > 0.6, happy: n.near }, lookOf(n.look)), n.pos, n.yaw || 0);
    for (const a of this.animals) { m.setPaper(a.kind === 'butterfly' ? 'chiyogami' : a.kind === 'fish' ? 'tissue' : 'washi'); addPanels(m, animalForm(a.kind, a.t || 0, a), a.pos, a.yaw || 0); }
    for (const e of this.world.entities) {
      if (e.type === 'collectible' && !this.progress.isCollected(pg, e.id)) {
        const y = e.pos[1] + Math.sin(t * 2 + e.pos[0]) * 0.2, spin = t * 1.6 + e.pos[2];
        if (e.item === 'note') { m.setPaper('lined'); addPanels(m, notePanels(NOTE), [e.pos[0], y, e.pos[2]], spin); }
        else if (e.item === 'crease') { m.setPaper('foil'); addPanels(m, starPanels(GOLD), [e.pos[0], y, e.pos[2]], spin); }
        else if (e.item === 'lantern') Props.lantern(m, e.pos[0], e.pos[2], e.pos[1] - 0.6 + Math.sin(t * 2) * 0.1);
      }
      if (e.type === 'target') {
        const q = this.quests.quests.find((x) => x.objectives.some((o) => o.type === 'reach' && o.targets.includes(e.id)));
        const reached = q && (this.progress.questState(q.id).reached.includes(e.id) || this.quests.state(q) === 'done' || this.quests.state(q) === 'ready');
        if (!reached) {
          if (/butterfly/i.test(e.label)) { m.setPaper('chiyogami'); addPanels(m, animalForm('butterfly', t * 1.3, { colour: '#7ab0e0' }), [e.pos[0], e.pos[1] + 1.2 + Math.sin(t) * 0.3, e.pos[2]], t); }
          else if (q && this.quests.state(q) === 'active') { m.setPaper('tissue'); addPanels(m, ringPanels(GOLD, 2 + Math.sin(t * 3) * 0.3), [e.pos[0], e.pos[1] + 0.2, e.pos[2]], t * 0.5); }
        }
      }
      if (e.type === 'exit') {
        const ok = this.progress.meets(e.requires);
        m.setPaper('crepe'); addPanels(m, ribbonPanels(ok ? RED : hex('#8a6a6a'), t, ok), e.pos, 0);
        if (!ok) { m.setPaper('cardstock'); addPanels(m, sealPanels(hex('#a01c1c')), [e.pos[0], e.pos[1] + 2.2, e.pos[2]], t * 0.3); }
      }
    }
    return m;
  }
  shadowMesh(turning) {
    const m = new Mesh(); const k = [0, 0, 0];
    const disc = (x, z, y, r) => { for (let i = 0; i < 8; i++) { const a0 = (i / 8) * 6.283, a1 = ((i + 1) / 8) * 6.283; m.tri([x, y, z], [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], k); } };
    if (turning) return m;
    const p = this.player.pos; disc(p[0], p[2], this.world.surfaceAt(p[0], p[2], p[1] + 0.3) + 0.06, 0.6);
    if (this.pop > 0.8) { for (const n of this.npcs) disc(n.pos[0], n.pos[2], n.pos[1] + 0.06, 0.6); for (const a of this.animals) if (a.kind !== 'fish') disc(a.pos[0], a.pos[2], this.world.surfaceAt(a.pos[0], a.pos[2], a.pos[1] + 0.2) + 0.06, 0.35); }
    return m;
  }
  turnSheet() {
    const t = this.turn, m = new Mesh().setPaper('rice'); const nx = 32, nz = 12, x0 = SPINE_X + 2, x1 = HX + 0.6, z0 = -HZ - 0.6, z1 = HZ + 0.6;
    const front = hex('#f6efdc'), back = hex('#efe6cc');
    const P = (x, z) => t.curl([x, 0.05, z]);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const xa = lerp(x0, x1, i / nx), xb = lerp(x0, x1, (i + 1) / nx), za = lerp(z0, z1, j / nz), zb = lerp(z0, z1, (j + 1) / nz);
      const a = P(xa, za), b = P(xb, za), c = P(xb, zb), d = P(xa, zb);
      m.quad(a, d, c, b, front); m.quad(b, c, d, a, back);
    }
    // Pressed-flat world: a faint printed map of the page (its ground colours) is left on the sheet.
    if (t.style === 'challenge' && t.phase === 'curl') {
      m.setPaper('cardstock');
      for (const hx of HURDLES) for (let j = 0; j < 6; j++) { const za = lerp(-HZ, HZ, j / 6) + 2, zb = za + HZ / 3 - 4; const a = P(hx, za), b = P(hx, zb), c = t.curl([hx, 0.9, zb]), d = t.curl([hx, 0.9, za]); m.quad(a, b, c, d, hex('#d8b878')); m.quad(b, a, d, c, hex('#c8a868')); }
    }
    return m;
  }
  // ---------------- test & debug hooks ----------------
  debugState() {
    const p = this.player;
    return { mode: this.mode, page: this.save?.current, pos: p.pos.map((v) => +v.toFixed(2)), form: p.form, morphing: !!p.morph, onGround: p.onGround, floating: p.floating, gliding: p.gliding,
      unlocked: this.save?.unlocked.length, folds: this.save?.folds, quests: this.save?.quests, completed: this.save?.completedQuests, turn: this.turn ? { phase: this.turn.phase, px: this.turn.px, failed: this.turn.failed } : null,
      cam: this.cam.eye.map((v) => +v.toFixed(1)), fps: this.fps, draws: this.r.stats.draws, tris: Math.round(this.r.stats.tris), buildMs: Math.round(this.buildMs) };
  }
}

// Paper sky dome: horizontal bands of cut paper from the horizon (fog colour) up to the zenith, with
// a sun or moon disc of layered tissue and a few cut-out star or cloud shapes. Drawn unlit, centred on the camera.
function buildSky(env, page) {
  const m = new Mesh().setPaper('tissue'); const R = 900, bands = 9, seg = 24;
  const top = env.sky.map((v, i) => v * 0.82 + env.fog[i] * 0.05), hor = env.fog;
  for (let b = 0; b < bands; b++) {
    const a0 = -0.15 + (b / bands) * (Math.PI / 2 + 0.15), a1 = -0.15 + ((b + 1) / bands) * (Math.PI / 2 + 0.15);
    const col = mix(hor, top, Math.pow(b / (bands - 1), 0.8));
    for (let i = 0; i < seg; i++) {
      const t0 = (i / seg) * Math.PI * 2, t1 = ((i + 1) / seg) * Math.PI * 2, w = (b % 2 ? 0.01 : -0.01) * Math.sin(i * 1.7 + page);
      const P = (a, t) => [Math.cos(a + w) * Math.cos(t) * R, Math.sin(a + w) * R, Math.cos(a + w) * Math.sin(t) * R];
      m.quad(P(a0, t0), P(a1, t0), P(a1, t1), P(a0, t1), col);
    }
  }
  const s = env.sun, l = Math.hypot(...s), d = [s[0] / l, s[1] / l, s[2] / l];
  const night = env.sky[2] > env.sky[0] + 0.15 && env.sky[1] < 0.45;
  const disc = night ? [0.95, 0.95, 0.88] : [1, 0.93, 0.7];
  const c = [d[0] * R * 0.95, Math.max(0.15, d[1]) * R * 0.95, d[2] * R * 0.95];
  const ux = [-d[2], 0, d[0]], uy = [0, 1, 0];
  for (let k = 0; k < 2; k++) { const r = (night ? 30 : 42) * (1 - k * 0.25); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, b = ((i + 1) / 12) * Math.PI * 2; const p = (t, rr) => [c[0] + (ux[0] * Math.cos(t) + uy[0] * Math.sin(t)) * rr, c[1] + (ux[1] * Math.cos(t) + uy[1] * Math.sin(t)) * rr - k, c[2] + (ux[2] * Math.cos(t) + uy[2] * Math.sin(t)) * rr]; m.tri(c, p(a, r), p(b, r), disc.map((v) => v * (1 - k * 0.06))); } }
  if (night) for (let i = 0; i < 90; i++) { const t = (i * 2.399) % 6.283, a = 0.25 + ((i * 0.618) % 1) * 1.2, p = [Math.cos(a) * Math.cos(t) * R * 0.9, Math.sin(a) * R * 0.9, Math.cos(a) * Math.sin(t) * R * 0.9], r = 2.5 + (i % 3); m.tri([p[0] - r, p[1], p[2]], [p[0] + r, p[1], p[2]], [p[0], p[1] + r * 1.6, p[2]], [1, 0.97, 0.8]); }
  return m;
}
// ---- panel helpers ----
function addPanels(m, panels, pos, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const tr = (v) => [pos[0] + v[0] * c + v[2] * s, pos[1] + v[1], pos[2] - v[0] * s + v[2] * c];
  for (const p of panels) { const q = p.q.map(tr); m.quad(q[0], q[1], q[2], q[3], p.c); }
}
function lookOf(l) { if (!l) return null; return { ...l, col: l.col || (l.colour ? hex(l.colour) : null), acc: l.acc || (l.accent ? hex(l.accent) : null) }; }
function notePanels(col) { const h = 0.45; return [{ q: [[0, -h, 0], [h * 0.8, 0, 0.05], [0, h, 0], [-h * 0.8, 0, 0.05]], c: col }, { q: [[0, -h, 0], [-h * 0.8, 0, -0.05], [0, h, 0], [h * 0.8, 0, -0.05]], c: col.map((v) => v * 0.9) }, { q: [[-0.2, 0.05, 0.06], [0.2, 0.05, 0.06], [0.2, 0.09, 0.06], [-0.2, 0.09, 0.06]], c: [0.45, 0.55, 0.85] }]; }
function starPanels(col) { const out = []; for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2, b = a + Math.PI / 5, a2 = a - Math.PI / 5; out.push({ q: [[0, 0, 0.12], [Math.sin(a2) * 0.3, Math.cos(a2) * 0.3, 0], [Math.sin(a) * 0.7, Math.cos(a) * 0.7, 0], [Math.sin(b) * 0.3, Math.cos(b) * 0.3, 0]], c: col.map((v) => v * (0.9 + (i % 2) * 0.15)) }); out.push({ q: [[0, 0, -0.12], [Math.sin(b) * 0.3, Math.cos(b) * 0.3, 0], [Math.sin(a) * 0.7, Math.cos(a) * 0.7, 0], [Math.sin(a2) * 0.3, Math.cos(a2) * 0.3, 0]], c: col.map((v) => v * 0.8) }); } return out; }
function ringPanels(col, r) { const out = []; for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283, b = a + 0.4; out.push({ q: [[Math.cos(a) * r, 0.3, Math.sin(a) * r], [Math.cos(b) * r, 0.3, Math.sin(b) * r], [Math.cos(b) * r * 0.8, 1.2, Math.sin(b) * r * 0.8], [Math.cos(a) * r * 0.8, 1.2, Math.sin(a) * r * 0.8]], c: col }); } return out; }
function ribbonPanels(col, t, live) { const out = []; for (let i = 0; i < 10; i++) { const y0 = i * 0.55, y1 = y0 + 0.55, w = live ? Math.sin(t * 2 + i * 0.6) * 0.5 : 0; const x0 = Math.sin(i * 0.5 + t * (live ? 1 : 0)) * 0.6 + w, x1 = Math.sin((i + 1) * 0.5 + t * (live ? 1 : 0)) * 0.6 + w; out.push({ q: [[x0 - 0.4, y0, 0], [x0 + 0.4, y0, 0], [x1 + 0.4, y1, 0.1], [x1 - 0.4, y1, 0.1]], c: col.map((v) => v * (0.9 + (i % 2) * 0.1)) }); } return out; }
function sealPanels(col) { const out = []; for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283, b = ((i + 1) / 9) * 6.283, r = 0.7 + (i % 2) * 0.08; out.push({ q: [[0, 0, 0.08], [Math.cos(a) * r, Math.sin(a) * r, 0], [Math.cos(b) * r, Math.sin(b) * r, 0], [0, 0, 0.08]], c: col.map((v) => v * (0.9 + (i % 2) * 0.1)) }); } return out; }
export { mix };
