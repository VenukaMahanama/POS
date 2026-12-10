#!/usr/bin/env node
/* POS · robot/sfa-robot.mjs — runs on the shop Mac every day at 4 pm (set up by robot/setup.sh).
   1. Logs in to the KCL SFA site with the username and password saved in this Mac's Keychain.
   2. Opens Inventory Management > Confirm Received Stock and reads the invoices of the last few days
      (invoice number, item code, item name, quantity). It ONLY reads: it never ticks a box or presses Save there.
   3. Sends them to the POS (Invoices), where they appear as "not received". Invoices already in the POS are skipped.
   Run by hand:  node ~/pos-robot/sfa-robot.mjs            (normal run)
                 node ~/pos-robot/sfa-robot.mjs --dry-run  (only shows what it found, sends nothing)
                 node ~/pos-robot/sfa-robot.mjs --days 14  (look further back) */
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { readFileSync, appendFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const DIR = dirname(fileURLToPath(import.meta.url));
const cfg = JSON.parse(readFileSync(join(DIR, 'config.json'), 'utf8'));
const POS_URLS = { google: 'https://script.google.com/macros/s/AKfycbwC4fMhc-NTsI6RN4nNZpEHgED7RSMS9PoVIOwwyxG3Tw5Ehuszp05HoTsjqicKsfc5MA/exec', supabase: 'https://ntgzyrotctfcotaevtac.supabase.co/functions/v1/pos' };
const BASE = (cfg.sfaUrl || 'http://kclsfa.acl.lk:8796').replace(/\/+$/, '');
const args = process.argv.slice(2), dry = args.includes('--dry-run');
const DAYS = Number(args[args.indexOf('--days') + 1]) > 0 && args.includes('--days') ? Number(args[args.indexOf('--days') + 1]) : (Number(cfg.days) || 7);
const P = 'ctl00_ContentPlaceHolder1_ASPxRoundPanel1_';

function log(msg) { const line = new Date().toISOString().replace('T', ' ').slice(0, 19) + '  ' + msg; console.log(line); try { appendFileSync(join(DIR, 'robot.log'), line + '\n') } catch (e) { } }
function notify(text) { try { execFileSync('osascript', ['-e', 'display notification ' + JSON.stringify(text) + ' with title "POS robot"']) } catch (e) { } }
function secret(account) {
  if (process.env.POS_ROBOT_TEST_SECRETS) return JSON.parse(readFileSync(process.env.POS_ROBOT_TEST_SECRETS, 'utf8'))[account]; // tests only
  try { return execFileSync('security', ['find-generic-password', '-s', 'POS SFA robot', '-a', account, '-w']).toString().trim() }
  catch (e) { throw new Error('"' + account + '" is not saved in the Keychain. Run the setup again.') }
}
const mdy = d => (d.getMonth() + 1) + '/' + d.getDate() + '/' + d.getFullYear();          // the SFA site wants 12/4/2026
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

// Every change on this ASP.NET page is sent to the server, either as a full page reload or, inside the page's
// UpdatePanels, as a background request that only refreshes part of the page. Wait for that request and its update.
async function postback(page, action, ms = 45000) {
  const resp = page.waitForResponse(r => r.request().method() === 'POST' && /\.aspx/i.test(r.url()), { timeout: ms });
  await action();
  await resp;
  await page.waitForLoadState('load').catch(() => { });
  await page.waitForFunction(() => { try { return !(window.Sys && Sys.WebForms && Sys.WebForms.PageRequestManager.getInstance().get_isInAsyncPostBack()) } catch (e) { return true } }, null, { timeout: ms }).catch(() => { });
  await page.waitForTimeout(600);
}
async function tryPostback(page, action, ms) { try { await postback(page, action, ms); return true } catch (e) { return false } }
async function shot(page, name) { try { await page.screenshot({ path: join(DIR, name + '.png'), fullPage: true }); writeFileSync(join(DIR, name + '.html'), await page.content()) } catch (e) { } }
// The date boxes are DevExpress controls: they only react to real typing. Three ways, from the most human one.
async function setDate(page, which, d) {
  const id = P + 'dtp' + which + 'Date', sel = '#' + id + '_I', want = mdy(d);
  if ((await page.inputValue(sel)) === want) { log('    ' + which + ' date already ' + want); return }
  log('    ' + which + ' date -> ' + want);
  await page.click(sel); await page.keyboard.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A'); await page.keyboard.press('Backspace');
  await page.keyboard.type(want, { delay: 60 });
  if (await tryPostback(page, () => page.keyboard.press('Enter'), 15000)) return;
  log('      (Enter did not reload the page, trying Tab)');
  if (await tryPostback(page, () => page.keyboard.press('Tab'), 15000)) return;
  log('      (Tab did not reload the page, using the date control directly)');
  const ok = await tryPostback(page, () => page.evaluate(([id, y, m, dd]) => {
    const c = window[id]; if (c && c.SetDate) c.SetDate(new Date(y, m, dd));
    if (window.aspxETextChanged) window.aspxETextChanged(id); else if (window.ASPx && ASPx.ETextChanged) ASPx.ETextChanged(id);
  }, [id, d.getFullYear(), d.getMonth(), d.getDate()]), 20000);
  if (!ok) { await shot(page, 'error-date'); throw new Error('The ' + which + ' date could not be set on the SFA page (screenshot: error-date.png).') }
}
async function readRows(page) {
  return page.$$eval('#' + P + 'dgstkReceivd_DXMainTable tr', trs => trs.map(tr => {
    const v = k => { const i = tr.querySelector('input[id$="' + k + '"]'); return i ? i.value.trim() : '' };
    return { code: v('txtERPItemCode'), description: v('txtitem'), qty: Number(v('txtInvoiceQtystk')) || 0 };
  }).filter(r => r.code && r.qty > 0));
}

// Log in to the SFA site (fields txtUsername / txtpassword / btnOK). On failure: the site's own message + a screenshot.
async function sfaLogin(page) {
  const user = secret('sfa-username'), pass = secret('sfa-password');
  await page.goto(BASE + '/Login.aspx', { waitUntil: 'load' });
  await page.fill('#txtUsername, input[type="text"]', user);
  await page.fill('#txtpassword, input[type="password"]', pass);
  if (!(await tryPostback(page, () => page.click('#btnOK, input[type="submit"], button[type="submit"]'), 45000))) { await shot(page, 'error-login'); throw new Error('The SFA site did not answer after Log In (screenshot: error-login.png).') }
  if (/Login\.aspx/i.test(page.url()) && await page.$('#txtpassword, input[type="password"]')) {
    const msg = (await page.innerText('body').catch(() => '')).split('\n').map(t => t.trim())
      .filter(t => t && !/^(SALES FORCE AUTOMATION|KCL LIGHTING|Login|Email Address|Password|Log In)$/i.test(t) && !/Copyright/i.test(t)).slice(0, 3).join(' · ');
    await page.screenshot({ path: join(DIR, 'login-error.png') }).catch(() => { });
    throw new Error('The SFA site did not accept the username/password saved for the robot' + (msg ? ' (it says: ' + msg + ')' : '') + '. Screenshot: ' + join(DIR, 'login-error.png'));
  }
}
async function testLogin() { // used by setup.sh right after you type the SFA login
  const browser = await chromium.launch({ headless: true });
  try { const page = await browser.newPage(); page.setDefaultTimeout(30000); await sfaLogin(page); console.log('OK: logged in to the SFA site.') }
  finally { await browser.close() }
}
async function register() { // used by setup.sh: registers this Mac's robot key with the POS using an admin login (typed in Terminal)
  const call = (action, payload) => fetch(cfg.posUrl, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, payload }) }).then(r => r.json());
  const l = await call('login', { username: process.env.POS_USER || '', password: process.env.POS_PASS || '' });
  if (!l.success) throw new Error('POS login failed: ' + l.error);
  if (l.data.user.role !== 'Admin') throw new Error('Please use a POS Admin login (this one is ' + l.data.user.role + ').');
  const r = await call('setRobotKey', { token: l.data.token, key: secret('robot-key') });
  if (!r.success) throw new Error('Could not register the robot key: ' + r.error);
  const t = await call('importSfaInvoices', { robotKey: secret('robot-key'), invoices: [] });
  if (!t.success) throw new Error('The POS does not accept the robot key yet: ' + t.error);
  console.log('OK: robot key registered with the POS (by ' + r.data.setBy + ').');
}

// The schedule starts the robot at 4 pm, 6 pm, 8 pm and when the Mac starts (in case it was off or asleep at 4).
// Once today's invoice has been brought in, the later times see that and close at once; until then each time looks again.
// Invoices appear on the SFA site after 3 pm, so a start before 3 pm waits for the next time. --now skips both checks.
function doneToday() {
  if (args.includes('--now') || dry) return '';
  const now = new Date();
  if (now.getHours() < 15) return 'too early (Kelani invoices appear after 3 pm)';
  try { const l = JSON.parse(readFileSync(join(DIR, 'last-run.json'), 'utf8')), at = new Date(l.at);
    // Done for today only when today's invoice was already found; a run that found nothing lets the next time try again.
    if (at.toDateString() === now.toDateString() && at.getHours() >= 15 && l.todayFound > 0) return 'already done today at ' + at.toTimeString().slice(0, 5); } catch (e) { }
  return '';
}
async function main() {
  const skip = doneToday(); if (skip) { log('Nothing to do: ' + skip + '.'); return }
  const key = secret('robot-key');
  log('Start: last ' + DAYS + ' day(s)' + (dry ? ' (dry run)' : ''));
  const browser = await chromium.launch({ headless: true });
  const found = {};
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(30000);
    // 1. log in
    await sfaLogin(page);
    log('  logged in; opening Confirm Received Stock');
    // 2. Inventory Management > Confirm Received Stock
    await page.goto(BASE + '/StockTransfers.aspx', { waitUntil: 'load' });
    log('  page: ' + page.url().replace(BASE, ''));
    if (!(await page.$('#' + P + 'dplinvoice'))) {
      await page.goto(BASE + '/Login.aspx'); const a = await page.$('a[href*="StockTransfers.aspx"]');
      if (a) await postback(page, () => a.click());
      if (!(await page.$('#' + P + 'dplinvoice'))) throw new Error('The "Confirm Received Stock" page could not be opened.');
    }
    const dist = '#' + P + 'ddlDistributor';
    if ((await page.inputValue(dist)) === '0') {
      const v = await page.$$eval(dist + ' option', o => (o.find(x => x.value !== '0') || {}).value);
      log('  choosing the distributor');
      if (v && !(await tryPostback(page, () => page.selectOption(dist, v), 30000))) { await shot(page, 'error-distributor'); throw new Error('Could not choose the distributor (screenshot: error-distributor.png).') }
    }
    // 3. day by day, so every invoice gets its own date
    const today = new Date(); today.setHours(12, 0, 0, 0);
    for (let i = DAYS - 1; i >= 0; i--) {
      const d = new Date(today); d.setDate(d.getDate() - i);
      if (i === DAYS - 1) { await setDate(page, 'From', d); await setDate(page, 'To', d) } else { await setDate(page, 'To', d); await setDate(page, 'From', d) }
      const nos = await page.$$eval('#' + P + 'dplinvoice option', o => o.map(x => x.value).filter(v => v && v !== '0'));
      log('  ' + ymd(d) + ': ' + nos.length + ' invoice(s) listed');
      for (const no of nos) {
        if (found[no]) continue;
        if (!(await tryPostback(page, () => page.selectOption('#' + P + 'dplinvoice', no), 30000))) { await shot(page, 'error-invoice'); throw new Error('Could not open invoice ' + no + ' (screenshot: error-invoice.png).') }
        const lines = await readRows(page);
        found[no] = { invoiceNo: no, date: ymd(d), supplier: 'Kelani Cables', lines };
        log('  ' + ymd(d) + '  ' + no + '  ' + lines.length + ' item(s)');
      }
    }
  } finally { await browser.close() }

  const invoices = Object.values(found).filter(v => v.lines.length);
  const todayFound = invoices.filter(v => v.date === ymd(new Date())).length;
  if (!invoices.length) { log('No invoices found yet; the next scheduled time will look again.'); writeFileSync(join(DIR, 'last-run.json'), JSON.stringify({ at: new Date(), found: 0, todayFound: 0 })); return }
  if (dry) { console.log(JSON.stringify(invoices, null, 2)); return }
  // 4. send to the POS
  const send = u => fetch(u, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'importSfaInvoices', payload: { robotKey: key, invoices } }) }).then(r => r.json());
  let res = await send(cfg.posUrl);
  // The POS moved to the other database (Google Sheets <-> Supabase): follow it and remember the new address.
  if (res && res.error === 'MOVED' && res.data && POS_URLS[res.data.to]) {
    cfg.posUrl = POS_URLS[res.data.to]; writeFileSync(join(DIR, 'config.json'), JSON.stringify(cfg, null, 2));
    log('The POS moved to ' + res.data.to + '; using ' + cfg.posUrl + ' from now on.'); res = await send(cfg.posUrl);
  }
  if (!res.success) throw new Error('The POS refused the invoices: ' + res.error);
  const r = res.data;
  log('POS: added ' + r.added.length + ' [' + r.added.join(', ') + '], already there ' + r.skipped.length + (r.unpriced.length ? ', NO PRICE: ' + r.unpriced.join(', ') : '') + (r.failed.length ? ', FAILED: ' + r.failed.join(' | ') : ''));
  writeFileSync(join(DIR, 'last-run.json'), JSON.stringify({ at: new Date(), found: invoices.length, todayFound, result: r }, null, 2));
  if (r.added.length) notify(r.added.length + ' new Kelani invoice(s) added to POS > Invoices' + (r.unpriced.length ? ' (' + r.unpriced.length + ' item(s) need a price)' : '') + '. Press Receive when the goods arrive.');
  if (r.failed.length) notify('Some invoices could not be added: ' + r.failed.join(' | '));
}
// Runs once and ends. If the SFA site hangs, it stops itself after 10 minutes (and tries again at the next scheduled time).
const guard = setTimeout(() => { log('ERROR: stopped after 10 minutes (the SFA site did not answer)'); notify('Stopped: the SFA site did not answer. It will try again at the next scheduled time.'); process.exit(1) }, 10 * 60 * 1000);
if (args.includes('--test-login') || args.includes('--register')) {
  (args.includes('--register') ? register() : testLogin()).catch(e => { console.error('PROBLEM: ' + e.message); process.exitCode = 1 }).finally(() => clearTimeout(guard));
} else {
  main().catch(e => { log('ERROR: ' + e.message + (e.stack ? ' @ ' + String(e.stack).split('\n').slice(1, 3).join(' ').trim() : '')); notify('Could not update invoices: ' + e.message); process.exitCode = 1 })
    .finally(() => { clearTimeout(guard); log('Finished: robot closed until the next run.') });
}
