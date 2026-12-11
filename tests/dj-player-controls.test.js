import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
test('DJ transport and shared player iterate querySelectorAll, not a single element',()=>{const fn=source.slice(source.indexOf('function paintDJPlayer()'),source.indexOf('function djTurnPrompt('));assert.match(fn,/for\(const b of \$\$\('\[data-action="shuffle"\],\[data-dj-player\]'\)\)/);assert.match(fn,/for\(const b of \$\$\('\[data-action="repeat"\]'\)\)/);assert.match(source,/paintDJPlayer\(\);for\(const b of \$\$\('\[data-action="shuffle"\]'\)\)/)});
