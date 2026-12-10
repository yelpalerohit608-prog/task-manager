const { openDb, seedIfEmpty } = require('./db');
const { createApp } = require('./app');

const db = openDb();
seedIfEmpty(db);
const port = process.env.PORT || 3000;
createApp(db).listen(port, () => console.log(`Task Manager running at http://localhost:${port}`));
