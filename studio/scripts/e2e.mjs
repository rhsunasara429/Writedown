import { chromium } from "playwright";

const KEY = process.env.GEMINI_KEY;
if (!KEY) throw new Error("Set GEMINI_KEY");

const browser = await chromium.launch({ channel: "msedge", headless: true });
const context = await browser.newContext({
  acceptDownloads: true,
  viewport: { width: 1440, height: 900 },
});
const page = await context.newPage();

page.on("pageerror", (error) => console.log("PAGE EXCEPTION:", error.message));

await page.goto("http://localhost:3000", { waitUntil: "networkidle" });

await page.waitForSelector('input[type="password"]', { timeout: 30000 });
await page.fill('input[type="password"]', KEY);
await page.click('button:has-text("Save key")');

await page.click('button:has-text("+ New agent")');
await page.waitForSelector('textarea[placeholder^="Example"]');
await page.fill(
  'textarea[placeholder^="Example"]',
  "An agent that makes clean college PPTs from my notes."
);
await page.click('button:has-text("Build my agent")');

await page.waitForSelector('textarea[placeholder^="Message"]', { timeout: 300000 });
console.log("agent created");

await page.fill('textarea[placeholder^="Message"]', "Make a 6 slide PPT on renewable energy.");
await page.keyboard.press("Enter");

await page.waitForSelector('button:has-text("Download")', { timeout: 300000 });
console.log("artifact ready");
await page.screenshot({ path: "e2e-chat.png" });

const downloadPromise = page.waitForEvent("download", { timeout: 180000 });
await page.click('button:has-text("Download")');
const download = await downloadPromise;
await download.saveAs("e2e-deck.pptx");
console.log("downloaded:", download.suggestedFilename());

await browser.close();
