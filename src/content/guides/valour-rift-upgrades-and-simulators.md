Extra data and notes for [Valour Rift](/locations/valour-rift), meant to be read alongside the [Baron to Viceroy progression guide](/guides/rank-progression) and the main [Valour Rift guide](/guides/valour-rift).

## Valour Rift upgrade order

Speed 7 → Prestige Base [1] → Speed 8 → Speed 9 + Siphon 5 (see "Speed 9 or Siphon 5 first?" below) → Speed 10 → Celestial Dissonance Trap [3] → Sync 7

*Notes:*

1. If you're doing 4 UU runs, wait to buy Prestige Base until after Speed 8.
2. During an event boost, recalculate how many TEs you need for your run, though the upgrade order stays mostly the same.
3. It can be worth rushing a UU run during Lunar New Year since tripled cores save many hunts. If you're short on secrets for an upgrade, but buying Celestial Dissonance Trap (or its Chrome upgrade) gives you an extra TE, buy the trap.
4. For some upgrades, you won't have enough cores until after your final TE of the run. In that case, collect the secrets for that upgrade after the run finishes, using your new mid-run bonuses.

An older [upgrade order chart](https://imgur.com/a/sv6Z1lB) shows the same order. Its target TEs are out of date.

## Simulators

- [Valour Rift simulator](/valour-rift-simulator) on mouse.rip: runs in the browser, keeps your entries, and can buy Speed or Sync after chosen Eclipses
- [Re's sim](https://docs.google.com/spreadsheets/d/1CxF0BZyUSsfQPNjwgBRNUziWBQUo9PQzTQr1WjlbIKw/edit?usp=sharing)
- [Aaron's sim](https://docs.google.com/spreadsheets/d/1ntN6GWsSR6Hq5EUDqHzrT-QBGCDo7_BCKzSdS_R8duA/edit#gid=61828636)

> These simulators **only work in Google Sheets, not Excel.** (If you see Shade 5 on the first run, the sheet did not load correctly.)

The mouse.rip simulator takes the same inputs as Re's sim below: Steps and Hunts left for a run in progress, your Speed, Sync, and Siphon levels, the augmentations, Champion's Fire on every hunt or only on Eclipse floors, and a retreat floor. Enter one power and luck for every floor, and another for the Eclipse if you change setups for it. Its "Chance by Eclipse" table has the same Exactly and At least columns.

## How to use Re's Valour Rift Simulator

*(Thanks to stormight for putting this together.)*

- **Steps**: how many steps you are into your current run (put 0 if you're simulating a fresh run).
- **Sync**: hunts remaining in your run.
- **Speed**: your Speed upgrade level.
- **Siphon**: hunts gained from catching a Shade/TE (depends on your Siphon level); double this if Super Siphon is on.
- **CF**: True if you're using [Champion's Fire](/items/rift-gauntlet-fuel-stat-item) on every hunt, False if not.
- **CF EC**: Champion's Fire toggled on just for Shade/TE floors.
- **UU**: Ultimate Umbra augmentation, on or off.
- **Str. Step**: String Stepping augmentation, on or off.
- **Bail Flr**: the floor where you plan to retreat. Leave this high unless you're simulating a retreat right after a Shade/TE. In that case, set it to the floor *after* that mouse.

**Stats on the right-hand side:** your Power and Luck values for each stage. Upgrade levels and what each gives are in the [Valour Rift guide](/guides/valour-rift#upgrades-and-augmentations).

- **EC**: Shade / Total Eclipse floor
- **Lap 1**: floors 1–7
- **Lap 2**: floors 9–15
- **Lap 3**: floors 17–23
- **Lap 4**: floors 25–31+

To see which floor type a floor is, or where the next Eclipse is, use the [Valour Rift floors](/valour-rift-floors) tool.

**Charts at the bottom:**

- **Floor**: floor reached
- **Eclipses**: Eclipse reached
- **Frags**: Fragments / Cores looted from that Shade/TE (before CF)
- **Exactly**: odds of finishing on that exact floor or Eclipse
- **At least**: odds of reaching at least that floor or Eclipse (for example, a run with a 50% chance of TE7 might have a 100% chance of reaching TE5)

> The totals for secrets and sigils on the left probably exclude caches. Adjust the totals for any missing cache loot.

## Simulating mid-run upgrades

In the [Valour Rift simulator](/valour-rift-simulator), list the Eclipses after which you'll buy a level in "Buy Speed after Eclipses" or "Buy Sync after Eclipses" (for example `2, 4` for Speed 7 after TE2 and Speed 8 after TE4). Each Sync level bought mid-run adds its 10 hunts. In Re's sim, simulate it in two parts:

1. Run the sim with Bail Floor set to your target TE floor + 1.
2. Look up the minimum steps to that TE floor on the wiki, then add your Speed (and +1 if CF is on).
3. Take your base hunts, add the extra hunts from Siphon, and subtract the hunts it took to reach your target TE (from the sim).
4. Enter those new Steps and Sync numbers in the sim with your upgraded levels.

For example, say you get a 3rd extra core from TE1 (from Lunar New Year or Spring Egg Hunt) and want to see what upgrading Speed 6 → 7 after TE1 does:

- Set Bail Floor to 9 (the floor right after catching TE1).
- Look up the minimum steps to TE1 and add the steps from catching it: `140 + 6 + 1 = 147` (minimum steps, your Speed level, and 1 for CF).
- Take your base hunts (70 at Sync 4), add the hunts from Siphon 4 (40, since you caught 1 TE), and subtract the hunts to catch TE1 → you get `87`.
- Enter 147 and 87 into Steps and Sync, clear the Bail Floor limit, raise Speed from 6 to 7, and run it again.

[Image of simulator pre- and post-upgrade](https://imgur.com/a/fQ9O3k5)

## Common Valour Rift questions

*(Written by Lhwhatever.)*

**When should I use Secret Research (SR)?**

- Probably not if your upgrades still cost sigils.
- Before Siphon 5, use it whenever you can (starting at Speed 7, you should be able to keep it on permanently).
- Once you have Siphon 5, you can run it alongside Super Siphon (SSi). The difference between SR alone and SSi+SR is small (SSi+SR adds about +0.01 secret/hunt).
- If you're already spending resources on a UU run, turn it on. You'll climb high enough for it to be worth it.

**When should I use Super Siphon (SSi)?**

- SSi takes you to higher floors and Eclipses, which means more Fragments.
- It collects few secrets by itself. Efficiency looks roughly like: SSi+SR (Siphon 5) ~ SR only > SSi+SR (Siphon 4) > SSi.
- SSi+SR uses many sigils, so you'll need SH-only runs afterward to collect sigils again.
- At Speed 6 / Sync 4–5 / Siphon 4, you may need an SSi run just to reach F25 and unlock UU (unless you upgrade Sync to 6).
- Save it for UU runs or for when you're short on Fragments. At Siphon 5, SSi+SR collects secrets well again.

**Should I get Sync 5 and 6?**

- They barely speed up collecting secrets (at best 1 extra secret per 50 hunts), so buying them early slows down your secret collecting.
- That said, you might need them to reach your next TE in a UU run. Check your setup in the simulator to be sure.
- Wait to buy Sync 5 and 6 until right before a UU run that needs them.

**Speed 9 or Siphon 5 first?**

- Speed 9 collects secrets faster; Siphon 5 reaches higher floors (with SSi).
- Pick whichever adds more TEs to your current or next UU run. If they tie, buy Speed 9, then Siphon 5, then Speed 10.

**How should I plan my UU runs and spend my cores?**

- You need 123 cores in total to buy everything, including [Prestige Base](/items/valour-rift-prestige-base) and [Celestial Dissonance Trap](/items/celestial-dissonance-weapon).
- Upgrading Sync mid-run still grants the 10 extra hunts, so you can collect the last 3 cores (Sync 7) during your prestige push. That means you only need **120 cores** going in.
- Without event boosts, three combinations give 120 or more cores:
  - **2 UU runs:** TE5 (30 cores) + TE9 (90) = 120
  - **3 UU runs:** TE4 (20) + TE5 (30) + TE8 (72) = 122
  - **4 UU runs:** TE3 (12) + TE4 (20) + TE6 (42) + TE7 (56) = 128
- Remember to turn on CF, and use the sims to plan your charms and auras. For 2 or 3 UU runs, expect at least Lightning or Spooky with CF and a Rift 2021 Charm or a newer Rift 20xx Charm.
- Almost never start a UU run without enough secrets on hand for every upgrade you plan to buy mid-run.
