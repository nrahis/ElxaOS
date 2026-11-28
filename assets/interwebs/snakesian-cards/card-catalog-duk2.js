/* DUK Series 2 — Unnatural Habitats */
var DUK2_CARDS = [
  {
    number: "001", name: "Heavy Reading", rarity: "common",
    image: "duckling library.jpg", stats: { atk: 1, hp: 3, spd: 2 },
    flavor: "The librarian offered him a bookmark. He could use a book cart.",
    ability: { name: "Hardcover", description: "Blocks the next hit.", type: "shield", value: 1 }
  },
  {
    number: "002", name: "Kickball Rookie", rarity: "common",
    image: "duckling playground kickball.jpg", stats: { atk: 2, hp: 2, spd: 2 },
    flavor: "The ball is regulation size. The player is still growing.",
    ability: { name: "Toe Punt", description: "Deals 3 damage.", type: "damage", value: 3 }
  },
  {
    number: "003", name: "One Brave Peep", rarity: "common",
    image: "duckling as patient dr appt.jpg", stats: { atk: 1, hp: 3, spd: 2 },
    flavor: "His heart sounds fine. He'd like the sticker with the tractor on it.",
    ability: { name: "Clean Bill of Health", description: "Recovers up to 2 HP.", type: "heal", value: 2 }
  },
  {
    number: "004", name: "Self-Portrait in Yellow", rarity: "uncommon",
    image: "messy duckling art.jpg", stats: { atk: 2, hp: 4, spd: 2 },
    flavor: "The feet are an exact match. He signed the floor on his way out.",
    ability: { name: "Wet Paint", description: "Makes the opponent miss its next action.", type: "stun", value: 1 }
  },
  {
    number: "005", name: "Keyboard Regular", rarity: "uncommon",
    image: "happy silly computer work.jpg", stats: { atk: 2, hp: 3, spd: 4 },
    flavor: "Forty words a minute. All the same word.",
    ability: { name: "Caps Lock", description: "Raises own ATK by 2.", type: "buff", buffStat: "atk", value: 2 }
  },
  {
    number: "006", name: "Foam to Go", rarity: "uncommon",
    image: "barista overflow.jpg", stats: { atk: 2, hp: 4, spd: 3 },
    flavor: "Someone asked for a little extra foam. Their table is ready for a shave.",
    ability: { name: "Double Shot", description: "Raises own SPD by 2.", type: "buff", buffStat: "spd", value: 2 }
  },
  {
    number: "007", name: "Site Inspector", rarity: "uncommon",
    image: "construction stepping concrete.jpg", stats: { atk: 3, hp: 4, spd: 2 },
    flavor: "The sidewalk passed inspection. You can see exactly where the inspector stood.",
    ability: { name: "Fresh Concrete", description: "Makes the opponent miss its next action.", type: "stun", value: 1 }
  },
  {
    number: "008", name: "Shred of Evidence", rarity: "rare",
    image: "office worker shredding paper.jpg", stats: { atk: 4, hp: 4, spd: 3 },
    flavor: "He finally found the instructions for the shredder. He read nearly half.",
    ability: { name: "Crosscut", description: "Deals 6 damage.", type: "damage", value: 6 }
  },
  {
    number: "009", name: "Dispatch Duck", rarity: "rare",
    image: "police dispatch noisy.jpg", stats: { atk: 3, hp: 5, spd: 4 },
    flavor: "Every unit heard the call. One of them speaks duck.",
    ability: { name: "Send Backup", description: "Brings in the opponent's next available fighter.", type: "swap", value: 1 }
  },
  {
    number: "010", name: "Soup of the Day", rarity: "rare",
    image: "questionable cook.jpg", stats: { atk: 3, hp: 5, spd: 3 },
    flavor: "Three chefs asked for the recipe. One wanted to know what to put on the incident form.",
    ability: { name: "Taste Test", description: "An even chance to deal 7 damage or heal the opponent by 2 HP.", type: "gamble", value: 7, chance: 0.5, altValue: -2 }
  },
  {
    number: "011", name: "Doctor Oopsie", rarity: "epic",
    image: "doctor oopsie.jpg", stats: { atk: 4, hp: 7, spd: 4 },
    flavor: "He asked the nurse for a second opinion. She turned the chart right side up.",
    ability: { name: "Stitch in Time", description: "Blocks the next hit and recovers up to 3 HP.", type: "shield", value: 1, bonusHeal: 3 }
  },
  {
    number: "012", name: "Lab Partner", rarity: "epic",
    image: "chaotic lab researcher.jpg", stats: { atk: 5, hp: 6, spd: 4 },
    flavor: "Observation one: it foams. Observation two: so does the notebook.",
    ability: { name: "Chain Reaction", description: "Deals 3 damage to each opposing fighter still in play.", type: "aoe", value: 3 }
  },
  {
    number: "013", name: "First Day, Big Steps", rarity: "legendary",
    image: "duckling ready for school bus.jpg", stats: { atk: 6, hp: 8, spd: 6 },
    flavor: "The driver brought a stepladder. The smallest passenger on Route 6 has a window seat.",
    ability: { name: "One Step Up", description: "Raises own ATK, HP, and SPD by 2.", type: "buff", buffStat: "all", value: 2 }
  }
];

SERIES_CONFIG.DUK2 = {
  name: "DUK Series 2 — Unnatural Habitats",
  key: "DUK2",
  image: "./assets/interwebs/snakesian-cards/images/sets/DUK2/DUK_series2.jpg",
  banner: SERIES_CONFIG.DUK.banner,
  description: "School starts at eight. The coffee shop opens at six. The ducks of Snakesia have places to be.",
  cardCount: DUK2_CARDS.length
};

DUK2_CARDS.forEach(function(card) {
  CARD_CATALOG.push({
    ...card,
    id: "duk2_" + card.number,
    set: "DUK2",
    category: "Unnatural Habitats",
    type: card.rarity === "legendary" ? "Creature — Legendary Duck" : "Creature — Duck",
    role: "fighter"
  });
});
SERIES_LIST.push(SERIES_CONFIG.DUK2);
