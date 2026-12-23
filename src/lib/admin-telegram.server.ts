import { requireAdmin } from "./admin.server";

export async function configureTelegramBot(initData: string) {
  await requireAdmin(initData);
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) throw new Error("Telegram bot token is not configured.");

  const appUrl = process.env["APP_URL"] || process.env["PUBLIC_APP_URL"];
  if (!appUrl || !/^https:\/\//i.test(appUrl)) {
    throw new Error("APP_URL must be set to the public HTTPS URL of the deployed TapStar app.");
  }
  const call = async (method: string, body: Record<string, unknown>) => {
    const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = (await response.json()) as { ok?: boolean; description?: string };
    if (!response.ok || !result.ok) {
      throw new Error(result.description || `Telegram ${method} failed.`);
    }
  };

  await Promise.all([
    call("setChatMenuButton", {
      menu_button: { type: "web_app", text: "Play TapStar", web_app: { url: appUrl } },
    }),
    call("setMyCommands", {
      commands: [
        { command: "start", description: "Open TapStar" },
        { command: "play", description: "Play and earn coins" },
      ],
    }),
    call("setMyDescription", {
      description: "Tap, complete quests, invite friends and earn rewards in TapStar.",
    }),
    call("setMyShortDescription", {
      short_description: "Tap-to-earn game with quests, boosts and rewards.",
    }),
  ]);

  return { ok: true, app_url: appUrl };
}