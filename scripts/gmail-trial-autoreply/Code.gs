/**
 * RabbitAI TV: confirmation email for free-trial requests.
 *
 * Runs as a Google Apps Script inside the contact.rabbitaitv Gmail account, every
 * 5 minutes. For each new "Free Trial Request" that FormSubmit delivers, it emails
 * the customer the trial setup steps from this Gmail address. The customer then
 * knows the request arrived and can start right away, instead of sending the form
 * again (one lead sent it three times in 13 minutes while waiting).
 *
 * Why not FormSubmit's own `_autoresponse`: FormSubmit sends no autoresponse for
 * forms posted through AJAX or with the captcha turned off, and the site's form
 * does both (src/app/free-trial/FreeTrialForm.tsx).
 *
 * Guards:
 * - only requests received after install() ran (START_AT), so older leads and
 *   replies already drafted by hand are left alone;
 * - one email per address per DEDUPE_DAYS: anything already in Sent to that
 *   address (a manual reply or an earlier confirmation) means no new email;
 * - at most MAX_PER_DAY emails a day, in case a bot floods the form.
 *
 * Install and test: see README.md next to this file.
 */

var CONFIG = {
  query: 'from:submissions@formsubmit.co subject:"Free Trial Request" newer_than:2d',
  doneLabel: 'trial-autoreply',
  ownAddress: 'contact.rabbitaitv@gmail.com',
  senderName: 'RabbitAI TV',
  subject: 'Your RabbitAI TV free trial: next steps',
  dedupeDays: 30,
  maxPerDay: 40,
  everyMinutes: 5,
};

/** Run once: remembers the start time and schedules run() every 5 minutes. */
function install() {
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('START_AT')) {
    props.setProperty('START_AT', String(Date.now()));
  }
  removeTriggers_();
  ScriptApp.newTrigger('run').timeBased().everyMinutes(CONFIG.everyMinutes).create();
  label_();
  console.log('Installed. Requests received from ' +
    new Date(Number(props.getProperty('START_AT'))) + ' get a confirmation email.');
}

/** Stops the automatic emails. */
function uninstall() {
  removeTriggers_();
  console.log('Stopped: no more confirmation emails.');
}

/** Shows what run() would send right now, without sending or labelling anything. */
function preview() {
  processRequests_(true);
}

/** Called by the trigger. */
function run() {
  processRequests_(false);
}

/** Sends the confirmation to yourself, to check how it looks. */
function sendTestToMe() {
  GmailApp.sendEmail(CONFIG.ownAddress, CONFIG.subject, confirmationBody_('Test'), {
    name: CONFIG.senderName,
  });
  console.log('Test email sent to ' + CONFIG.ownAddress);
}

function processRequests_(dryRun) {
  var props = PropertiesService.getScriptProperties();
  var startAt = Number(props.getProperty('START_AT') || 0);
  if (!startAt) {
    console.log('Run install() first.');
    return;
  }
  var label = label_();
  var threads = GmailApp.search(CONFIG.query + ' -label:' + CONFIG.doneLabel, 0, 50);

  threads.forEach(function (thread) {
    var messages = thread.getMessages().filter(function (m) {
      return m.getDate().getTime() >= startAt;
    });
    if (messages.length === 0) {
      // Received before install(): handled by hand, never emailed automatically.
      if (!dryRun) thread.addLabel(label);
      return;
    }
    var request = parseRequest_(messages[messages.length - 1]);
    var skip = skipReason_(request);
    if (skip) {
      console.log((dryRun ? '[preview] ' : '') + 'Skip ' + (request.to || '?') + ': ' + skip);
      if (!dryRun) thread.addLabel(label);
      return;
    }
    if (!dryRun && !takeDailySlot_(props)) {
      console.log('Daily limit of ' + CONFIG.maxPerDay + ' reached, ' + request.to + ' waits for tomorrow.');
      return;
    }
    if (dryRun) {
      console.log('[preview] Would email ' + request.to + ' (Hi ' + request.firstName + ')');
      return;
    }
    GmailApp.sendEmail(request.to, CONFIG.subject, confirmationBody_(request.firstName), {
      name: CONFIG.senderName,
    });
    thread.addLabel(label);
    console.log('Emailed ' + request.to);
  });
}

/** Customer address and first name from a FormSubmit notification. */
function parseRequest_(message) {
  // The site sets FormSubmit's _replyto to the customer's address.
  var to = extractAddress_(message.getReplyTo());
  if (!to) {
    var match = /Email\s+([^\s<>"]+@[^\s<>"]+)/.exec(message.getPlainBody());
    to = match ? match[1] : '';
  }
  var fullName = message.getSubject().replace(/^.*Free Trial Request\s*-\s*/i, '').trim();
  return { to: to.toLowerCase(), firstName: firstName_(fullName) };
}

function extractAddress_(header) {
  if (!header) return '';
  var angle = /<([^>]+)>/.exec(header);
  return (angle ? angle[1] : header).trim();
}

function firstName_(fullName) {
  var first = (fullName.split(/\s+/)[0] || '').replace(/[^\p{L}'-]/gu, '');
  if (first.length < 2) return 'there';
  return first.charAt(0).toUpperCase() + first.slice(1);
}

function skipReason_(request) {
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(request.to)) return 'no valid address';
  if (request.to === CONFIG.ownAddress || /@formsubmit\.co$/i.test(request.to)) return 'own address';
  var sent = GmailApp.search('in:sent to:' + request.to + ' newer_than:' + CONFIG.dedupeDays + 'd', 0, 1);
  if (sent.length > 0) return 'already emailed in the last ' + CONFIG.dedupeDays + ' days';
  return '';
}

function takeDailySlot_(props) {
  var today = Utilities.formatDate(new Date(), 'UTC', 'yyyy-MM-dd');
  var count = props.getProperty('DAY') === today ? Number(props.getProperty('DAY_COUNT') || 0) : 0;
  if (count >= CONFIG.maxPerDay) return false;
  props.setProperties({ DAY: today, DAY_COUNT: String(count + 1) });
  return true;
}

function confirmationBody_(firstName) {
  // Same steps as the success card on rabbitaitv.com/free-trial: keep both in line.
  return [
    'Hi ' + firstName + ',',
    '',
    'Thank you for your free trial request, we received it.',
    '',
    'Your 24-hour free trial takes about 5 minutes to set up:',
    '1. On your Fire TV Stick or Android TV box, install the Downloader app (Amazon Appstore or Google Play).',
    '2. Open Downloader, enter the code 9234307 and install 4Klive, our free player.',
    '3. Open 4Klive: it shows a TV code.',
    '4. Send us that TV code on WhatsApp and we activate your trial in minutes: https://wa.me/17575357760',
    '',
    'Using a Samsung or LG TV, an Apple TV or a phone? Reply to this email with your device and we will send you the right setup.',
    '',
    'Best regards,',
    'RabbitAI TV team',
  ].join('\n');
}

function label_() {
  return GmailApp.getUserLabelByName(CONFIG.doneLabel) || GmailApp.createUserLabel(CONFIG.doneLabel);
}

function removeTriggers_() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'run') ScriptApp.deleteTrigger(t);
  });
}
