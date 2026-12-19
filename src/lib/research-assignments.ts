import records from '@/data/research-assignments.json';

// https://api.mouse.rip/library-assignments supplies the eight permanent envelopes.
// The game's item records also pair old event envelopes with their quests. Keep them
// out of the Library's unlock list, even when both items have the same display name.
export const researchEnvelopes = new Map(records.map((entry) => [entry.type, entry]));
export const researchQuests = new Map(
  records.flatMap((entry) => entry.assignments.map((quest) => [quest.type, entry] as const)),
);
export const libraryResearch = records.filter((entry) => entry.points !== undefined);

export const assignmentNotes: Record<string, string> = {
  library_catalog_quest_item:
    'Catch one of each in the Crystal Library. You need Bookborn, Effervescent, Explorator, Flutterby, Infiltrator, Pocketwatch, and Walker.',
  library_mice_research_quest_item:
    'Check the quantities on your assignment. The first two targets need one catch each. The next three need two each.',
  seasonalgardenresearch_quest_item:
    'Check the season in the Seasonal Garden before you travel. Each season brings a different set of targets.',
  mystickingresearch_quest_item:
    'Finish the Seasonal Garden tasks before entering Zugzwang’s Tower. Follow the Mystic side to the king.',
  techkingresearch_quest_item:
    'Finish the Seasonal Garden tasks before entering Zugzwang’s Tower. Follow the Technic side to the king.',
  furoma_research_quest_item:
    'Start in the Training Grounds, then check the trap and bait requirements for your targets in the Dojo.',
  pagoda_research_quest_item:
    'Hunt the three schools in the Dojo before moving on to the Masters in the Meditation Room.',
  pagoda_advanced_research_quest_item:
    'Plan for eight catches of each Master in the Meditation Room before the final hunt for the Dojo Sensei.',
  mystic_advanced_research_quest_item:
    'Build your amplifier in the Seasonal Garden, then check the bait requirement for your Mystic target in the tower.',
  tech_advanced_research_quest_item:
    'Build your amplifier in the Seasonal Garden, then check the bait requirement for your Technic target in the tower.',
  double_run_advanced_research_quest:
    'Check both sides of the tower on your assignment before spending your amplifier on the first side.',
  zurreal_trap_research_quest_item: 'Collect the nine ingredients on your assignment, then craft Zurreal’s Folly.',
  library_m400_bait_research_quest_item:
    'Check your assignment for the mice carrying Aged Grape Juice, Cheddar Powder, Gooey Gruyere Curds, Microchip Curds, and Nuclear Garlic.',
  library_m400_research_quest_item:
    'Collect nine pieces of intel, then arm Fusion Fondue at the location your assignment reveals.',
};
