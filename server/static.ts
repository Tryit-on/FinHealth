import express, { type Express } from "express";
import fs from "fs";
import path from "path";
import { renderIndexHtml, siteOrigin } from "./seo";

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

export function serveStatic(app: Express) {
  const distPath = path.resolve(import.meta.dirname, "public");

  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  // index:false so "/" is rendered below with the canonical origin + JSON-LD injected
  app.use(express.static(distPath, { index: false }));

  const indexHtml = fs.readFileSync(path.resolve(distPath, "index.html"), "utf-8");

  // Known app routes get the SPA. Signed-in routes are kept out of search; anything else is a real 404.
  const APP_ROUTES = new Set([
    "/income", "/expenses", "/budgets", "/goals", "/debts", "/assets", "/bills", "/bank-accounts",
    "/isa-tracker", "/pension-tracker", "/tax-summary", "/advisor", "/reports", "/subscription",
    "/forgot-password", "/reset-password", "/dashboard",
  ]);
  app.use("*", (req, res) => {
    const route = req.originalUrl.split("?")[0].replace(/\/+$/, "") || "/";
    let html = renderIndexHtml(indexHtml, siteOrigin(req));
    if (route !== "/") {
      html = html
        .replace(/<meta name="robots" content="[^"]*" \/>/, '<meta name="robots" content="noindex" />')
        .replace(/<link rel="canonical"[^>]*>/, "");
    }
    const status = route === "/" || APP_ROUTES.has(route) ? 200 : 404;
    res.status(status).set({ "Content-Type": "text/html" }).end(html);
  });
}
