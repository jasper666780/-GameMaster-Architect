// Tiny assertion recorder: prints PASS/FAIL lines and writes a JSON report.
const fs = require('fs');
const path = require('path');
class Checker {
  constructor(name) { this.name = name; this.results = []; this.t0 = Date.now(); }
  ok(label, cond, detail = '') {
    const pass = !!cond;
    this.results.push({ label, pass, detail: pass ? '' : String(detail) });
    console.log(`${pass ? 'PASS' : 'FAIL'}  ${label}${pass || !detail ? '' : '  — ' + detail}`);
    return pass;
  }
  eq(label, a, b) { const A = JSON.stringify(a), B = JSON.stringify(b); return this.ok(label, A === B, `got ${A}, expected ${B}`); }
  finish() {
    const failed = this.results.filter(r => !r.pass).length;
    const out = path.resolve(__dirname, `../docs/test-results-${this.name}.json`);
    fs.writeFileSync(out, JSON.stringify({ suite: this.name, date: new Date().toISOString(), seconds: Math.round((Date.now() - this.t0) / 1000), passed: this.results.length - failed, failed, results: this.results }, null, 2));
    console.log(`\n${this.name}: ${this.results.length - failed}/${this.results.length} passed`);
    process.exit(failed ? 1 : 0);
  }
}
module.exports = { Checker };
