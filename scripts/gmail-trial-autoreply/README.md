# Free-trial confirmation email (Gmail Apps Script)

`Code.gs` runs inside the **contact.rabbitaitv** Gmail account. Every 5 minutes it
emails each new free-trial lead the setup steps (Downloader code, TV code on
WhatsApp), from that Gmail address. FormSubmit's own `_autoresponse` can't do it:
it is ignored for AJAX forms and for forms with the captcha off, which is how
`src/app/free-trial/FreeTrialForm.tsx` posts.

It only emails requests received after `install()` ran, at most once per address
every 30 days (anything already in Sent to that address counts, manual replies
included), and at most 40 emails a day. Handled requests get the Gmail label
`trial-autoreply`.

## Install (5 minutes, once)

1. In Chrome, signed in as contact.rabbitaitv, open https://script.google.com and
   click **New project**. Name it "RabbitAI trial confirmation".
2. Replace the content of `Code.gs` with this folder's `Code.gs`, then save (⌘S).
3. In the function menu pick **sendTestToMe**, click **Run** and allow the Gmail
   access Google asks for. Google warns that the app is unverified because it is
   your own script: **Advanced → Go to RabbitAI trial confirmation**. Check the
   test email in the inbox.
4. Pick **install** and click **Run**. Done: new requests get the email within
   5 minutes.

## Day to day

- **preview**: lists what would be sent now, without sending anything.
- **uninstall**: stops the emails (run **install** again to restart).
- Each run is listed under **Executions** in the left menu.
- When the steps change (Downloader code, WhatsApp number), update
  `confirmationBody_()` and the success card in `FreeTrialForm.tsx` together, then
  paste the new `Code.gs` into the project.
