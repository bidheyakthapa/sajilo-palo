# Sajilo Palo

**सजिलो पालो** means "easy turn". It is a queue system for one hospital, built as a BCA final year project.

Patients take a number on their phone, see when their turn is likely, and are guided from the payment window to the doctor, lab and pharmacy without standing in line.

The hospital, staff and patients are all made up.

## Install and run

You need [Node.js](https://nodejs.org) 22.15 or newer.

1. Get the code and open its folder.

   ```bash
   git clone https://github.com/bidheyakthapa/sajilo-palo.git
   cd sajilo-palo
   ```

2. Install the packages.

   ```bash
   npm install
   ```

3. Make your own settings file. The empty settings are fine to start with.

   ```bash
   cp .env.example .env
   ```

4. Start the website, then open http://localhost:3100.

   ```bash
   npm run dev
   ```

To use another port, put it in front: `PORT=3101 npm run dev`.

## Other commands

| Command | What it does |
|---|---|
| `npm run build` | Prepares the fast version of the website |
| `npm start` | Runs the version made by `npm run build` |
| `npm run lint` | Looks for common mistakes in the code |
| `npm test` | Runs the unit tests, which need nothing else running |
| `npm run test:integration` | Runs the tests that need the database. There are none yet |
| `npm run forest` | Compares our Random Forest with simple averages. Downloads a small public dataset the first time |
