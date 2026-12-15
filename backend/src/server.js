import 'dotenv/config';
import { db } from './db.js';
import { createApp } from './app.js';
const port = Number(process.env.PORT || 4000);
createApp(db).listen(port, () => console.log(`SuDu Production Orders API listening on http://localhost:${port}`));
