# Sajilo Palo

**सजिलो पालो** means "easy turn". It is a queue system for one hospital, built as a BCA final year project.

Patients take a number on their phone, see when their turn is likely, and are guided from the payment window to the doctor, lab and pharmacy without standing in line.

The hospital, staff and patients are all made up.

## Install and run

You need [Node.js](https://nodejs.org) 22.15 or newer, and [Docker](https://docs.docker.com/get-docker/) for the database.

1. Get the code and open its folder.

   ```bash
   git clone https://github.com/bidheyakthapa/sajilo-palo.git
   cd sajilo-palo
   ```

2. Install the packages.

   ```bash
   npm install
   ```

3. Make your own settings file. The settings in it are fine to start with.

   ```bash
   cp .env.example .env
   ```

   For anything but a demo on your own computer, change `CHECK_IN_SECRET` to a long text that only you know. Everyone can read the one in the example, and with it they could make the QR code at home.

4. Start the database and fill it with the made-up hospital.

   ```bash
   docker compose up -d --wait
   npm run db:setup
   ```

5. Start the website, then open http://localhost:3100.

   ```bash
   npm run dev
   ```

To use another port, put it in front: `PORT=3101 npm run dev`.

### Try the QR code with a real phone

1. Connect the phone and this computer to the same Wi-Fi.
2. Find this computer's address on the Wi-Fi. `ip address` shows it on Linux, `ipconfig` on Windows and `ifconfig` on a Mac.
3. In `.env`, set `APP_URL` to that address with the port, such as `http://192.168.1.20:3100`. Then stop the website and start it again.
4. Sign in as reception (the staff numbers are in `db/seed/desks.js`), and open **Check-in code**.
5. Point the phone's camera at the code and tap the link.

If the phone cannot open the page, the firewall of this computer may be blocking the port.

### Put up a waiting room screen

Open `/screen/waiting-room` on any computer or TV and choose the department. It needs no sign-in, because it shows only numbers. The code for check-in has its own screen, at `/screen/check-in`.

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
