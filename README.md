# Meeranz Design – Order & Delivery Tracker

A small web app for **Meeranz Design (T. Nagar, Chennai)** to record each customer's garments, fabric and
measurements, **where each order must go**, and the order's status from booking to delivery.

It was built after a real mix-up: five family members booked together, and each had a different delivery plan
(one store pickup, one delivery to Chennai, one to Chengalpattu…). The plan was to "collect the addresses by phone
later". That never happened, and every outfit was sent to one person's address.

## How the app prevents that mix-up

| Problem | What the app does |
|---|---|
| Addresses "collected later" and forgotten | Every person must choose **Collect from store** or **Home delivery** at booking. Home delivery needs the full address and pincode, unless "address later" is ticked. In that case the order shows in red under **Needs attention** until the address is collected. |
| A group booking treated as one parcel | Each person gets **their own order number**, measurements and destination. The group page and every order page show "Booked together with…" to remind the owner that each parcel is separate. |
| Wrong address typed or misheard | Before saving, a **"Check where each order goes"** screen lists every person and destination to read out to the customers. Addresses taken later by phone stay **unconfirmed** until the customer replies YES on WhatsApp. |
| Wrong parcel sent | An order **cannot be dispatched** unless its address is collected and confirmed, **and** the packer types the pincode written on the parcel label. If the pincode doesn't match, it is blocked. |
| Wrong order handed over at the counter | A store-pickup order can only be marked *Collected* after entering the **last 4 digits of the customer's phone**. |
| Customer doesn't know the status | The owner can send a WhatsApp message with one click (booking confirmation, address check, status updates). The customer gets a **tracking page** (`/track`) and sees their status with their order number and phone. |

## Features

- **Fabric library with photos:** on the *Fabrics* page, photograph each fabric bolt with the phone camera and add its name, code, material, colour and price per metre.
  When booking, tap **Choose fabric** and the customer points at the photo they want (or pick *Customer's own fabric*).
  The fabric is copied onto the order, so later edits to the library never change old orders. Mark fabrics *out of stock* to hide them.
  12 sample swatches are included to start with. Replace them with photos of your real stock.
- **Garments:** shirt, short kurta/casual shirt, pant/trouser, kurta, pyjama/churidar, coat/blazer/suit jacket, waistcoat, sherwani, Indo-Western/Jodhpuri, other.
  Each type has its own full measurement list (e.g. shirt 15, coat 20, sherwani 20), with a "How to measure" guide and separate style choices (pleat, vent, button position…), plus fit and style notes.
- **Fabric metres** are suggested automatically from the garment type, the person's size and length, age and quantity (for 58–60 inch fabric). Staff can type their own amount.
- **Prices:** each garment's cost = stitching charge × qty + fabric metres × the fabric's price per metre. Default stitching charges (shirt ₹600, pant ₹450, …) are set on the *Prices* page.
  The order total, advance and balance update live, and a different total can be typed for a discount.
- **Works on any screen:** phone (bottom tab bar), tablet (slim icon sidebar) and laptop/desktop (full sidebar).
- **Age** of each person is recorded at booking (required). It helps with kids' outfits and fit.
- **Returning customers:** type a phone number and their name, age (adjusted for the time passed) and saved measurements can be filled in automatically.
- **Status flow:** Booked → Cutting → Stitching → Trial/Fitting → Ready → Dispatched (home delivery only) → Delivered/Collected, or Cancelled.
  Every change is logged with a time and a note.
- **Today dashboard:** needs attention (missing/unconfirmed address, overdue), ready to dispatch (with destination), ready for pickup, due in 3 days.
- **Search** by name, phone, order number, city or group name.
- **Printable parcel label** with large order number, receiver and address.
- Owner password login. The tracking page is public but only shows an order when the order number **and** phone match, and it never shows the street address.

## Running it

Requires **Node.js 22.5 or newer** (it uses Node's built-in SQLite). There is nothing to install.

```powershell
node server.js
```

- Owner app: http://localhost:3000. The first visit asks you to create the owner password.
- Customer tracking page: http://localhost:3000/track

All data is kept in the `data` folder: `meeranz.db` holds the orders and `uploads/` holds the fabric photos. **Back up the whole `data` folder regularly.** Set `PORT` or `DATA_DIR` environment variables to change the port or the data folder.

You may see an `ExperimentalWarning: SQLite` message when the server starts. It is harmless.

**Forgot the owner password?** Run `node reset-password.js` in this folder. It clears the password and logs everyone out
(orders, fabrics and prices are kept). The next time the app is opened it asks for a new password.

## Putting it online

On `localhost`, only the shop computer can use it, and the tracking links in WhatsApp messages won't open on customers' phones.
To let customers track their orders and use the app from the owner's phone, host it on a small server
(any VPS or a Node host with a persistent disk, e.g. Railway, Render, Fly.io) behind HTTPS. Then link
`https://<your-domain>/track` from meeranzdesign.in (for example a "Track your order" button).

## Files

```
server.js          API, login, rules (dispatch / handover checks), static files
lib/db.js          SQLite schema
lib/constants.js   Shop details, garment types & measurement fields, statuses
public/index.html  Owner app shell
public/app.js      Owner app (dashboard, booking form, orders, labels, WhatsApp)
public/track.*     Customer tracking page
public/styles.css  Styles
public/img/        Logo and photos from meeranzdesign.in, sample fabric swatches
```
