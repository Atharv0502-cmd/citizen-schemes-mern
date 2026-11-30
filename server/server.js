"use strict";
const env = require("./config/env");
const { connectDB } = require("./config/db");
const app = require("./app");

(async () => {
  try {
    await connectDB();
    console.log("MongoDB connected");
    const server = app.listen(env.PORT, () =>
      console.log(
        `API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`,
      ),
    );
    const stop = () => server.close(() => process.exit(0));
    process.on("SIGINT", stop);
    process.on("SIGTERM", stop);
  } catch (e) {
    console.error("Failed to start server:", e.message);
    process.exit(1);
  }
})();
