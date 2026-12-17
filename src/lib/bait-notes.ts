// Game descriptions and observed event locations in the Dec 2026 MHCT archive.
// These are fallbacks for baits without a population in the estimator.
const winter = 'Hunters used this cheese during the Great Winter Hunt.';
const birthday = 'Hunters used this cheese at the SUPER|brie+ Factory during MouseHunt’s birthday.';
export const baitNotes: Record<string, string> = {
  gouda_string_cheese:
    'The game lists this as Rift bait. No verified source for this cheese or recorded attraction rate yet.',
  gingerbread_cheese: winter,
  seasoned_gouda_cheese: winter,
  nutmug_cheese: winter,
  festive_feta_cheese: winter,
  snowball_cheese: winter,
  arctic_asiago_cheese: winter,
  cupcake_cheese: birthday,
  extra_sweet_cupcake_cheese: birthday,
  rewind_raclette_cheese: birthday,
  marshmallow_monterey_cheese: 'This former Spring Egg Hunt bait now works as a substitute for Gouda.',
  ghastly_galleon_cheese: 'Use it at a Haunted Ghostship location to hunt mice that drop Ethereal Cannonballs.',
  lockbox_limburger_cheese: 'Use it at a Haunted Ghostship location to attract Captain Cannonball.',
  drilling_dorblu_cheese: 'In the Iceberg, each catch of an Icewing minion takes you 10 feet farther.',
  fusion_fondue_cheese: 'Arm it for the final step of the M400 Hunting Research Assignment.',
  mountain_ninja_cheese: 'The game lists this cheese as undiscovered.',
};
