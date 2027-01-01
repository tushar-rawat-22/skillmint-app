import {
  ACCOUNT_A,
  PROVIDER_ORIGIN,
  SYNTHETIC_PASSWORD,
  expect,
  test,
} from "./support/runtime";

const TURNSTILE_SCRIPT =
  "https://challenges.cloudflare.com/turnstile/v0/api.js";

const VIEWPORTS = [
  { width: 1440, height: 1000 },
  { width: 390, height: 844 },
  { width: 320, height: 720 },
] as const;

test(
  "@turnstile login requires a fresh challenge and forwards it to password authentication",
  async ({ page, provider }) => {
    await page.route(TURNSTILE_SCRIPT, async (route) => {
      await route.fulfill({
        contentType: "text/javascript",
        body: "window.turnstile = { reset: () => { window.__syntheticTurnstileResets = (window.__syntheticTurnstileResets || 0) + 1; } };",
      });
    });

    await page.goto("/login");
    await page.getByLabel("Email").fill("account-a@example.test");
    await page.getByLabel("Password").fill("synthetic-password");

    const widget = page.locator(".cf-turnstile");
    const submit = page.getByRole("button", { name: "Log in" });

    await expect(widget).toHaveAttribute(
      "data-callback",
      "skillmintLoginTurnstileSuccess",
    );
    await expect(submit).toBeDisabled();

    await page.evaluate(() => {
      window.skillmintLoginTurnstileSuccess("consumed-login-token");
    });
    await expect(submit).toBeEnabled();
    await submit.click();

    await expect(page).toHaveURL(/\/auth\/persona$/);
    expect(provider.latestLoginBody()).toMatchObject({
      gotrue_meta_security: {
        captcha_token: "consumed-login-token",
      },
    });
    expect(
      await page.evaluate(() => window.__syntheticTurnstileResets),
    ).toBe(1);
  },
);

test(
  "@turnstile login sanitizes captcha_failed and consumes the invalid challenge before retry",
  async ({ page, provider }) => {
    provider.loginMode = "captcha-failed";
    await page.route(TURNSTILE_SCRIPT, async (route) => {
      await route.fulfill({
        contentType: "text/javascript",
        body: "window.turnstile = { reset: () => { window.__syntheticTurnstileResets = (window.__syntheticTurnstileResets || 0) + 1; } };",
      });
    });

    await page.goto("/login");
    await page.getByLabel("Email").fill(ACCOUNT_A.email);
    await page.getByLabel("Password").fill(SYNTHETIC_PASSWORD);
    await page.evaluate(() => {
      window.skillmintLoginTurnstileSuccess("first-login-token");
    });
    await page.getByRole("button", { name: "Log in" }).click();

    await expect(page.locator("form").getByRole("alert")).toContainText(
      "Security check was used. Complete a new challenge before retrying.",
    );
    await expect(page.getByText("RAW_SYNTHETIC_CAPTCHA_PROVIDER_DETAIL")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Log in" })).toBeDisabled();
    expect(await page.evaluate(() => window.__syntheticTurnstileResets)).toBe(1);
    expect(provider.count("auth:login", ACCOUNT_A.id)).toBe(1);

    provider.loginMode = "success";
    await page.evaluate(() => {
      window.skillmintLoginTurnstileSuccess("fresh-login-token");
    });
    await page.getByRole("button", { name: "Log in" }).click();

    await expect(page).toHaveURL(/\/auth\/persona$/);
    expect(provider.latestLoginBody()).toMatchObject({
      gotrue_meta_security: {
        captcha_token: "fresh-login-token",
      },
    });
    expect(await page.evaluate(() => window.__syntheticTurnstileResets)).toBe(2);
  },
);

test(
  "@turnstile login challenge stays responsive and announces expiry and runtime failure",
  async ({ page }) => {
    await page.route(TURNSTILE_SCRIPT, async (route) => {
      await route.fulfill({
        contentType: "text/javascript",
        body: `(() => {
          const mount = () => {
            document.querySelectorAll('.cf-turnstile').forEach((widget) => {
              const challenge = document.createElement('div');
              challenge.dataset.syntheticTurnstile = 'true';
              challenge.style.width = '300px';
              challenge.style.height = '65px';
              widget.append(challenge);
            });
          };
          if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', mount, { once: true });
          } else {
            mount();
          }
        })();`,
      });
    });

    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      await page.goto("/login");

      const widget = page.locator(".cf-turnstile");
      const submit = page.getByRole("button", { name: "Log in" });
      await expect(widget).toHaveAttribute("data-size", "flexible");
      await expect(
        widget.locator('[data-synthetic-turnstile="true"]'),
      ).toBeVisible();
      await expect(submit).toBeDisabled();
      await expect(page.locator("body")).toHaveJSProperty(
        "scrollWidth",
        viewport.width,
      );

      await page.evaluate(() => {
        window.skillmintLoginTurnstileSuccess("expiring-login-token");
        window.skillmintLoginTurnstileExpired();
      });
      await expect(submit).toBeDisabled();
      await expect(page.locator("form").getByRole("alert")).toContainText(
        "Security check expired. Complete it again to continue.",
      );

      await page.evaluate(() => {
        window.skillmintLoginTurnstileSuccess("failing-login-token");
        window.skillmintLoginTurnstileError();
      });
      await expect(submit).toBeDisabled();
      await expect(page.locator("form").getByRole("alert")).toContainText(
        "Security check failed. Reload this page to try again.",
      );
    }
  },
);

test(
  "@turnstile a blocked login challenge explains the failure at 320px",
  async ({ page }) => {
    await page.route(TURNSTILE_SCRIPT, async (route) => {
      await route.abort("failed");
    });

    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto("/login");

    await expect(page.getByRole("button", { name: "Log in" })).toBeDisabled();
    await expect(page.locator("form").getByRole("alert")).toContainText(
      "Security check could not load. Check your connection or browser settings, then reload this page.",
    );
    await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 320);
  },
);

test(
  "@turnstile password account-deletion reauthentication requires and forwards a fresh challenge",
  async ({ page, provider }) => {
    await page.route(TURNSTILE_SCRIPT, async (route) => {
      await route.fulfill({
        contentType: "text/javascript",
        body: `window.turnstile = {
          render: (container, options) => {
            window.__syntheticAccountDeleteTurnstile = options;
            container.dataset.syntheticTurnstile = 'true';
            return 'synthetic-account-delete-widget';
          },
          reset: (widgetId) => {
            if (widgetId === 'synthetic-account-delete-widget') {
              window.__syntheticAccountDeleteResets = (window.__syntheticAccountDeleteResets || 0) + 1;
            }
          },
          remove: () => {}
        };`,
      });
    });
    await page.route("**/api/account/delete", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, deleted: true }),
      });
    });
    await page.request.post(`${PROVIDER_ORIGIN}/rest/v1/account_personas`, {
      data: { user_id: ACCOUNT_A.id, persona: "CANDIDATE" },
    });

    await page.goto("/login");
    await page.getByLabel("Email").fill(ACCOUNT_A.email);
    await page.getByLabel("Password").fill(SYNTHETIC_PASSWORD);
    await page.evaluate(() => {
      window.skillmintLoginTurnstileSuccess("login-challenge-token");
    });
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.goto("/settings/data");
    await page.getByRole("button", { name: "Delete SkillMint account" }).click();

    const dialog = page.getByRole("dialog");
    const confirm = dialog.getByRole("button", {
      name: "Delete SkillMint account",
      exact: true,
    });
    await expect(
      dialog.getByLabel("Account deletion security check"),
    ).toHaveAttribute("data-synthetic-turnstile", "true");
    await page.getByLabel("Current password").fill(SYNTHETIC_PASSWORD);
    await page.getByLabel("Type DELETE MY ACCOUNT").fill("DELETE MY ACCOUNT");
    await expect(confirm).toBeDisabled();

    await page.evaluate(() => {
      const challenge = window.__syntheticAccountDeleteTurnstile;
      if (!challenge) throw new Error("Synthetic deletion challenge did not render");
      challenge["expired-callback"]();
    });
    await expect(dialog.getByRole("alert")).toContainText(
      "Account deletion security check expired. Complete it again to continue.",
    );
    await expect(confirm).toBeDisabled();

    await page.evaluate(() => {
      const challenge = window.__syntheticAccountDeleteTurnstile;
      if (!challenge) throw new Error("Synthetic deletion challenge did not render");
      challenge.callback("token-before-runtime-error");
      challenge["error-callback"]();
    });
    await expect(dialog.getByRole("alert")).toContainText(
      "Account deletion security check failed. Close and reopen this dialog to try again.",
    );
    await expect(confirm).toBeDisabled();

    provider.loginMode = "reject";
    await page.evaluate(() => {
      const challenge = window.__syntheticAccountDeleteTurnstile;
      if (!challenge) throw new Error("Synthetic deletion challenge did not render");
      challenge.callback("consumed-account-delete-token");
    });
    await expect(confirm).toBeEnabled();
    await confirm.click();
    await expect(dialog.getByRole("alert")).toContainText(
      "Account deletion security check was used. Complete a new challenge before retrying.",
    );
    await expect(confirm).toBeDisabled();
    expect(await page.evaluate(() => window.__syntheticAccountDeleteResets)).toBe(1);

    provider.loginMode = "success";
    await page.getByLabel("Current password").fill(SYNTHETIC_PASSWORD);
    await page.evaluate(() => {
      const challenge = window.__syntheticAccountDeleteTurnstile;
      if (!challenge) throw new Error("Synthetic deletion challenge did not render");
      challenge.callback("fresh-delete-token");
    });
    await expect(confirm).toBeEnabled();
    await confirm.click();

    await expect(page.getByRole("status")).toContainText(
      "Account access was deleted",
    );
    expect(provider.latestLoginBody()).toMatchObject({
      gotrue_meta_security: {
        captcha_token: "fresh-delete-token",
      },
    });
    expect(await page.evaluate(() => window.__syntheticAccountDeleteResets)).toBe(2);
  },
);

test(
  "@turnstile a blocked account-deletion challenge is announced and fails closed",
  async ({ page }) => {
    await page.route(TURNSTILE_SCRIPT, async (route) => {
      await route.abort("failed");
    });
    await page.request.post(`${PROVIDER_ORIGIN}/rest/v1/account_personas`, {
      data: { user_id: ACCOUNT_A.id, persona: "CANDIDATE" },
    });

    await page.goto("/login");
    await page.getByLabel("Email").fill(ACCOUNT_A.email);
    await page.getByLabel("Password").fill(SYNTHETIC_PASSWORD);
    await page.evaluate(() => {
      window.skillmintLoginTurnstileSuccess("synthetic-login-token");
    });
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.goto("/settings/data");
    await page.getByRole("button", { name: "Delete SkillMint account" }).click();
    const dialog = page.getByRole("dialog");
    await page.getByLabel("Current password").fill(SYNTHETIC_PASSWORD);
    await page.getByLabel("Type DELETE MY ACCOUNT").fill("DELETE MY ACCOUNT");

    await expect(dialog.getByRole("alert")).toContainText(
      "Account deletion security check could not load. Check your connection or browser settings, then reopen this dialog.",
    );
    await expect(
      dialog.getByRole("button", {
        name: "Delete SkillMint account",
        exact: true,
      }),
    ).toBeDisabled();
  },
);

test(
  "@turnstile recovery challenge stays responsive and fails closed across token lifecycle states",
  async ({ page }) => {
    await page.route(TURNSTILE_SCRIPT, async (route) => {
      await route.fulfill({
        contentType: "text/javascript",
        body: `(() => {
          const mount = () => {
            document.querySelectorAll('.cf-turnstile').forEach((widget) => {
              const challenge = document.createElement('div');
              challenge.dataset.syntheticTurnstile = 'true';
              challenge.style.width = '300px';
              challenge.style.height = '65px';
              widget.append(challenge);
            });
          };
          if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', mount, { once: true });
          } else {
            mount();
          }
        })();`,
      });
    });

    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      await page.goto("/forgot-password");

      const widget = page.locator(".cf-turnstile");
      const submit = page.getByRole("button", {
        name: "Send reset link",
      });

      await expect(widget).toHaveAttribute("data-size", "flexible");
      await expect(
        widget.locator('[data-synthetic-turnstile="true"]'),
      ).toBeVisible();
      await expect(submit).toBeDisabled();
      await expect(page.locator("body")).toHaveJSProperty(
        "scrollWidth",
        viewport.width,
      );

      await page.evaluate(() => {
        window.skillmintTurnstileSuccess("synthetic-turnstile-token");
      });
      await expect(submit).toBeEnabled();

      await page.evaluate(() => {
        window.skillmintTurnstileExpired();
      });
      await expect(submit).toBeDisabled();

      expect(await widget.getAttribute("data-error-callback")).toBe(
        "skillmintTurnstileError",
      );
      await page.evaluate(() => {
        window.skillmintTurnstileSuccess("synthetic-turnstile-token");
        window.skillmintTurnstileExpired();
      });
      await expect(submit).toBeDisabled();
    }
  },
);


test(
  "@turnstile a blocked challenge script explains the failure while recovery remains disabled",
  async ({ page }) => {
    await page.route(TURNSTILE_SCRIPT, async (route) => {
      await route.abort("failed");
    });

    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto("/forgot-password");

    await expect(
      page.getByRole("button", { name: "Send reset link" }),
    ).toBeDisabled();
    await expect(page.locator("form").getByRole("alert")).toContainText(
      "Security check could not load. Check your connection or browser settings, then reload this page.",
    );
    await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 320);
  },
);



test(
  "@turnstile a widget runtime error explains blocked recovery at 320px",
  async ({ page }) => {
    await page.route(TURNSTILE_SCRIPT, async (route) => {
      await route.fulfill({
        contentType: "text/javascript",
        body: "",
      });
    });

    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto("/forgot-password");

    await expect(page.locator(".cf-turnstile")).toHaveAttribute(
      "data-error-callback",
      "skillmintTurnstileError",
    );
    await page.evaluate(() => {
      window.skillmintTurnstileSuccess("token-before-runtime-error");
    });
    await expect(
      page.getByRole("button", { name: "Send reset link" }),
    ).toBeEnabled();
    await page.evaluate(() => {
      window.skillmintTurnstileError();
    });
    await expect(
      page.getByRole("button", { name: "Send reset link" }),
    ).toBeDisabled();
    await expect(page.locator("form").getByRole("alert")).toContainText(
      "Security check failed. Reload this page to try again.",
    );
    await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 320);
  },
);

test(
  "@turnstile a signup widget runtime error explains blocked account creation at 320px",
  async ({ page }) => {
    await page.route(TURNSTILE_SCRIPT, async (route) => {
      await route.fulfill({
        contentType: "text/javascript",
        body: "",
      });
    });

    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto("/signup");

    await expect(page.locator(".cf-turnstile")).toHaveAttribute(
      "data-error-callback",
      "skillmintSignupTurnstileError",
    );
    await page.evaluate(() => {
      window.skillmintSignupTurnstileSuccess("token-before-runtime-error");
    });
    await expect(
      page.getByRole("button", { name: "Create account" }),
    ).toBeEnabled();
    await page.evaluate(() => {
      window.skillmintSignupTurnstileError();
    });
    await expect(
      page.getByRole("button", { name: "Create account" }),
    ).toBeDisabled();
    await expect(page.locator("form").getByRole("alert")).toContainText(
      "Security check failed. Reload this page to try again.",
    );
    await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 320);
  },
);



test(
  "@turnstile a signup script-load failure explains blocked account creation at 320px",
  async ({ page }) => {
    await page.route(TURNSTILE_SCRIPT, async (route) => {
      await route.abort("failed");
    });

    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto("/signup");

    const submit = page.getByRole("button", { name: "Create account" });
    await expect(submit).toBeDisabled();
    await expect(page.locator("form").getByRole("alert")).toContainText(
      "Security check could not load. Check your connection or browser settings, then reload this page.",
    );
    await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 320);
  },
);

test(
  "@turnstile signup consumes its challenge before retrying a failed request",
  async ({ page, provider }) => {
    await page.route(TURNSTILE_SCRIPT, async (route) => {
      await route.fulfill({
        contentType: "text/javascript",
        body: "window.turnstile = { reset: () => { window.__syntheticTurnstileResets = (window.__syntheticTurnstileResets || 0) + 1; } };",
      });
    });

    provider.signupMode = "reject";
    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto("/signup");
    await page.getByLabel("Email").fill("account-a@example.test");
    await page.getByLabel("Password").fill("synthetic-password");
    const submit = page.getByRole("button", { name: "Create account" });

    await page.evaluate(() => {
      window.skillmintSignupTurnstileSuccess("consumed-signup-token");
    });
    await expect(submit).toBeEnabled();
    await submit.click();

    await expect(
      page.getByText("Account creation could not be completed. Please try again."),
    ).toBeVisible();
    expect(provider.count("auth:signup")).toBe(1);
    await expect(submit).toBeDisabled();
    expect(
      await page.evaluate(() => window.__syntheticTurnstileResets),
    ).toBe(1);

    provider.signupMode = "success";
    await page.evaluate(() => {
      window.skillmintSignupTurnstileSuccess("fresh-signup-token");
    });
    await expect(submit).toBeEnabled();
    await submit.click();
    await expect(page).toHaveURL("http://127.0.0.1:3100/auth/persona");
    expect(provider.count("auth:signup")).toBe(2);
  },
);

test(
  "@turnstile a recovery request consumes its challenge before any retry",
  async ({ page, provider }) => {
    await page.route(TURNSTILE_SCRIPT, async (route) => {
      await route.fulfill({
        contentType: "text/javascript",
        body: "window.turnstile = { reset: () => { window.__syntheticTurnstileResets = (window.__syntheticTurnstileResets || 0) + 1; } };",
      });
    });

    provider.passwordResetMode = "reject";
    await page.goto("/forgot-password");
    await page.getByLabel("Email").fill("account-a@example.test");
    const submit = page.getByRole("button", { name: "Send reset link" });

    await page.evaluate(() => {
      window.skillmintTurnstileSuccess("consumed-token");
    });
    await expect(submit).toBeEnabled();
    await submit.click();

    await expect(
      page.getByText("We could not send a reset link. Please try again."),
    ).toBeVisible();
    expect(provider.count("auth:password-reset")).toBe(1);
    await expect(submit).toBeDisabled();
    expect(
      await page.evaluate(() => window.__syntheticTurnstileResets),
    ).toBe(1);

    provider.passwordResetMode = "success";
    await page.evaluate(() => {
      window.skillmintTurnstileSuccess("fresh-token");
    });
    await expect(submit).toBeEnabled();
    await submit.click();
    await expect(
      page.getByText(
        "If an account exists for that email, a password reset link will be sent.",
      ),
    ).toBeVisible();
    expect(provider.count("auth:password-reset")).toBe(2);
    await expect(submit).toBeDisabled();
  },
);

test(
  "@turnstile recovery consumes its token even when widget reset throws",
  async ({ page, provider }) => {
    await page.route(TURNSTILE_SCRIPT, async (route) => {
      await route.fulfill({
        contentType: "text/javascript",
        body: "window.turnstile = { reset: () => { throw new Error('synthetic-reset-failure'); } };",
      });
    });
    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto("/forgot-password");
    await page.getByLabel("Email").fill(ACCOUNT_A.email);
    const submit = page.getByRole("button", { name: "Send reset link" });
    await page.evaluate(() => window.skillmintTurnstileSuccess("first-opaque-token"));
    await expect(submit).toBeEnabled();
    await submit.click();
    await expect(page.getByRole("status")).toContainText("If an account exists");
    await expect(submit).toBeDisabled();
    expect(provider.count("auth:password-reset")).toBe(1);
    // Native form submission must still fail closed after the consumed token.
    await page.locator("form").evaluate((form) => (form as HTMLFormElement).requestSubmit());
    await expect(page.locator("form").getByRole("alert")).toContainText("Please complete the security check");
    expect(provider.count("auth:password-reset")).toBe(1);
    await expect(page.getByText("synthetic-reset-failure")).toHaveCount(0);
    await page.evaluate(() => window.skillmintTurnstileSuccess("second-opaque-token"));
    await expect(submit).toBeEnabled();
    await submit.click();
    await expect(page.getByRole("status")).toContainText("If an account exists");
    await expect(submit).toBeDisabled();
    expect(provider.count("auth:password-reset")).toBe(2);
    expect(provider.latestPasswordResetBody()).toMatchObject({
      gotrue_meta_security: { captcha_token: "second-opaque-token" },
    });
  },
);

declare global {
  interface Window {
    __syntheticTurnstileResets?: number;
    skillmintTurnstileExpired: () => void;
    skillmintTurnstileError: () => void;
    skillmintTurnstileSuccess: (token: string) => void;
    skillmintSignupTurnstileError: () => void;
    skillmintSignupTurnstileSuccess: (token: string) => void;
    skillmintLoginTurnstileError: () => void;
    skillmintLoginTurnstileExpired: () => void;
    skillmintLoginTurnstileSuccess: (token: string) => void;
    __syntheticAccountDeleteTurnstile?: {
      callback: (token: string) => void;
      "expired-callback": () => void;
      "error-callback": () => void;
    };
    __syntheticAccountDeleteResets?: number;
  }
}
