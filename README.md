# Sajilo Palo

**सजिलो पालो** means "easy turn". It is a queue system for one hospital, built as a BCA final year project.

Patients take a number on their phone, see when their turn is likely, and are guided from the payment window to the doctor, lab and pharmacy without standing in line.

The hospital, staff and patients are all made up.

## Install and run

You need [Node.js](https://nodejs.org) 22.15 or newer, and [Docker](https://docs.docker.com/get-docker/) for the database. On Windows, use [WSL](https://learn.microsoft.com/windows/wsl/install), because the commands below are for Linux and Mac.

1. Get the code and open its folder.

   ```bash
   git clone https://github.com/bidheyakthapa/sajilo-palo.git
   cd sajilo-palo
   ```

2. Install the packages.

   ```bash
   npm install
   ```

3. Make your own settings file. You can leave it as it is to try the system.

   ```bash
   cp .env.example .env
   ```

4. Start the database and fill it with the made-up hospital.

   ```bash
   docker compose up -d --wait
   npm run db:setup
   ```

   The hospital has no patients in line yet. To see it full of people, run this too:

   ```bash
   npm run db:scenario busy-day
   ```

5. Start the website, then open http://localhost:3100.

   ```bash
   npm run dev
   ```

### Sign in

All of these people are made up. The PIN is the staff number and then `00`.

| Who | Number | PIN |
|---|---|---|
| Reception | 2001 | 200100 |
| Dr. Sharma | 1002 | 100200 |
| Payment window | 3001 or 3002 | 300100 or 300200 |
| Lab | 4001 | 400100 |
| Pharmacy | 5001 | 500100 |
| Admin | 9001 | 900100 |
| A patient, Sita | Phone 9800000001 | None. A code appears on the screen |

**One browser holds one sign-in.** To be two people at once, use a private window or another browser for each person.

### The next time

```bash
docker compose up -d --wait
npm run db:scenario busy-day
npm run dev
```

- **`db:scenario` deletes everything in your database** and makes it again. Leave it out to keep what you did.
- **Load the busy day on the day you need it,** best between 7:00 and 17:30. The next morning all lines are empty.
- **After you get newer code,** run `npm install` first, and do not leave out `db:scenario`. With an old database you can still sign in, but then some pages say "Something went wrong".

### Use a phone, or another computer or TV

They cannot open `localhost`, so the website needs its address on your Wi-Fi.

1. Connect everything to the same Wi-Fi.
2. Look at what `npm run dev` prints beside **Network:**, such as `http://192.168.1.20:3100`.
3. Put that address in `.env` as `APP_URL`. Then stop the website with Ctrl + C and start it again.

**To check in with a phone:** sign in as reception on your computer and open **Check-in code**. Point the phone's camera at the code and tap the link.

**To put up a waiting room screen:** on the other computer or TV, open that address with `/screen/waiting-room` at the end, and choose the department. It needs no sign-in, because it shows only numbers.

If a page does not open, the firewall of your computer may be blocking it. If it opens but stays on "Loading", `APP_URL` is not the address that you opened, or the website was not started again.

### Use another port

Put the port in front, as in `PORT=3101 npm run dev`, and change it in `APP_URL` too.

### Before real use

Change `CHECK_IN_SECRET` in `.env` to a long text that only you know. Everyone can read the one in the example, and could make the QR code at home with it.

## Other commands

| Command | What it does |
|---|---|
| `npm run build` | Prepares the fast version of the website |
| `npm start` | Runs the version made by `npm run build` |
| `npm run lint` | Looks for common mistakes in the code |
| `npm test` | Runs the unit tests, which need nothing else running |
| `npm run simulate` | Plays thousands of made-up days and compares the queue rules. Takes about a minute and a half. Add `-- --days 10000` for a longer run |
| `npm run demo` | Deletes everything in your database, then plays a morning in fast motion on the running website. Needs `ALLOW_TEST_CLOCK=true` in `.env` and `npm run dev` |
| `npm run test:integration` | Runs the tests that need the database. They make their own, so your data is safe |
| `npm run db:reset` | Deletes everything in your database and puts the made-up data back |
| `npm run db:scenario busy-day` | Resets, then fills the lines. Also `empty-day` and `least-work`. Doctors keep their usual hours if it is the right time of day, and work longer today if not: after 17:30 until 23:59, which the admin's page shows as 11:59 and does not save |
| `npm run forest` | Compares our Random Forest with simple averages. Downloads a small public dataset the first time |
