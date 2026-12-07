# Severn AC — concept site

A redesign concept for severnac.com: a 3D hero (the crest minted as a spinning coin over a
particle river striped like the club kit), scroll animations, a searchable record wall and a
pinned photo gallery. Content was copied from the live site on 7 Dec 2026; the live site was
not changed.

It carries a "concept, not the official site" notice and a noindex tag, so it can be shown
as an example without being mistaken for, or found in search instead of, severnac.com.

## Files
- `index.html`, `css/`, `js/`, `assets/`, `vendor/three.min.js` (three.js r149): the site as a host would serve it
- `js/records.js`: every club record as data. Edit it to update the record wall.
- `build.py`: `python3 build.py` bundles everything into `dist/severn-ac.html`, one file you can
  open on a phone or email to the committee, under 1 MB (not committed; rebuild it)

To preview the folder version, serve it (for example `python3 -m http.server` in this folder).
Opening `index.html` straight from disk blocks the 3D coin texture.

## Changes from the live site's data, to confirm with the club
- "Llyod" → "Lloyd" (track relays), "Boddingon" → "Boddington"
- LV60 1 mile date "12/5/05/24" → "10/05/24" (other Bourton Mile 2024 records are 10 May)
- V65 4 mile time "25" shown as "25:00"
- The old nav said "Cranham Boundary Chase – 2026"; this site uses the events page's 4 Sep 2027

## Before it goes live
- Photos are the club's own uploads; check everyone pictured is happy to stay on the site.
- Contact form opens the visitor's email app (no server). Swap for a form service if wanted.
- Cranham 2027 time, prices and entry link still need adding when announced.
