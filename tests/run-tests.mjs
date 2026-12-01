/* Koto Math Studio Phase 1 — Node単体テスト
   index.html 内のコアスクリプト（KMS CORE）を抽出して検証する。 */
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, '..', 'index.html'), 'utf8');
const m = html.match(/\/\/ ===== KMS CORE START =====([\s\S]*?)\/\/ ===== KMS CORE END =====/);
if (!m) { console.error('CORE extraction failed'); process.exit(1); }
const ctx = { console };
vm.createContext(ctx);
vm.runInContext(m[1], ctx);
const K = ctx.KMS;
if (!K) { console.error('KMS not exported'); process.exit(1); }

let pass = 0, fail = 0;
function eq(name, got, want) {
  if (got === want) { pass++; console.log('PASS', name); }
  else { fail++; console.log('FAIL', name, '\n  got :', JSON.stringify(got), '\n  want:', JSON.stringify(want)); }
}
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('PASS', name); }
  else { fail++; console.log('FAIL', name, extra ? JSON.stringify(extra) : ''); }
}
function type(st, str) { for (const ch of str) K.handleKey(st, ch); }
function feed(st, keys) { for (const k of keys) K.handleKey(st, k); }
function latex(st) { return K.toLaTeX(st.root); }

/* 辞書は200語以上 */
ok('辞書200語以上', Object.keys(K.DICT).length >= 200, Object.keys(K.DICT).length);

/* DoD-1a: x^2 + 3x - 4 = 0（キー入力のみ） */
{
  const st = K.createState('high');
  feed(st, ['x', '^', '2', '+', '3', 'x', '-', '4', '=', '0']);
  eq('DoD1 x^2+3x-4=0', latex(st), 'x^{2}+3x-4=0');
}
/* DoD-1b: 3ぶんの2 + るーと2 */
{
  const st = K.createState('high');
  type(st, '3ぶんの2');
  feed(st, ['+']);
  type(st, 'るーと2');
  feed(st, ['Enter']);
  eq('DoD1 3ぶんの2+るーと2', latex(st), '\\frac{2}{3}+\\sqrt{2}');
}
/* DoD-1c: しぐま k=1 から n → 本体枠にカーソル */
{
  const st = K.createState('high');
  type(st, 'しぐま k=1 から n');
  feed(st, ['Enter']);
  eq('DoD1 しぐま', latex(st), '\\sum_{k=1}^{n}\\square');
  eq('DoD1 しぐま カーソルは本体', st.cursor.path[st.cursor.path.length - 1], 'body');
}
/* DoD-2a: Tab移動（分数: 本文→分子→分母→本文…） */
{
  const st = K.createState('high');
  type(st, '2');
  feed(st, ['/']);
  eq('分数ができた', latex(st), '\\frac{2}{\\square}');
  eq('カーソルは分母', st.cursor.path[st.cursor.path.length - 1], 'denominator');
  feed(st, ['Tab']);
  eq('Tabで本文へ', JSON.stringify(st.cursor.path), '[]');
  feed(st, ['Tab']);
  eq('Tabで分子へ', st.cursor.path[st.cursor.path.length - 1], 'numerator');
  feed(st, ['ShiftTab']);
  eq('ShiftTabで本文へ', JSON.stringify(st.cursor.path), '[]');
}
/* DoD-2b: Spaceで構造から脱出 */
{
  const st = K.createState('high');
  type(st, '2');
  feed(st, ['/', '3']);
  eq('分母入力', latex(st), '\\frac{2}{3}');
  feed(st, [' ']);
  eq('Spaceで脱出', JSON.stringify(st.cursor.path), '[]');
  eq('脱出位置は分数の後ろ', st.cursor.offset, 1);
  type(st, '+5');
  eq('脱出後に入力継続', latex(st), '\\frac{2}{3}+5');
}
/* DoD-2c: Backspaceで構造解除（空の分母） */
{
  const st = K.createState('high');
  type(st, '2');
  feed(st, ['/']);
  feed(st, ['Backspace']);
  eq('Backspace構造解除（分数）', latex(st), '2');
  eq('解除後カーソル', JSON.stringify(st.cursor.path) + '@' + st.cursor.offset, '[]@1');
}
/* Backspace構造解除（根号・script） */
{
  const st = K.createState('high');
  type(st, 'るーと');
  feed(st, ['Enter']);
  eq('るーと空枠', latex(st), '\\sqrt{\\square}');
  feed(st, ['Backspace']);
  eq('Backspace構造解除（根号）', latex(st), '');
}
{
  const st = K.createState('high');
  feed(st, ['x', '^']);
  eq('script空枠', latex(st), 'x^{\\square}');
  feed(st, ['Backspace']);
  eq('Backspace構造解除（script）', latex(st), 'x');
}
/* script の Tab 順（base→sub→sup）と sub/sup 両持ち */
{
  const st = K.createState('high');
  feed(st, ['x', '_', '1', '^', '2']);
  eq('x_1^2', latex(st), 'x_{1}^{2}');
  const slots = K.collectSlots(st.root, [], []).map(p => p[p.length - 1]);
  eq('script枠順 base,sub,sup', JSON.stringify(slots), JSON.stringify([undefined, 'base', 'sub', 'sup']).replace('undefined', ''));
}
/* 帯分数（小学校プロファイル） */
{
  const st = K.createState('elementary');
  type(st, '1と3ぶんの2');
  feed(st, ['Enter']);
  eq('帯分数 1と3ぶんの2', latex(st), '1\\frac{2}{3}');
}
/* N乗根 */
{
  const st = K.createState('high');
  type(st, '3じょうこんるーと2');
  feed(st, ['Enter']);
  eq('3じょうこんるーと2', latex(st), '\\sqrt[3]{2}');
}
/* 積分 */
{
  const st = K.createState('high');
  type(st, 'いんてぐらる a から b');
  feed(st, ['Enter']);
  eq('いんてぐらる', latex(st), '\\int_{a}^{b}\\square\\mathrm{d}\\square');
  eq('積分カーソルは本体', st.cursor.path[st.cursor.path.length - 1], 'body');
}
/* 極限 */
{
  const st = K.createState('high');
  type(st, 'りみっとxむげんだい');
  feed(st, ['Enter']);
  eq('りみっと', latex(st), '\\lim_{x\\to\\infty}\\square');
}
/* ベクトル（高校=矢印） */
{
  const st = K.createState('high');
  type(st, 'べくとるAB');
  feed(st, ['Enter']);
  eq('べくとるAB（高校）', latex(st), '\\overrightarrow{AB}');
}
/* 場合分け */
{
  const st = K.createState('high');
  type(st, 'ばあいわけ');
  feed(st, ['Enter']);
  ok('ばあいわけ cases', latex(st).indexOf('\\begin{cases}') === 0 && latex(st).indexOf('\\end{cases}') > 0, latex(st));
}
/* 行列 2x2 */
{
  const st = K.createState('high');
  type(st, 'ぎょうれつ 2x2');
  feed(st, ['Enter']);
  eq('ぎょうれつ2x2', latex(st), '\\begin{pmatrix}\\square & \\square \\\\ \\square & \\square\\end{pmatrix}');
}
/* 化学式 */
{
  const st = K.createState('high');
  type(st, 'えいちつーおー');
  feed(st, ['Enter']);
  eq('えいちつーおー', latex(st), '\\mathrm{H}_{2}\\mathrm{O}');
}
/* 関数（さいん） */
{
  const st = K.createState('high');
  type(st, 'さいん');
  feed(st, ['Enter']);
  eq('さいん', latex(st), '\\sin\\left(\\square\\right)');
  eq('さいん カーソルは引数', st.cursor.path[st.cursor.path.length - 1], 'arg');
}
/* カッコ自動補完と脱出 */
{
  const st = K.createState('high');
  feed(st, ['(', 'x', ')', '2']);
  eq('カッコ', latex(st), '\\left(x\\right)2');
}
/* 累乗の後置読み */
{
  const st = K.createState('high');
  type(st, 'xにじょう');
  feed(st, ['Enter']);
  eq('xにじょう', latex(st), 'x^{2}');
}
/* ギリシャ文字・記号読み */
{
  const st = K.createState('high');
  type(st, 'しーた');
  feed(st, ['Enter']);
  eq('しーた', latex(st), '\\theta');
}
{
  const st = K.createState('high');
  type(st, 'ぱい');
  feed(st, ['Enter']);
  eq('ぱい', latex(st), '\\pi');
}
/* Ctrl+M モード切替 */
{
  const st = K.createState('high');
  eq('初期モード', st.mode, 'math');
  feed(st, ['ControlM']);
  eq('Ctrl+Mで文章モード', st.mode, 'text');
  feed(st, ['ControlM']);
  eq('Ctrl+Mで数式モード', st.mode, 'math');
}
/* AST直接構築：paren / function / script */
{
  const root = K.G([K.PAREN(K.G([K.NUM(1), K.OP('+'), K.NUM(2)]), 'square'), K.FUNC('log', K.G([K.NUM(10)]))]);
  eq('AST paren+function', K.toLaTeX(root), '\\left[1+2\\right]\\log\\left(10\\right)');
}
/* / で直前のカッコ塊を分子にする */
{
  const st = K.createState('high');
  feed(st, ['(', 'x', '+', '1', ')', '/']);
  eq('カッコ塊の分数化', latex(st), '\\frac{\\left(x+1\\right)}{\\square}');
}
/* →（ArrowRight）で枠の外へ */
{
  const st = K.createState('high');
  type(st, '2');
  feed(st, ['/', '3', 'ArrowRight']);
  eq('ArrowRight脱出', JSON.stringify(st.cursor.path), '[]');
}

console.log('\n合計: ' + (pass + fail) + '件 / PASS ' + pass + ' / FAIL ' + fail);
process.exit(fail ? 1 : 0);
