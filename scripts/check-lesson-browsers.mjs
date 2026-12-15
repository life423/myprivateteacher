import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Launch in isolation to avoid sharing permission state or devices across runs.
const script = fileURLToPath(new URL('./check-whiteboard.mjs', import.meta.url));
const pairs = [
  ['chrome', 'chrome'], ['chrome', 'msedge'], ['msedge', 'chrome'],
  ['chrome', 'firefox'], ['firefox', 'chrome'],
  ['msedge', 'firefox'], ['firefox', 'msedge'],
  ['webkit'], // Stand-in tracks for layout checks only.
];
for (const [teacher, student] of pairs) {
  const args = [script, '--filter', 'Camera corners', '--browser', teacher];
  if (student) args.push('--student-browser', student);
  const run = spawnSync(process.execPath, args, { encoding: 'utf8', windowsHide: true });
  const passed = run.status === 0;
  console.log(passed ? 'PASS' : 'FAIL', teacher, student ? '→ ' + student : 'layout only', run.stdout?.trim().split('\n').at(-1));
  if (!passed) {
    console.error(run.error || run.stderr || run.stdout);
    process.exitCode = 1;
  }
}
