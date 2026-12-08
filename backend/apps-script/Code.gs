/**
 * Kontaktformular der Website des Alkawakibi Verein e. V.
 *
 * Nimmt die Formulardaten der Website entgegen, prüft sie, schreibt sie in
 * die Supabase-Tabelle "kontaktanfragen" und schickt auf Wunsch eine
 * Benachrichtigung per E-Mail.
 *
 * Einrichtung: siehe backend/README.md im Repository.
 *
 * Skripteigenschaften (Projekteinstellungen → Skripteigenschaften):
 *   SUPABASE_URL          https://xxxxxxxx.supabase.co
 *   SUPABASE_KEY          Publishable key (beginnt mit sb_publishable_)
 *   BENACHRICHTIGUNG_AN   optional: E-Mail-Adresse für Hinweise auf neue Anfragen
 */

var TABELLE = 'kontaktanfragen';

var BETREFFE = [
  'Allgemeine Anfrage', 'Mitgliedschaft', 'Spenden', 'Epithetik-Projekt',
  'Forum für Ärzte, Zahnärzte und Apotheker', 'Alkawakibi-Schulen',
  'Politische Bildung', 'Integration und Beratung', 'Presse', 'Sonstiges'
];

/** Höchstzahl Nachrichten je E-Mail-Adresse und Stunde (Schutz vor Fluten). */
var GRENZE_JE_STUNDE = 5;


/* ------------------------------------------------------------ Web-App */

function doGet() {
  return antwort_({ ok: true, dienst: 'Kontaktformular Alkawakibi e. V.' });
}

function doPost(e) {
  var daten;
  try {
    daten = lesen_(e);
  } catch (fehler) {
    return antwort_({ ok: false, fehler: ['format'] });
  }

  // Honigtopf: ausgefüllt heißt Bot. Erfolg melden, still verwerfen.
  if (daten.website) {
    return antwort_({ ok: true });
  }

  var fehler = pruefen_(daten);
  if (fehler.length) {
    return antwort_({ ok: false, fehler: fehler });
  }

  var zeile = {
    name:         kuerzen_(daten.name, 120),
    email:        kuerzen_(daten.email, 160),
    telefon:      kuerzen_(daten.telefon, 60) || null,
    betreff:      BETREFFE.indexOf(daten.betreff) >= 0 ? daten.betreff : 'Sonstiges',
    nachricht:    kuerzen_(daten.nachricht, 5000),
    einwilligung: true,
    quelle:       kuerzen_(daten.quelle, 120) || null,
    user_agent:   kuerzen_(daten.userAgent, 300) || null
  };

  if (zuOft_(zeile.email)) {
    return antwort_({ ok: false, fehler: ['zu_viele_anfragen'] });
  }

  // Gespeichert wird in Supabase. Klappt das nicht, geht die Nachricht
  // vollständig per E-Mail an den Verein, damit nichts verloren geht.
  var gespeichert = false;
  var speicherFehler = '';
  try {
    speichern_(zeile);
    gespeichert = true;
  } catch (fehler) {
    speicherFehler = String(fehler && fehler.message || fehler);
    console.error('Speichern fehlgeschlagen: ' + speicherFehler);
  }

  var gemailt = benachrichtigen_(zeile, speicherFehler);

  if (gespeichert || gemailt) {
    return antwort_({ ok: true });
  }
  return antwort_({ ok: false, fehler: ['server'] });
}


/* ------------------------------------------------------------ Bausteine */

function konfiguration_() {
  var e = PropertiesService.getScriptProperties();
  return {
    url:   (e.getProperty('SUPABASE_URL') || '').trim().replace(/\/+$/, ''),
    key:   (e.getProperty('SUPABASE_KEY') || '').trim(),
    an:    (e.getProperty('BENACHRICHTIGUNG_AN') || '').trim()
  };
}

/** Liest den JSON-Text der Website oder klassische Formularfelder. */
function lesen_(e) {
  if (e && e.postData && e.postData.contents) {
    var text = e.postData.contents;
    if (text.charAt(0) === '{') {
      return JSON.parse(text);
    }
  }
  return (e && e.parameter) || {};
}

function pruefen_(d) {
  var fehler = [];
  if (kuerzen_(d.name, 1000).length < 2)            fehler.push('name');
  if (!/^[^@\s]+@[^@\s.]+\.[^@\s]{2,}$/.test(kuerzen_(d.email, 1000)))
                                                     fehler.push('email');
  if (kuerzen_(d.nachricht, 100000).length < 10)    fehler.push('nachricht');
  if (!(d.einwilligung === true || d.einwilligung === 'true' || d.einwilligung === 'on'))
                                                     fehler.push('einwilligung');
  return fehler;
}

function kuerzen_(wert, laenge) {
  return String(wert === null || wert === undefined ? '' : wert).trim().slice(0, laenge);
}

function zuOft_(email) {
  var speicher = CacheService.getScriptCache();
  var schluessel = 'anzahl_' + Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, email.toLowerCase()));
  var anzahl = Number(speicher.get(schluessel) || 0) + 1;
  speicher.put(schluessel, String(anzahl), 3600);
  return anzahl > GRENZE_JE_STUNDE;
}

/** Ruft die Supabase-REST-Schnittstelle auf. */
function supabase_(pfad, nutzlast, zusatzKoepfe) {
  var k = konfiguration_();
  if (!k.url || !k.key) {
    throw new Error('SUPABASE_URL oder SUPABASE_KEY fehlt in den Skripteigenschaften.');
  }
  if (k.key.indexOf('sb_secret_') === 0) {
    throw new Error('Bitte den PUBLISHABLE key (sb_publishable_…) eintragen, nicht den secret key. ' +
                    'Supabase weist secret keys aus Apps Script ab.');
  }
  var koepfe = { apikey: k.key };
  // Ältere Schlüssel (anon, beginnt mit "eyJ") brauchen zusätzlich diesen Kopf.
  if (k.key.indexOf('eyJ') === 0) {
    koepfe.Authorization = 'Bearer ' + k.key;
  }
  for (var name in (zusatzKoepfe || {})) { koepfe[name] = zusatzKoepfe[name]; }

  var antwort = UrlFetchApp.fetch(k.url + '/rest/v1/' + pfad, {
    method: 'post',
    contentType: 'application/json',
    headers: koepfe,
    payload: JSON.stringify(nutzlast),
    muteHttpExceptions: true
  });
  var code = antwort.getResponseCode();
  if (code < 200 || code >= 300) {
    throw new Error('Supabase antwortete mit ' + code + ': ' + antwort.getContentText());
  }
  return antwort.getContentText();
}

function speichern_(zeile) {
  supabase_(TABELLE, zeile, { Prefer: 'return=minimal' });
}

/** Schickt die Anfrage per E-Mail. Liefert true, wenn das geklappt hat. */
function benachrichtigen_(zeile, speicherFehler) {
  var k = konfiguration_();
  if (!k.an) { return false; }
  var text =
    (speicherFehler
      ? 'ACHTUNG: Diese Nachricht konnte NICHT in Supabase gespeichert werden.\n' +
        'Grund: ' + speicherFehler + '\n' +
        'Bitte diese E-Mail aufbewahren und die Einrichtung prüfen.\n\n'
      : '') +
    'Neue Nachricht über das Kontaktformular der Website\n\n' +
    'Name:      ' + zeile.name + '\n' +
    'E-Mail:    ' + zeile.email + '\n' +
    'Telefon:   ' + (zeile.telefon || '–') + '\n' +
    'Betreff:   ' + zeile.betreff + '\n' +
    'Seite:     ' + (zeile.quelle || '–') + '\n\n' +
    zeile.nachricht + '\n';
  try {
    MailApp.sendEmail({
      to: k.an,
      subject: (speicherFehler ? '[Website – NICHT GESPEICHERT] ' : '[Website] ') +
               zeile.betreff + ' – ' + zeile.name,
      body: text,
      replyTo: zeile.email,
      name: 'Website Alkawakibi e. V.'
    });
    return true;
  } catch (fehler) {
    console.error('E-Mail fehlgeschlagen: ' + fehler);
    return false;
  }
}

function antwort_(nutzlast) {
  // Apps-Script-Webanwendungen können keine eigenen Statuscodes setzen;
  // ob es geklappt hat, steht deshalb im Feld "ok".
  return ContentService
    .createTextOutput(JSON.stringify(nutzlast))
    .setMimeType(ContentService.MimeType.JSON);
}


/* ------------------------------------------------------------ Von Hand ausführen */

/**
 * 1. Einmal ausführen: prüft die Einstellungen, legt einen Testeintrag in
 *    Supabase an und schickt (falls eingetragen) eine Test-E-Mail.
 */
function selbsttest() {
  var k = konfiguration_();
  console.log('SUPABASE_URL:        ' + (k.url || 'FEHLT'));
  console.log('SUPABASE_KEY:        ' + (k.key ? k.key.slice(0, 18) + '…' : 'FEHLT'));
  console.log('BENACHRICHTIGUNG_AN: ' + (k.an || '(keine E-Mail-Benachrichtigung)'));

  var zeile = {
    name: 'Selbsttest', email: 'test@example.org', telefon: null,
    betreff: 'Sonstiges', nachricht: 'Testeintrag aus dem Apps Script. Kann gelöscht werden.',
    einwilligung: true, quelle: 'selbsttest', user_agent: 'Apps Script'
  };
  speichern_(zeile);
  console.log('OK: Testeintrag steht in Supabase (Tabelle ' + TABELLE + ').');

  if (k.an) {
    if (benachrichtigen_(zeile, '')) {
      console.log('OK: Test-E-Mail an ' + k.an + ' verschickt.');
    } else {
      console.log('FEHLER: E-Mail konnte nicht verschickt werden.');
    }
  }
}

/**
 * 2. Einmal ausführen: richtet einen täglichen Aufruf ein, damit das
 *    kostenlose Supabase-Projekt nicht wegen Inaktivität pausiert wird.
 */
function zeitplanEinrichten() {
  ScriptApp.getProjectTriggers().forEach(function (ausloeser) {
    if (ausloeser.getHandlerFunction() === 'lebenszeichen') {
      ScriptApp.deleteTrigger(ausloeser);
    }
  });
  ScriptApp.newTrigger('lebenszeichen').timeBased().everyDays(1).atHour(4).create();
  lebenszeichen();
  console.log('OK: Täglicher Aufruf ist eingerichtet.');
}

/** Wird vom Zeitplan täglich aufgerufen. */
function lebenszeichen() {
  supabase_('rpc/kontakt_lebenszeichen', {});
}
