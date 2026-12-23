import { describe, expect, it } from "vitest";
import { normalizeTask, validateAction } from "./ai-admin-validation";

describe("AI admin boundaries", () => {
  it("requires the admin's confirmation policy rather than autonomous changes", () => {
    const x = validateAction("update_settings", { patch: { ai_admin_autonomous: true } });
    expect(x.patch).toMatchObject({ ai_admin_autonomous: false });
  });
  it("keeps automatic forced ads disabled for moderation compliance", () => {
    const x = validateAction("update_settings", { patch: { auto_interstitial_enabled: true, ad_on_tap_enabled: true } });
    expect(x.patch).toMatchObject({ auto_interstitial_enabled: false, ad_on_tap_enabled: false });
  });
  it("requires a real Telegram identifier instead of creating fabricated leaderboard users", () => {
    expect(() => validateAction("create_player", { count: 10, name: "Fake", coins: 80000 })).toThrow();
    expect(validateAction("create_player", { telegram_id: 123456789, name: "Alex", coins: 5000 })).toEqual({ telegram_id: 123456789, name: "Alex", coins: 5000 });
  });
  it("rejects fabricated invite grants", () => {
    expect(() => validateAction("add_invites", { player: "Alex", invites: 5 })).toThrow();
  });
  it("does not allow an admin to remove their own access", () => {
    expect(() => validateAction("remove_admin", { telegram_id: 6364514229 }, 6364514229)).toThrow("You cannot remove yourself.");
  });
  it("does not require an ad to complete a normal task", () => {
    expect(normalizeTask({ title: "Daily quest", requires_ad: true }).requires_ad).toBe(false);
  });
  it("rejects invalid withdrawal states", () => {
    expect(() => validateAction("set_withdrawal_status", { withdrawal_id: "b22affc4-3528-4a33-a9d3-13b355cdb08e", status: "pending" })).toThrow();
  });
});
