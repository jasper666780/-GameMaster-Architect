// Progress: page unlocking, collectibles, folds and quests on top of the save data. Pure logic.
export class Progress {
  constructor(save, folds = []) { this.s = save; this.foldIds = new Set(folds.map((f) => f.id)); this.listeners = []; }
  on(fn) { this.listeners.push(fn); }
  emit(e) { for (const fn of this.listeners) fn(e); }
  isUnlocked(n) { return this.s.unlocked.includes(n); }
  unlock(n) {
    if (n < 1 || n > 500 || this.isUnlocked(n)) return false;
    this.s.unlocked.push(n); this.s.unlocked.sort((a, b) => a - b); this.emit({ type: 'page-unlocked', page: n }); return true;
  }
  visit(n) { if (!this.isUnlocked(n)) return false; this.s.current = n; if (!this.s.visited.includes(n)) this.s.visited.push(n); return true; }
  has(item) { return this.s.collected[item] === true; }
  collect(page, id) {
    const key = `${page}:${id}`; if (this.s.collected[key]) return false;
    this.s.collected[key] = true; this.emit({ type: 'collected', page, id }); return true;
  }
  isCollected(page, id) { return !!this.s.collected[`${page}:${id}`]; }
  count(page, prefix) { return Object.keys(this.s.collected).filter((k) => k.startsWith(`${page}:${prefix}`)).length; }
  totals() { const keys = Object.keys(this.s.collected); return { notes: keys.filter((k) => k.includes(':note')).length, creases: keys.filter((k) => k.endsWith(':crease')).length }; }
  hasFold(id) { return this.s.folds.includes(id); }
  unlockFold(id) { if (!this.foldIds.has(id) || this.hasFold(id)) return false; this.s.folds.push(id); this.emit({ type: 'fold-unlocked', fold: id }); return true; }
  questState(id) { return this.s.quests[id] || { state: 'available', collected: 0, reached: [], talked: [] }; }
  setQuest(id, q) { this.s.quests[id] = q; }
  isComplete(id) { return this.s.completedQuests.includes(id); }
  complete(id) { if (this.isComplete(id)) return false; this.s.completedQuests.push(id); this.setQuest(id, { ...this.questState(id), state: 'done' }); this.emit({ type: 'quest-complete', quest: id }); return true; }
  meets(req) {
    return (req || []).every((r) => {
      const [kind, arg] = r.split(':');
      if (kind === 'complete') return this.isComplete(arg);
      if (kind === 'fold') return this.hasFold(arg);
      if (kind === 'page') return this.isUnlocked(+arg);
      return false;
    });
  }
}
