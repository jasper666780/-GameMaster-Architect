// Dialogue runner: picks lines for an NPC from its quest state, steps through them, and handles choices.
export class Dialogue {
  constructor(data, quests, progress) { this.data = data; this.quests = quests; this.p = progress; this.cur = null; }
  linesFor(npc) {
    const d = this.data[npc.id];
    const given = this.quests.byGiver(npc.id).find((q) => q.giver === npc.id);
    // Letter recipients (talk objectives) say their 'deliver' lines while the quest is active.
    const deliveryQuest = this.quests.quests.find((q) => q.objectives.some((o) => o.type === 'talk' && o.npcs.includes(npc.id)) && this.quests.state(q) === 'active');
    if (deliveryQuest && d?.deliver && !this.p.questState(deliveryQuest.id).talked.includes(npc.id)) return { lines: d.deliver, quest: deliveryQuest, deliver: true };
    if (given) {
      const st = this.quests.state(given);
      const lines = d?.[st] || generic(npc, st, given, this.quests);
      return { lines, quest: given, state: st };
    }
    return { lines: d?.idle || generic(npc, 'idle') };
  }
  open(npc) { const r = this.linesFor(npc); this.cur = { npc, ...r, i: 0, reply: null }; return this.node(); }
  node() { if (!this.cur) return null; if (this.cur.reply) return { text: this.cur.reply, speaker: this.cur.npc.name }; const l = this.cur.lines[this.cur.i]; return l ? { ...l, speaker: this.cur.npc.name } : null; }
  // Advance; returns {done, effects}
  next(choiceIndex = null) {
    const c = this.cur; if (!c) return { done: true, effects: [] };
    const effects = [];
    if (c.reply) { c.reply = null; c.i++; }
    else {
      const line = c.lines[c.i];
      if (line?.choices && choiceIndex !== null) {
        const ch = line.choices[choiceIndex];
        if (ch?.lore) effects.push({ type: 'lore', id: ch.lore });
        if (ch?.start && c.quest) effects.push({ type: 'start', quest: c.quest });
        if (ch?.reply) { c.reply = ch.reply; return { done: false, effects }; }
        c.i++;
      } else if (line?.choices) return { done: false, effects }; // waiting for a choice
      else c.i++;
    }
    if (c.i >= c.lines.length) {
      if (c.deliver) effects.push({ type: 'talked', npc: c.npc.id });
      if (c.quest && !c.deliver) {
        if (c.state === 'available' && !c.lines.some((l) => l.choices)) effects.push({ type: 'start', quest: c.quest });
        if (c.state === 'ready') effects.push({ type: 'turnIn', quest: c.quest });
      }
      this.cur = null; return { done: true, effects };
    }
    return { done: false, effects };
  }
  close() { this.cur = null; }
}
function generic(npc, state, quest, runner) {
  const n = npc.name, info = npc.info || {};
  const L = {
    available: [{ text: `Hello, traveller. I'm ${n}, the ${info.role || 'local'} here.` }, { text: info.story || 'This page is losing its creases.' },
      { text: `Would you gather ${quest?.objectives?.[0]?.count || 5} fold-notes for me? They'll help restore the page.`, choices: [{ text: 'I will.', start: true, reply: 'Thank you. They glow; look high and low.' }, { text: 'Not now.', reply: 'Come back when you can.' }] }],
    active: [{ text: quest && runner ? `How goes it? ${runner.progressText(quest)}.` : 'How goes it?' }],
    ready: [{ text: 'You found them! The page feels firmer already. The way onward is open.' }],
    done: [{ text: 'Thank you again. Safe travels through the Book.' }],
    idle: [{ text: `${n} nods politely and refolds a corner of their sleeve.` }],
  };
  return L[state] || L.idle;
}
