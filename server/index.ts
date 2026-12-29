import cron from "node-cron";
import { createApp } from "./app";
import { log, serveStatic } from "./static";
import { setupVite } from "./vite";
import { sendInsightEmailsForAllUsers } from "./emailNotifier";

(async () => {
  const { app, server } = await createApp();

  // Daily insight email digest — runs at 09:00 UK time every day
  cron.schedule("0 9 * * *", () => {
    log("Running daily insight email digest");
    sendInsightEmailsForAllUsers();
  }, { timezone: "Europe/London" });

  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const port = parseInt(process.env.PORT || '5000', 10);
  server.listen({ port, host: "0.0.0.0", reusePort: true }, () => {
    log(`serving on port ${port}`);
  });
})();
