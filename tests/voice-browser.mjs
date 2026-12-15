import { createRequire } from "node:module";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)("playwright");
const fixture = resolve(process.argv[2]);
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: [
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
      "--use-file-for-fake-audio-capture=" + fixture + "%noloop",
    ],
  });
  const p = await b.newPage({ viewport: { width: 360, height: 740 } });
  const click = (name) => p.getByRole("button", { name }).first().click();
  p.setDefaultTimeout(15000);
  const t = p.locator("textarea");
  try {
    p.on("pageerror", (e) => console.log(e.message));
    p.on("request", (r) => {
      if (r.url().endsWith("/api/chat"))
        throw Error("Dictation sent without review");
    });
    await p.goto(
      "http://127.0.0.1:" + Number(process.env.PORT ?? 3100) + "/login",
    );
    await click(/Rabia/);
    await click("Sign in");
    await p.getByText(/Processed on this clinic/).waitFor();
    await t.fill("Please");
    await click("Dictate message");
    await p.getByText(/Listening…/).waitFor();
    await p.waitForTimeout(2450);
    assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    await click("Stop recording");
    await p.getByText(/Review names/).waitFor({ timeout: 40000 });
    assert.match(await t.inputValue(), /Friday/i);
    await click("Undo");
    assert.equal(await t.inputValue(), "Please");
    await click("Dictate message");
    await p.getByText(/Listening…/).waitFor();
    await click("Discard recording");
    assert.equal(await t.inputValue(), "Please");
    await p.evaluate(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException("denied", "NotAllowedError");
      };
    });
    await click("Dictate message");
    await p.getByText(/Microphone access is blocked/).waitFor();
    assert.equal(await t.inputValue(), "Please");
    console.log("PASS review undo discard denied");
  } catch (e) {
    console.log(e.message.slice(0, 320));
    process.exitCode = 1;
  } finally {
    await b.close();
  }
})();
