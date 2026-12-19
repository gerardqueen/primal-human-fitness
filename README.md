# Primal Human Fitness PT

A website for 12-week Olympic lifting programmes, with a members area that is the web version of the
programming app. Built the same way as Fitness Pacific: plain HTML, CSS and JavaScript, no build step.
GitHub Pages publishes it from `main` through `.github/workflows/deploy.yml`.

Live: https://gerardqueen.github.io/primal-human-fitness/ (members: `app.html`)

| File | What it is |
|---|---|
| `index.html`, `js/site.js` | Public page: 12-week chart, programme cards (from the database), how the app works, enquiry form |
| `app.html`, `js/app.js` | Members area: sign-in, Training (day view), Maxes, Account |
| `js/session.js` | Draws a session: lifts with loads from % or RPE, plates, set logging, estimated 1RM, metcons, demo videos |
| `js/coach.js` | Coach tabs (website only): Programmes builder with live athlete preview, Library, Athletes, Enquiries |
| `js/calc.js` | Maxes list, RPE chart, plate loading, dates, YouTube ids |
| `js/seed.js` | Starter movement library (with demo videos) and the three programmes, including a fully written 12-week Strength cycle |
| `js/data.js` | Reads and writes Supabase, or this browser's storage in demo mode |
| `supabase/001_schema.sql` | Tables, access rules and sign-up handling |

## Branding

Taken from the Primal Human logo: `img/logo-white.png` and `img/logo-black.png` are cut from it with a
transparent background, and `img/icon.png` is the logo's double-triangle "A" in orange and white. Headings
use Permanent Marker (rough brush lettering like the logo, still easy to read), with Barlow for text and
Barlow Condensed for numbers. Colours: black, off-white and sapphire `#2f62ad` (lighter `#5b8fe6` for text on dark), from the brand photo, with
navy `#142339` and steel `#6f8096` as supporting tones (steel marks the strength block on the chart and metcons in the app).
The grey urban camo (`img/camo-dark.svg`, a seamless 480px tile) is one continuous background behind the whole
page (`body.site`, `body.members`), so there are no panel edges between sections. The site is always dark.
The tattoo-style lines (`img/tattoo-page.svg`) are one tall, non-repeating layer over the camo. Its "signature" lines
are plotted point by point from the coaches' shoulder-to-shoulder tattoo (wispy start, curl, hooked first loop,
leaning S-bends, overhanging loop, long tail), falling top left to bottom right at about 25–30°, with fine strands
that drift apart and cross. Shorter strands in the same style sit between them at uneven gaps. Regenerate with
`python3 tools/tattoo_pattern.py` (positions in `SIGS` and `LOOSE`).

### Switching the brand colour (sapphire or yellow)

The colour is one switch at the top of `css/style.css`: `--brand`, `--brand-lit`, `--brand-ink` (text on brand
buttons) and `--tattoo` (which line layer to use). The yellow values are written in the comment above them, and
`img/tattoo-page-yellow.svg` is already made. The camo, tattoo lines and logo run through every page, the logins included.

## Demo mode (now)

`js/config.js` has no Supabase project yet, so the site runs in **demo mode**: the members page offers
"Open as the sample athlete" or "Open as the coach", with no password, and every change is kept in that
browser only. "Reset demo" in the banner starts it again.

## How it works

- **Programmes** are 12 weeks (any length can be set). Each week has up to seven days; a day is a
  session made of blocks: **lifts** (sets of reps at a % of a max or at an RPE, plus a coaching cue) and
  **metcons** (AMRAP, For time, EMOM or Intervals; movements with reps, optional % of max for barbell
  work, and notes).
- **Athletes** are put on a programme with a start date (it snaps to that week's Monday), so the app
  knows which week and day it is. They enter their maxes once; every load is worked out from them,
  rounded to their choice of 0.5, 1 or 2.5 kg, with the plates to load (20 or 15 kg bar).
- **Logging:** tap a lift to open it, then log kilos, reps and RPE for each set and tick it off. A set ticked with an
  RPE gives an estimated 1RM for the day. Metcons take a score (rounds + reps, a time, or a result) and Rx/Scaled.
  Notes go to the coach. "Last time" shows the athlete's most recent sets of that movement.
- **Demo videos:** each movement in the Library has one YouTube video, shown under its section. The 19
  lifts start with Catalyst Athletics' own exercise-library videos (the id embedded on each movement's
  page at catalystathletics.com), so every lift has the same style of demo. Conditioning movements
  (burpees, rows and so on) have no video yet: Catalyst doesn't cover them, so add one from a single
  channel on the Library tab. Until a movement has a video, athletes get a "Find a demo on YouTube" link.
- **Coach builder:** pick programme, week and day; add and reorder blocks; everything saves as you type,
  and the right-hand panel shows exactly what the athlete will see (with sample maxes). "Copy week" and
  "Copy day" save rewriting: copy week 1 to week 2, then change the percentages.
- RPE loads use the usual RPE chart, which was built for squats and pulls. It's a fair guide there, but
  only rough for the snatch and clean & jerk.

## Go live with a database (to do)

Gerard's free Supabase org already has two active projects (the free limit), so this needs either a
project in the "Gym clients (Pro)" org (about $10 a month extra compute) or a free slot.

1. Create the Supabase project (London). In SQL Editor, run `supabase/001_schema.sql`. Add the coach's
   email to `phf_coach_emails` (the file has Gerard's; there's a commented line for the coach).
2. Put the project URL and publishable key in `js/config.js` and push.
3. Authentication → URL Configuration: Site URL `https://gerardqueen.github.io/primal-human-fitness/app.html`,
   and add the same address to the redirect URLs.
4. Authentication → Emails → SMTP Settings: add a sender (Resend or Brevo). Supabase's built-in sender
   only reaches members of the Supabase organisation, so athletes wouldn't get confirmation emails.
5. Sign up on `app.html` with a coach email, open Programmes, and press **Load starter content**.

## Phone app (next)

Same as Fitness Pacific: `mobile/` will wrap `app.html` with Capacitor and build for TestFlight with
Codemagic. In the app (or `app.html?app` on the website) everyone gets the athlete view with a bottom
tab bar; programme writing stays on the website.
