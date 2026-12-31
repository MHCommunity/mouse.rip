/** Only bonuses that change trap stats. Loot-only auras and charm upgrades don't affect catch rates. */
export interface Bonus {
  id: string;
  name: string;
  icon: string;
  power?: number;
  luck?: number;
  type?: string;
  locations?: string[];
}

export const AURAS: Bonus[] = [
  { id: 'chrome', name: 'Chrome', icon: 'chrome_aura.png', luck: 5 },
  { id: 'slayer', name: 'Slayer', icon: 'slayer_aura.png', luck: 5 },
  { id: 'lightning', name: 'Lightning', icon: 'lightning_aura.png', power: 25 },
  { id: 'winter', name: 'Winter', icon: 'winter_aura.png', luck: 5 },
  { id: 'spooky', name: 'Spooky', icon: 'spooky.webp', power: 30 },
  { id: 'millenniaura', name: 'Millenniaura', icon: 'millenniaura.png', power: 30, luck: 10 },
  { id: 'maze', name: 'A-MAZE-ing', icon: 'aura_puzzlebox.png', luck: 5, locations: ['labyrinth', 'ancient_city'] },
];

// The book grants the Rift bonus. The remaining bonuses come from individually recovered pages.
export const CODEXES: Bonus[] = [
  ...['arcane', 'draconic', 'forgotten', 'hydro', 'law', 'physical', 'shadow', 'tactical'].flatMap((type) => {
    const name = 'Folklore Motif-Index: ' + type[0].toUpperCase() + type.slice(1);
    return [
      {
        id: 'motif-' + type + '-power',
        name: name + ' Power',
        icon: 'folklore_motif_index_' + type + '_power_stat_item',
        type,
        power: 20,
      },
      {
        id: 'motif-' + type + '-luck',
        name: name + ' Luck',
        icon: 'folklore_motif_index_' + type + '_luck_stat_item',
        type,
        luck: 5,
      },
    ];
  }),
  { id: 'lucky', name: '2026 Lucky Codex', icon: '2026_lucky_codex_stat_item', luck: 1 },
  { id: 'lucky-2027', name: '2027 Lucky Codex', icon: '2027_lucky_codex_stat_item', luck: 1 },
  { id: 'valour', name: 'Codex of Valour', icon: 'codex_of_valour_stat_item', type: 'rift', power: 5 },
  { id: 'nobility', name: 'Noble Page', icon: 'codex_of_valor_nobility_page_stat_item', type: 'arcane', power: 5 },
  { id: 'eclipse', name: 'Eclipse Page', icon: 'codex_of_valor_eclipse_page_stat_item', type: 'forgotten', power: 5 },
  { id: 'dust', name: 'Dusty Page', icon: 'codex_of_valor_dust_page_stat_item', type: 'hydro', power: 5 },
  { id: 'puppetry', name: 'Puppetry Page', icon: 'codex_of_valor_puppetry_page_stat_item', type: 'physical', power: 5 },
  { id: 'thievery', name: 'Thievery Page', icon: 'codex_of_valor_thievery_page_stat_item', type: 'physical', luck: 1 },
  { id: 'magic', name: 'Magic Page', icon: 'codex_of_valor_magic_page_stat_item', type: 'shadow', power: 5 },
  { id: 'melee', name: 'Melee Page', icon: 'codex_of_valor_melee_page_stat_item', type: 'tactical', power: 5 },
  { id: 'bard', name: 'Bard Page', icon: 'codex_of_valor_bard_page_stat_item', type: 'tactical', luck: 1 },
];

export const BONUSES = new Map([...AURAS, ...CODEXES].map((bonus) => [bonus.id, bonus]));
