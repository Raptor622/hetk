# Events from organisers

Organisers fill in "Add your event" in Hetk. Each event becomes a row in a Google Sheet only you can open, and you get
an email. Nothing appears on Hetk until you approve it. No event, no email.

## Setting it up (once)

1. Open [script.new](https://script.new) in the Google account that should get the emails.
2. Delete what is there, paste all of `scripts/organisers.gs`, and save.
3. At the top choose **setup** and press **Run**. Google asks for permission: it is your own script, so choose
   Advanced → Go to the project → Allow. It makes the sheet and sends you a test email.
4. Press **Deploy → New deployment**, choose the type **Web app**, and set
   *Execute as:* **Me** and *Who has access:* **Anyone**. Press Deploy and copy the web app address (it ends in `/exec`).
5. Put the address between the quotes in `site/js/config.js` on `main` and commit. The form appears in Hetk a few minutes later.

The link to give organisers: `https://raptor622.github.io/hetk/#organisers`

If you change the script later, use **Deploy → Manage deployments → Edit → New version**. The address stays the same.

## Approving

Open the email, press **Look and approve**, then **Approve for Hetk**. Or tick the first column in the sheet.
It appears at the next update (twice a day). To take it off, untick it. To correct a detail, change the cell. To turn
an event down, do nothing. Replying to the email writes to the organiser.

## Privacy and abuse

- The organiser's name and email stay in your sheet and in your emails. They are never sent to Hetk or GitHub.
  The script clears them from the sheet 90 days after the event. Emails you delete yourself.
- At most 60 events are accepted and 12 emails sent a day, so spam can't flood you.
- The address in `config.js` is public. Anyone can send an event to it, but nobody can read the sheet or approve through it.
