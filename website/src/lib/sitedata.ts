import { SITE } from "./site";

export function refreshSite(settings: typeof SITE) {
  Object.assign(SITE, settings);
  ({ RULES_PAGE, FAQ_PAGE, SEASON_PAGE, HOME_PAGE, NEWS, CREATORS } = content());
}

export type NewsPost = (typeof SITE.news)[number];
function content() {
  const RULES_PAGE = { intro: "Community guidelines for " + SITE.name, rules: SITE.rules };

  const FAQ_PAGE = {
    joinSteps: SITE.joinSteps,
    faq: [
      { q: "What is the server address?", a: SITE.serverIp },
      {
        q: "Where do the stats come from?",
        a: "Statfyr reads statistics directly from the Minecraft server.",
      },
      { q: "Where is spawn?", a: SITE.spawn },
      { q: "What is the world border?", a: SITE.border },
      { q: "Which game mode?", a: SITE.gameMode },
      {
        q: "How do I get help?",
        a: SITE.discordUrl ? "Contact our team on Discord." : "Ask a staff member in game.",
      },
      ...SITE.faq,
    ],
  };

  const SEASON_PAGE = {
    intro: SITE.intro,
    facts: [
      { k: "World spawn", v: SITE.spawn },
      { k: "World border", v: SITE.border },
      { k: "Game mode", v: SITE.gameMode },
      { k: "Season", v: SITE.season },
    ],
  };
  const HOME_PAGE = { intro: SITE.intro };
  const NEWS = SITE.news;
  const CREATORS = SITE.creators;
  return { RULES_PAGE, FAQ_PAGE, SEASON_PAGE, HOME_PAGE, NEWS, CREATORS };
}
export let { RULES_PAGE, FAQ_PAGE, SEASON_PAGE, HOME_PAGE, NEWS, CREATORS } = content();
