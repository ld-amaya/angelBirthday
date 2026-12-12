// Papa Angel 80 RSVPs: receives sign-ups from papa-angel-80.vercel.app and writes them to the RSVPs tab.
// Columns: A When | B Updated | C Name | D Coming | E How many | F Phone | G ID

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var p = JSON.parse(e.postData.contents);
    if (p.action !== 'upsert') return reply_({ ok: false, error: 'bad action' });
    var id = String(p.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return reply_({ ok: false, error: 'bad id' });
    var coming = p.coming === 'Yes' ? 'Yes' : p.coming === 'No' ? 'No' : null;
    if (!coming) return reply_({ ok: false, error: 'bad coming' });
    var count = Number(p.count);
    if (!(count >= 0 && count <= 10 && Math.floor(count) === count)) return reply_({ ok: false, error: 'bad count' });
    var row = [
      text_(p.when, 40), text_(p.updated, 40), text_(p.name, 80),
      coming, count, text_(p.phone, 40), id
    ];
    var sheet = SpreadsheetApp.getActive().getSheetByName('RSVPs');
    if (!p.isNew) {
      var ids = sheet.getRange('G:G').getValues();
      for (var i = 1; i < ids.length; i++) {
        if (ids[i][0] === id) {
          sheet.getRange(i + 1, 2, 1, 6).setValues([row.slice(1)]);
          return reply_({ ok: true, result: 'updated' });
        }
      }
    }
    sheet.appendRow(row);
    return reply_({ ok: true, result: 'appended' });
  } catch (err) {
    return reply_({ ok: false, error: 'failed' });
  } finally {
    lock.releaseLock();
  }
}

// Plain text only: a leading = + - @ would make Sheets treat it as a formula.
function text_(v, max) {
  var s = String(v == null ? '' : v).slice(0, max);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
