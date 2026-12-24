import { createApp } from "./app.js";
import { secret } from "./auth.js";

secret(); // fail at startup, not on the first login

const port = Number(process.env.PORT ?? 4000);
createApp().listen(port, () => console.log(`API listening on port ${port}`));
