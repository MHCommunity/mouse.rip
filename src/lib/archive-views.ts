export const archiveViews = `
CREATE OR REPLACE TEMP VIEW hunt_details AS
SELECT h.*,
  m.name AS mouse_name, m.game_id AS game_mouse_id, m.slug AS mouse_slug,
  l.name AS location_name, l.game_id AS game_location_id, l.slug AS location_slug,
  c.name AS cheese_name, c.game_id AS game_cheese_id, c.slug AS cheese_slug,
  a.name AS charm_name, a.game_id AS game_charm_id, a.slug AS charm_slug,
  t.name AS trap_name, t.game_id AS game_trap_id, t.slug AS trap_slug,
  b.name AS base_name, b.game_id AS game_base_id, b.slug AS base_slug
FROM hunts h
LEFT JOIN mice m ON m.id = h.mouse_id
LEFT JOIN locations l ON l.id = h.location_id
LEFT JOIN cheese c ON c.id = h.cheese_id
LEFT JOIN charms a ON a.id = h.charm_id
LEFT JOIN traps t ON t.id = h.trap_id
LEFT JOIN bases b ON b.id = h.base_id;

CREATE OR REPLACE TEMP VIEW loot_details AS
SELECT h.*, f.loot_id, f.amount, f.lucky,
  l.name AS item_name, l.game_id AS game_loot_id, l.slug AS loot_slug
FROM hunt_loot f JOIN hunt_details h USING (hunt_id, hunt_date)
LEFT JOIN loot l ON l.id = f.loot_id;

-- Sort both lists by ID so missing names retain their positions.
CREATE OR REPLACE TEMP VIEW hunt_stages AS
WITH tags AS (
  SELECT hunt_id, hunt_date, list(stage_id ORDER BY stage_id) AS stage_ids,
    list(s.name ORDER BY stage_id) AS stage_names
  FROM (SELECT DISTINCT hunt_id, hunt_date, stage_id FROM hunt_stage) f
  LEFT JOIN stages s ON s.id = f.stage_id
  GROUP BY hunt_id, hunt_date
)
SELECT h.hunt_id, h.hunt_date, coalesce(stage_ids, []) AS stage_ids, coalesce(stage_names, []) AS stage_names
FROM hunts h LEFT JOIN tags USING (hunt_id, hunt_date);

CREATE OR REPLACE TEMP VIEW loot_per_hunt_item AS
SELECT hunt_id, hunt_date, loot_id, sum(amount)::BIGINT AS quantity
FROM hunt_loot WHERE amount > 0
GROUP BY hunt_id, hunt_date, loot_id;
`;
