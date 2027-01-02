/**
 * Hetk: events sent in by organisers.
 *
 * Runs in your own Google account, not on your computer. It saves each event as a row in a private Google Sheet
 * ("Hetk: organisers' events"), emails you when something is waiting, and gives Hetk only the events you approved,
 * without names or email addresses. How to set it up: docs/organisers.md.
 */
var HEAD = ['Approved', 'Received', 'Event', 'English name', 'Venue', 'Address', 'Start', 'End', 'Time', 'Category', 'Free', 'Price',
  'Link', 'Description', 'Organiser', 'Email', 'Id'];
var CATS = ['bar', 'fest', 'music', 'party', 'comedy', 'market', 'season', 'film', 'sport', 'food', 'art', 'talk', 'theatre', 'family', 'other'];
var MAX_A_DAY = 60, MAILS_A_DAY = 12, KEEP_CONTACT_DAYS = 90;

/** Run this once, by hand, before you deploy. */
function setup() {
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('sheet')) {
    var book = SpreadsheetApp.create("Hetk: organisers' events"), s = book.getSheets()[0];
    s.setName('Events').getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold');
    s.setFrozenRows(1);
    p.setProperty('sheet', book.getId());
  }
  if (!p.getProperty('secret')) p.setProperty('secret', Utilities.getUuid() + Utilities.getUuid());
  if (!ScriptApp.getProjectTriggers().length) ScriptApp.newTrigger('forgetContacts').timeBased().everyDays(1).atHour(4).create();
  Logger.log('Ready. Your sheet: ' + SpreadsheetApp.openById(p.getProperty('sheet')).getUrl());
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'Hetk: organisers\' events are set up', 'You get an email like this when an organiser sends in an event. Nothing else is sent.');
}

function sheet_() { return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('sheet')).getSheetByName('Events'); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function today_() { return Utilities.formatDate(new Date(), 'Europe/Tallinn', 'yyyy-MM-dd'); }
function text_(v, max) { return typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max) : ''; }
function html_(v) { return String(v).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
function key_(id) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(id, PropertiesService.getScriptProperties().getProperty('secret'))).replace(/=+$/, '');
}
function count_(name) {   // how many times today
  var p = PropertiesService.getScriptProperties(), was = (p.getProperty(name) || '').split(' '), n = was[0] === today_() ? Number(was[1]) + 1 : 1;
  p.setProperty(name, today_() + ' ' + n);
  return n;
}
function isDate_(s) { var d = new Date(s + 'T00:00:00Z'); return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(d) && d.toISOString().slice(0, 10) === s; }

/** Checks what came in. Returns the clean event, or a word saying what is wrong. */
function clean_(x) {
  var e = { title: text_(x.title, 120), titleEn: text_(x.titleEn, 120), venue: text_(x.venue, 100), address: text_(x.address, 120), start: text_(x.start, 10),
    end: text_(x.end, 10), time: text_(x.time, 5), category: text_(x.category, 10), free: x.free === true, price: x.free === true ? '' : text_(x.price, 30),
    url: text_(x.url, 300), description: text_(x.description, 400), name: text_(x.name, 80), email: text_(x.email, 120) };
  if (!e.title) return 'title';
  if (!e.venue) return 'venue';
  if (!isDate_(e.start)) return 'start';
  if (e.end && (!isDate_(e.end) || e.end < e.start)) return 'end';
  if ((e.end || e.start) < today_()) return 'start';
  if (e.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(e.time)) return 'time';
  if (CATS.indexOf(e.category) < 0) return 'category';
  if (e.url && !/^https:\/\/[^\s"'<>]+\.[^\s"'<>]+$/.test(e.url)) return 'url';
  if (!e.name) return 'name';
  if (!/^[^\s@<>",;:]+@[^\s@<>",;:]+\.[a-z]{2,}$/i.test(e.email)) return 'email';
  if (x.agree !== true) return 'agree';
  return e;
}

function doPost(req) {
  if (req.parameter && req.parameter.approve) return approve_(req.parameter);
  var x;
  try { x = JSON.parse(req.postData.contents); } catch (err) { return json_({ ok: false, why: 'format' }); }
  if (!x || typeof x !== 'object') return json_({ ok: false, why: 'format' });
  if (x.website) return json_({ ok: true });   // a field people can't see: only robots fill it in
  var e = clean_(x);
  if (typeof e === 'string') return json_({ ok: false, why: e });
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return json_({ ok: false, why: 'busy' });
  try {
    if (count_('sent') > MAX_A_DAY) return json_({ ok: false, why: 'busy' });
    var id = Utilities.getUuid().slice(0, 8), s = sheet_(), row = s.getLastRow() + 1;
    var cells = [Utilities.formatDate(new Date(), 'Europe/Tallinn', 'yyyy-MM-dd HH:mm'), e.title, e.titleEn, e.venue, e.address, e.start, e.end, e.time, e.category,
      e.free ? 'yes' : '', e.price, e.url, e.description, e.name, e.email, id];
    s.getRange(row, 1).insertCheckboxes();
    // Plain text cells, and a ' in front of anything that could be read as a formula.
    s.getRange(row, 2, 1, cells.length).setNumberFormat('@').setValues([cells.map(function (c) { return /^[=+\-@']/.test(c) ? "'" + c : c; })]);
    SpreadsheetApp.flush();
    tell_(e, id);
    return json_({ ok: true });
  } finally { lock.releaseLock(); }
}

function tell_(e, id) {
  var n = count_('mailed');
  if (n > MAILS_A_DAY + 1) return;
  var me = Session.getEffectiveUser().getEmail(), book = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('sheet')).getUrl();
  if (n === MAILS_A_DAY + 1) return MailApp.sendEmail(me, 'Hetk: many events are waiting', 'More events came in today than usual, so no more emails today. They are all in the sheet:\n' + book);
  var link = ScriptApp.getService().getUrl() + '?look=' + id + '&key=' + key_(id);
  var rows = [['When', e.start + (e.end ? ' to ' + e.end : '') + (e.time ? ', ' + e.time : '')], ['Where', e.venue + (e.address ? ', ' + e.address : '')], ['Category', e.category],
    ['Price', e.free ? 'Free' : e.price || 'not given'], ['Link', e.url || 'none'], ['About', e.description || 'none'], ['Sent by', e.name + ', ' + e.email]];
  MailApp.sendEmail({ to: me, replyTo: e.email, subject: 'Hetk: an event is waiting for you: ' + e.title,
    htmlBody: '<h2>' + html_(e.title) + '</h2>' + rows.map(function (r) { return '<p><b>' + r[0] + ':</b> ' + html_(r[1]) + '</p>'; }).join('') +
      '<p><a href="' + html_(link) + '">Look and approve</a></p><p>If you do nothing, it stays off Hetk. To turn it down, nothing is needed. Your sheet: <a href="' + html_(book) + '">open</a>. Reply to this email to write to the organiser.</p>' });
}

/** Without anything: the approved events, for Hetk. With ?look=: the page behind the button in the email. */
function doGet(req) {
  var q = (req && req.parameter) || {};
  if (q.look) {
    var r = find_(q.look);
    if (!r || q.key !== key_(q.look)) return page_('This link does not work', 'The event may have been deleted from the sheet.');
    return page_(r.title, r.start + (r.time ? ', ' + r.time : '') + ' · ' + r.venue, r.approved ? '' :
      '<form method="post" target="_top" action="' + html_(ScriptApp.getService().getUrl()) + '"><input type="hidden" name="approve" value="' + html_(q.look) + '"><input type="hidden" name="key" value="' + html_(q.key) + '"><button>Approve for Hetk</button></form>',
      r.approved ? 'Already approved.' : '');
  }
  var t = today_();
  return json_({ events: rows_().filter(function (r) { return r.approved && isDate_(r.start) && (r.end || r.start) >= t; }).map(function (r) {
    return { id: r.id, title: r.title, titleEn: r.titleEn, venue: r.venue, address: r.address, start: r.start, end: r.end, time: r.time,
      category: r.category, free: r.free, price: r.price, url: r.url, description: r.description };   // never the name or email
  }) });
}

function approve_(q) {
  var r = find_(q.approve);
  if (!r || q.key !== key_(q.approve)) return page_('This link does not work', 'The event may have been deleted from the sheet.');
  sheet_().getRange(r.row, 1).setValue(true);
  return page_('Approved', r.title + ' appears on Hetk at the next update, within a day. To take it off again, untick it in the sheet.');
}

function rows_() {
  var s = sheet_(), n = s.getLastRow() - 1;
  if (n < 1) return [];
  var area = s.getRange(2, 1, n, HEAD.length), ticks = area.getValues(), v = area.getDisplayValues();
  return v.map(function (c, i) {
    c = c.map(function (t) { return t.replace(/^'(?=[=+\-@'])/, ''); });
    return { row: i + 2, approved: ticks[i][0] === true, title: c[2], titleEn: c[3], venue: c[4], address: c[5], start: c[6], end: c[7], time: c[8], category: c[9],
      free: c[10] === 'yes', price: c[11], url: c[12], description: c[13], email: c[15], id: c[16] };
  });
}
function find_(id) { return rows_().filter(function (r) { return r.id && r.id === id; })[0]; }

function page_(title, line, form, more) {
  return HtmlService.createHtmlOutput('<style>body{font:18px/1.5 sans-serif;max-width:560px;margin:40px auto;padding:0 20px}button{font:inherit;font-weight:bold;padding:14px 24px;border:0;border-radius:12px;background:#22406d;color:#fff}</style><h1>' +
    html_(title) + '</h1><p>' + html_(line) + '</p>' + (more ? '<p>' + html_(more) + '</p>' : '') + (form || '')).setTitle('Hetk').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Runs by itself every night: names and emails go 90 days after the event. */
function forgetContacts() {
  var s = sheet_(), old = Utilities.formatDate(new Date(Date.now() - KEEP_CONTACT_DAYS * 864e5), 'Europe/Tallinn', 'yyyy-MM-dd');
  rows_().forEach(function (r) { if (r.email && (r.end || r.start) < old) s.getRange(r.row, 15, 1, 2).clearContent(); });
}
