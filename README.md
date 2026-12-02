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
- **No login:** the owner app opens directly. Keep the web address private (see the warning below).
  The customer tracking page only shows an order when the order number **and** phone match, and never shows the street address.

## Running it on your computer

Requires **Node.js 20 or newer**. Install the two libraries once, then start the app:

```powershell
npm install
```

```powershell
npm start
```

- Owner app: http://localhost:3000
- Customer tracking page: http://localhost:3000/track

On your computer, data is kept in the `data` folder: `meeranz.db` holds the orders and `uploads/` holds the fabric photos.
**Back up the whole `data` folder regularly.** Set `PORT` or `DATA_DIR` environment variables to change the port or the data folder.

## Deploying to Vercel

Vercel runs the app as on-demand functions and **wipes local files between requests**, so the app can't keep its data in a file there.
On Vercel it uses two online services instead (both have free tiers):

| What | Service | Settings Vercel needs |
|---|---|---|
| Orders, customers, fabrics, prices | [Turso](https://turso.tech) (online SQLite) | `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` |
| Fabric photos | Vercel Blob | `BLOB_READ_WRITE_TOKEN` (added automatically when you connect a Blob store) |

Steps:

1. **Create the database.** Sign up at turso.tech, create a database (pick a location near India, e.g. Mumbai), then copy its
   **Database URL** (starts with `libsql://`) and create an **auth token**.
2. **Import the project.** In Vercel, click *Add New → Project* and import the GitHub repository `meeranz-designer`.
   Leave the build settings as they are (`vercel.json` already sets them).
3. **Add the database settings.** Before deploying, under *Environment Variables* add `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`
   with the values from step 1. Click *Deploy*.
4. **Turn on photo storage.** In the project, open *Storage → Create → Blob*, create a store and connect it to this project.
   Then *Deployments → ⋯ → Redeploy* so the new setting is picked up.
5. Open `https://<your-project>.vercel.app`. The tables and the 12 sample fabrics are created on the first visit.
   The customer tracking page is `https://<your-project>.vercel.app/track`.

If `TURSO_DATABASE_URL` is missing the app refuses to start (rather than losing orders), and if Blob isn't connected,
adding a fabric photo shows a message saying so.

Notes:
- Vercel's free **Hobby** plan is for non-commercial use; a shop should use the **Pro** plan.
- Your local `data` folder is **not** uploaded. The online app starts empty. Fabrics and prices need to be added again there.
- **⚠ There is no login.** Anyone who has the `vercel.app` address can open the owner app and see customers' names, phone numbers
  and addresses. Don't share the address. Turn on *Settings → Deployment Protection* in Vercel, or add a login back before real customers use it.

## Files

```
server.js          Starts the app on your computer (npm start)
api/index.js       The same app as a Vercel function
vercel.json        Vercel settings: website from public/, /api/* to the function
lib/app.js         API and rules (dispatch / handover checks, prices), website files when local
lib/db.js          Database: local file or Turso, tables and upgrades
lib/constants.js   Shop details, garments & measurements, fabric metres, stitching prices, statuses
public/index.html  Owner app shell
public/app.js      Owner app (dashboard, booking form, orders, fabrics, prices, labels, WhatsApp)
public/track.*     Customer tracking page
public/styles.css  Styles
public/img/        Logo and photos from meeranzdesign.in, sample fabric swatches, sidebar pattern
```
