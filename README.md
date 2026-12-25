# زا برجر — Za Burger menu

Digital menu for **زا برجر (Za Burger)**: the full menu with prices, search, a cart with a running total, and an order that goes to the shop on WhatsApp. It installs on a phone and keeps working offline.

**Live:** https://tarek-hossam-telecom.github.io/za-burger/

Built by Tarek Hossam. This is an unofficial preview, not the shop's own page.

## How it is built

- Hand-written HTML, CSS and JavaScript, no framework and no build step.
- `menu.json` holds every item and price; `menu.js` renders it, `order.js` runs the cart.
- `sw.js` and `manifest.json` make it installable and usable offline.
- `admin/` is the owner's side: a Google Sheet with one row per item, published to the site by a Google Apps Script.
