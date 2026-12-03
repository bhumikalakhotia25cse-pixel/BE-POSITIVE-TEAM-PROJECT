# BE POSITIVE

This local demo uses Node.js, Express, and the existing HTML pages. Use Node.js 22 or newer to match the development environment.

## Run the app

Run these commands in PowerShell from this folder.

```powershell
npm ci
npm start
```

Open <http://localhost:3000>. Inventory and donation camps use the `be_positive` database on `mongodb://127.0.0.1:27017` by default. Start MongoDB locally, or set its connection string before starting the app.

```powershell
$env:MONGODB_URI = 'your-mongodb-connection-string'
npm start
```

Set `MONGODB_DB` to choose another database. Requests and donor availability use the files in `data/`. Location lookup requires internet access and uses [Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api) for cities and the [Postal PIN Code API](https://api.postalpincode.in/pincode/110001) for six-digit Indian PINs. Donor filtering matches the city or PIN entered on the donor profile.

## Where to find each feature

| Feature | Page | Express route file |
| --- | --- | --- |
| Blood inventory | Hospital Dashboard → Blood Inventory | `routes/inventory.js` |
| Request tracker | Emergency Request → Track this request, or Hospital Dashboard → Manage Requests | `routes/requests.js` |
| Donor availability | Profile → Available to donate, or Find Blood → Available donors only | `routes/donors.js` |
| Donation camps | Donation Camps, or Hospital Dashboard → Manage Donation Camps | `routes/camps.js` |
| City and PIN lookup | Find Blood → Look up location | `routes/locations.js` |

## Project structure

```text
server.js              Express setup and app entry point
public/                HTML pages and browser assets
  css/style.css        Shared styles grouped by page and component
  js/app.js            Page setup, donor search, profile and dashboard rendering
  js/shared.js         API requests, DOM helpers and browser storage
  js/features/         Forms, request tracker, donor availability, location lookup and record manager
routes/                One Express route file per feature
lib/                   Validation, JSON storage and MongoDB helpers
data/                  Saved donor profiles and blood requests
test/app.test.js       API and browser script tests
```

Every page loads `public/js/app.js`, which imports the feature scripts. The inventory and camp forms share `record-manager.js` in the browser and `mongo-crud.js` on the server. Open the pages through `npm start` so Express can serve the frontend and the APIs from the same address.

Hospital Dashboard provides demo management controls. The app is bound to localhost and demo sign-in uses the donor's registered contact.

Run the automated checks with `npm test`.
