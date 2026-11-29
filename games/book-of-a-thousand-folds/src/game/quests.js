// Quest runner: available -> active (talk to giver) -> ready (objectives met) -> done (turn in).
// Seed-expanded pages get a generic main quest: collect fold-notes for the first NPC.
export function questsFor(entry, world) {
  const npcIds = world.entities.filter((e) => e.type === 'npc').map((e) => e.id);
  const notes = world.entities.filter((e) => e.type === 'collectible' && e.item === 'note').length;
  return (entry.quests || []).filter((q, i) => q.objectives || i === 0).map((q) => q.objectives ? { ...q } : {
    ...q, giver: npcIds[0] || null, turnIn: npcIds[0] || null, objectives: [{ type: 'collect', item: 'note', count: Math.min(5, notes) }], reward: { opensExit: true }, generic: true,
  });
}
export class QuestRunner {
  constructor(progress, quests) { this.p = progress; this.quests = quests; }
  byGiver(npc) { return this.quests.filter((q) => q.giver === npc || q.turnIn === npc); }
  state(q) { return this.p.isComplete(q.id) ? 'done' : this.p.questState(q.id).state; }
  start(q) { const s = this.p.questState(q.id); if (s.state !== 'available') return false; this.p.setQuest(q.id, { ...s, state: 'active' }); this.p.emit({ type: 'quest-start', quest: q.id }); this.check(q); return true; }
  objectivesMet(q) {
    const s = this.p.questState(q.id);
    return q.objectives.every((o) => o.type === 'collect' ? s.collected >= o.count : o.type === 'reach' ? o.targets.every((t) => s.reached.includes(t))
      : o.type === 'talk' ? o.npcs.every((n) => s.talked.includes(n)) : false);
  }
  check(q) { const s = this.p.questState(q.id); if (s.state === 'active' && this.objectivesMet(q)) { this.p.setQuest(q.id, { ...s, state: 'ready' }); this.p.emit({ type: 'quest-ready', quest: q.id }); } }
  // Events from the world:
  onCollect(item, page) {
    for (const q of this.quests) {
      const s = this.p.questState(q.id);
      const o = q.objectives.find((x) => x.type === 'collect' && x.item === item);
      if (o && s.state === 'active') { this.p.setQuest(q.id, { ...s, collected: this.p.count(page, item) }); this.check(q); }
    }
  }
  onReach(target) {
    for (const q of this.quests) {
      const s = this.p.questState(q.id);
      if (s.state === 'active' && q.objectives.some((o) => o.type === 'reach' && o.targets.includes(target)) && !s.reached.includes(target)) { this.p.setQuest(q.id, { ...s, reached: [...s.reached, target] }); this.p.emit({ type: 'quest-progress', quest: q.id, target }); this.check(q); }
    }
  }
  onTalk(npc) {
    for (const q of this.quests) {
      const s = this.p.questState(q.id);
      if (s.state === 'active' && q.objectives.some((o) => o.type === 'talk' && o.npcs.includes(npc)) && !s.talked.includes(npc)) { this.p.setQuest(q.id, { ...s, talked: [...s.talked, npc] }); this.p.emit({ type: 'quest-progress', quest: q.id, npc }); this.check(q); }
    }
  }
  turnIn(q) {
    if (this.state(q) !== 'ready') return null;
    this.p.complete(q.id);
    if (q.reward?.fold) this.p.unlockFold(q.reward.fold);
    return q.reward || {};
  }
  progressText(q) {
    const s = this.p.questState(q.id);
    return q.objectives.map((o) => o.type === 'collect' ? `${o.item === 'note' ? 'Fold-notes' : 'Lanterns'} ${Math.min(s.collected, o.count)}/${o.count}`
      : o.type === 'reach' ? `Found ${s.reached.length}/${o.targets.length}` : `Delivered ${s.talked.length}/${o.npcs.length}`).join(' · ');
  }
}
