// Genre catalogue: tone, mechanics defaults and visual theme for each genre.
// progression: "levels" (EXP/levels), "realms" (cultivation stages), "none" (realistic growth)
// supernatural: whether powers/magic exist by default.

export const GENRES = [
  { id: "classic-fantasy", name: "Classic Fantasy", icon: "⚔️", theme: "fantasy", progression: "levels", supernatural: true, currency: "Gold",
    blurb: "Magic, adventurers, monsters, kingdoms, guilds and dungeons." },
  { id: "dark-fantasy", name: "Dark Fantasy", icon: "🜏", theme: "dark", progression: "levels", supernatural: true, currency: "Crowns",
    blurb: "Fallen gods, forbidden magic, cursed kingdoms and ancient horrors." },
  { id: "isekai", name: "Isekai", icon: "🌀", theme: "isekai", progression: "levels", supernatural: true, currency: "Gold",
    blurb: "Reincarnation, summoning, otherworldly powers and hidden abilities." },
  { id: "vrmmorpg", name: "VRMMORPG", icon: "🎮", theme: "mmo", progression: "levels", supernatural: true, currency: "Gold", mmo: true,
    blurb: "Simulated players, global chat, guild wars, raids, rankings and hidden classes." },
  { id: "modern", name: "Modern World", icon: "🏙️", theme: "modern", progression: "none", supernatural: false, currency: "Dollars",
    blurb: "Careers, relationships, businesses, wealth and everyday life." },
  { id: "modern-awakening", name: "Modern Awakening", icon: "🌌", theme: "awakening", progression: "levels", supernatural: true, currency: "Won",
    blurb: "Hunters, dimensional gates, awakened humans, monsters and ranking systems." },
  { id: "cultivation", name: "Cultivation", icon: "☯️", theme: "cultivation", progression: "realms", supernatural: true, currency: "Spirit Stones",
    blurb: "Martial arts, spiritual energy, sects, immortality and heavenly tribulations." },
  { id: "zombie", name: "Zombie Apocalypse", icon: "🧟", theme: "zombie", progression: "none", supernatural: false, currency: "Scrap",
    blurb: "Survival, scavenging, settlements, infections and hostile survivors." },
  { id: "medieval-survival", name: "Medieval Survival", icon: "🛡️", theme: "medieval", progression: "none", supernatural: false, currency: "Pennies",
    blurb: "Realistic medieval society, warfare, disease, crafting and survival." },
  { id: "cyberpunk", name: "Cyberpunk", icon: "🦾", theme: "cyber", progression: "none", supernatural: false, currency: "Eddies",
    blurb: "Corporations, cybernetic enhancements, crime, hacking and futuristic cities." },
  { id: "scifi", name: "Science Fiction", icon: "🚀", theme: "scifi", progression: "none", supernatural: false, currency: "Credits",
    blurb: "Space exploration, alien civilizations, technology and interstellar warfare." },
  { id: "superhero", name: "Superhero", icon: "🦸", theme: "hero", progression: "none", supernatural: true, currency: "Dollars",
    blurb: "Superpowers, heroes, villains, organizations and secret identities." },
  { id: "kingdom", name: "Kingdom Building", icon: "👑", theme: "kingdom", progression: "none", supernatural: false, currency: "Gold",
    blurb: "Territories, armies, diplomacy, economics and political influence." },
  { id: "academy", name: "Academy Life", icon: "🎓", theme: "academy", progression: "none", supernatural: false, currency: "Allowance",
    blurb: "Schools, rivalries, examinations, competitions and personal progression." },
  { id: "crime", name: "Crime Underworld", icon: "🃏", theme: "crime", progression: "none", supernatural: false, currency: "Dollars",
    blurb: "Criminal organizations, territorial conflicts, reputation and law enforcement." },
  { id: "horror", name: "Horror", icon: "🕯️", theme: "horror", progression: "none", supernatural: true, currency: "Dollars",
    blurb: "Supernatural phenomena, psychological horror, mysteries and survival." },
  { id: "historical", name: "Historical", icon: "🏛️", theme: "historical", progression: "none", supernatural: false, currency: "Denarii",
    blurb: "Historical civilizations, warfare, politics and alternate history." },
  { id: "economic", name: "Economic Simulator", icon: "📈", theme: "economic", progression: "none", supernatural: false, currency: "Dollars",
    blurb: "Investments, businesses, unusual economic scenarios and financial empires." },
  { id: "post-apoc", name: "Post-Apocalyptic", icon: "☢️", theme: "wasteland", progression: "none", supernatural: false, currency: "Caps",
    blurb: "Collapsed civilizations, factions, scarce resources and rebuilding society." },
  { id: "custom", name: "Custom Universe", icon: "✨", theme: "custom", progression: "levels", supernatural: true, currency: "Coins",
    blurb: "Describe any universe, premise, power system or scenario you want." },
];

export const GENRE_BY_ID = Object.fromEntries(GENRES.map((g) => [g.id, g]));

export const MODES = [
  { id: "balanced", name: "Balanced RPG", desc: "Traditional progression with increasingly difficult challenges." },
  { id: "power", name: "Power Fantasy", desc: "You may hold overwhelming power. The world reacts to it rather than nerfing it." },
  { id: "hardcore", name: "Hardcore", desc: "Resources, injuries, mistakes and decisions carry serious, lasting consequences. Death is possible." },
  { id: "realistic", name: "Realistic", desc: "Grounded mechanics with no artificial game-like advantages." },
  { id: "story", name: "Story Mode", desc: "Relationships, exploration and narrative first; combat is lighter." },
  { id: "god", name: "God Mode", desc: "You define extraordinary powers and may freely change campaign rules." },
  { id: "custom", name: "Custom Mode", desc: "You set every major rule yourself." },
];
export const MODE_BY_ID = Object.fromEntries(MODES.map((m) => [m.id, m]));

const FANTASY_ATTRS = ["Strength", "Agility", "Dexterity", "Intelligence", "Vitality", "Perception", "Charisma", "Luck"];
const REAL_ATTRS = ["Fitness", "Intellect", "Charm", "Willpower", "Perception", "Luck"];

// Merge the mechanics of several genres into one campaign default.
export function mechanicsFor(genreIds) {
  const gs = genreIds.map((id) => GENRE_BY_ID[id]).filter(Boolean);
  if (!gs.length) gs.push(GENRE_BY_ID["classic-fantasy"]);
  const supernatural = gs.some((g) => g.supernatural);
  const progression = gs.some((g) => g.progression === "levels") ? "levels"
    : gs.some((g) => g.progression === "realms") ? "realms" : "none";
  const mmo = gs.some((g) => g.mmo);
  let resources, attributes;
  if (progression === "none") {
    resources = { Health: 100, Energy: 100, Stress: 100 };
    attributes = REAL_ATTRS;
    if (supernatural) resources.Power = 100;
  } else if (progression === "realms") {
    resources = { HP: 100, Qi: 100, Stamina: 100 };
    attributes = ["Strength", "Agility", "Constitution", "Comprehension", "Spirit", "Luck"];
  } else {
    resources = { HP: 100, MP: 50, SP: 100 };
    attributes = FANTASY_ATTRS;
  }
  return { supernatural, progression, mmo, resources, attributes, currency: gs[0].currency, theme: gs[0].theme };
}

export function genreNames(ids, custom) {
  const names = ids.map((id) => GENRE_BY_ID[id]?.name).filter(Boolean);
  if (custom && ids.includes("custom")) names[names.indexOf("Custom Universe")] = `Custom Universe (${custom.slice(0, 40)}${custom.length > 40 ? "…" : ""})`;
  return names.join(" + ");
}

// Short guidance per genre for the Game Master.
export const GENRE_NOTES = {
  "classic-fantasy": "Heroic fantasy: guilds with ranks, dungeons, monsters, kingdoms, magic schools. Levels and EXP fit.",
  "dark-fantasy": "Grim and dangerous. Magic has costs; gods are absent or cruel; hope is scarce and earned.",
  "isekai": "The player may come from another world. Status windows, skills and hidden abilities fit if the world rules use them. Locals don't know modern-world concepts.",
  "vrmmorpg": "A fictional VR MMORPG populated by simulated players (clearly fictional, not real users). Use mmo_chat for Global/Local/Trade/Guild chat and whispers, ranking_set for leaderboards, first-clear announcements, world bosses, guild wars, auction prices. Simulated players progress on their own.",
  "modern": "Realistic present day. No magic, levels or system messages. Progress is money, career, skills, health, relationships, reputation.",
  "modern-awakening": "Modern society with gates, hunters, rankings (E to S), hunter associations and guilds, media attention, monster cores economy.",
  "cultivation": "Cultivation realms instead of levels, sects with hierarchies, face and reputation, techniques, pills, treasures, tribulations, secret realms.",
  "zombie": "Grounded survival. Infection rules are consistent. Food, water, ammo, fuel, medicine are scarce. Other survivors are often the bigger danger.",
  "medieval-survival": "Realistic medieval life: feudal hierarchy, disease, hunger, weather, crafting, real wounds that heal slowly or fester. No magic.",
  "cyberpunk": "Megacorps, chrome, debt, gangs, netrunning, surveillance. Cyberware has costs (money, maintenance, humanity). No magic.",
  "scifi": "Ships, stations, alien civilizations, interstellar politics. Technology follows its own established limits.",
  "superhero": "Powered individuals, secret identities, hero organizations, villains, public opinion and collateral damage.",
  "kingdom": "Territory, population, food, treasury, armies, nobles, diplomacy and intrigue. Decisions play out over weeks and seasons.",
  "academy": "School terms, classes, exams, clubs, rankings, rivals, teachers, dorm life.",
  "crime": "Families and gangs, turf, debts, favors, police and informants, heat. Reputation matters.",
  "horror": "Dread over gore. Information is scarce, explanations are partial, safety is temporary.",
  "historical": "A real historical period, respected in detail, unless the player chose alternate history.",
  "economic": "Markets, businesses, contracts, interest, competitors and regulators behave plausibly; numbers stay consistent.",
  "post-apoc": "After the fall: factions, salvage, trade, ruined infrastructure, rebuilding.",
  "custom": "Follow the player's own premise exactly.",
};
