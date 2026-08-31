import { test, expect } from "@playwright/test";

// Does the app actually come up? That is the question the preview could never
// answer on its own: a page that throws while mounting looks exactly like a
// page that is still loading.
//
// Add your own tests below. This one is the floor, not the ceiling.

test("App renders", async ({ page }) => {
  const problems = [];
  page.on("pageerror", (e) => problems.push(String(e)));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    // The test sandbox has no network, on purpose — nothing after the install
    // step can reach out. So the app's RPC calls fail here, and that says
    // nothing about whether the app works. Everything else counts.
    if (/fetch|network|ERR_|ECONN|Failed to load resource/i.test(m.text())) return;
    problems.push(m.text());
  });

  await page.goto("/");
  await expect(page.locator("#root")).not.toBeEmpty();
  expect(problems).toEqual([]);
});
