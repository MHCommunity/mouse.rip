Extra data and notes for [Valour Rift](/locations/valour-rift), meant to be read alongside the [Baron to Viceroy Progression Guide](/guides/rank-progression) and the main [Valour Rift Guide](/guides/valour-rift).

## Valour Rift upgrade order

Ignore the target TEs on this chart, since the general upgrade order is still right: [upgrade order chart](https://imgur.com/a/sv6Z1lB).

## Simulators

- [Re's sim](https://docs.google.com/spreadsheets/d/1CxF0BZyUSsfQPNjwgBRNUziWBQUo9PQzTQr1WjlbIKw/edit?usp=sharing)
- [Aaron's sim](https://docs.google.com/spreadsheets/d/1ntN6GWsSR6Hq5EUDqHzrT-QBGCDo7_BCKzSdS_R8duA/edit#gid=61828636)

> These simulators **only work in Google Sheets, not Excel.** (If you see Shade 5 on the first run, you know something broke.)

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
- **Bail Flr**: the floor where you plan to retreat. Leave this high unless you're simulating a retreat right after a Shade/TE—in that case, set it to the floor *after* that mouse.

**Stats on the right-hand side:** your Power and Luck values for each stage.

- **EC**: Shade / Total Eclipse floor
- **Lap 1**: floors 1–7
- **Lap 2**: floors 9–15
- **Lap 3**: floors 17–23
- **Lap 4**: floors 25–31+

**Charts at the bottom:**

- **Floor**: floor reached
- **Eclipses**: Eclipse reached
- **Frags**: Fragments / Cores looted from that Shade/TE (before CF)
- **Exactly**: odds of finishing on that exact floor or Eclipse
- **At least**: odds of reaching at least that floor or Eclipse (for example, a run with a 50% shot at TE7 might have a 100% shot at reaching TE5)

> Note: the secrets and sigils numbers on the left probably don't include caches, so adjust those yourself.

## Simulating mid-run upgrades

1. Run the sim with Bail Floor set to your target TE floor + 1.
2. Grab the minimum steps to that TE floor from the wiki, then add your Speed (and +1 if CF is on).
3. Take your base hunts, add the extra hunts from Siphon, and subtract the hunts it took to reach your target TE (from the sim).
4. Plug those new Steps and Sync numbers back into the sim with your upgraded levels.

**Example:** say you get a 3rd extra core from TE1 (from Lunar New Year or Spring Egg Hunt) and want to see what upgrading Speed 6 → 7 after TE1 does:

- Set Bail Floor to 9 (the floor right after catching TE1).
- Look up the minimum steps to TE1 and add the steps from catching it: `140 + 6 + 1 = 147` (minimum steps, your Speed level, and 1 for CF).
- Take your base hunts (70 at Sync 4), add the hunts from Siphon 4 (40, since you caught 1 TE), and subtract the hunts to catch TE1 → you get `87`.
- Enter 147 and 87 into Steps and Sync, clear the Bail Floor limit, bump Speed from 6 to 7, and re-run.

[Image of simulator pre- and post-upgrade](https://imgur.com/a/fQ9O3k5)

## Common Valour Rift questions

*(Written by Lhwhatever.)*

**When should I use Secret Research (SR)?**

- Probably not if your upgrades still cost sigils.
- Before Siphon 5, use it whenever you can (starting at Speed 7, you should be able to keep it on permanently).
- Once you have Siphon 5, you can run it alongside Super Siphon (SSi). The gap between SR alone and SSi+SR is tiny (SSi+SR adds about +0.01 secret/hunt).
- If you're already pouring resources into a UU run, turn it on—you'll be climbing high enough for it to pay off.

**When should I use Super Siphon (SSi)?**

- SSi pushes you to higher floors and Eclipses, which means more Fragments.
- It isn't great for farming secrets on its own. Efficiency looks roughly like: SSi+SR (Siphon 5) ~ SR only > SSi+SR (Siphon 4) > SSi.
- SSi+SR drains sigils fast, so you'll need SH-only runs afterward to build your sigils back up.
- At Speed 6 / Sync 4–5 / Siphon 4, you may need an SSi run just to reach F25 and unlock UU (unless you upgrade Sync to 6).
- Save it for UU runs or when Fragments are holding you back. At Siphon 5, SSi+SR becomes decent for secret farming again.

**Should I get Sync 5 and 6?**

- They barely speed up secret farming (at best 1 extra secret per 50 hunts), so buying them early actually slows down your secret income.
- That said, you might need them to hit your next TE in a UU run. Check your setup in the simulator to be sure.
- The takeaway: hold off on Sync 5 and 6 until right before a UU run that actually needs them.

**Speed 9 or Siphon 5 first?**

- Speed 9 farms secrets faster; Siphon 5 reaches higher floors (with SSi).
- Pick whichever adds more TEs to your current or next UU run. If they tie, go Speed 9 > Siphon 5 > Speed 10.

**How should I plan my UU runs and spend my cores?**

- You need 123 cores in total to buy everything, including [Prestige Base](/items/valour-rift-prestige-base) and [Celestial Dissonance Trap](/items/celestial-dissonance-weapon).
- Upgrading Sync mid-run still grants the 10 extra hunts, so you can grab the last 3 cores (Sync 7) during your push. That means you only need **120 cores** going in.
- Without event boosts, three combinations get you to 120+ cores:
  - **2 UU runs:** TE5 (30 cores) + TE9 (90) = 120
  - **3 UU runs:** TE4 (20) + TE5 (30) + TE8 (72) = 122
  - **4 UU runs:** TE3 (12) + TE4 (20) + TE6 (42) + TE7 (56) = 128
- Remember to turn on CF, and use the sims to plan your charms and auras—for 2 or 3 UU runs, expect at least Lightning or Spooky with CF and R2021+.
- Almost never start a UU run without enough secrets on hand for every upgrade you plan to buy mid-run.

**Buy upgrades in this order:**

Speed 7 → Prestige Base [1] → Speed 8 → Speed 9 + Siphon 5 (see above) → Speed 10 → Celestial Dissonance Trap [3] → Sync 7

*Notes:*

1. If you're doing 4 UU runs, wait to buy Prestige Base until after Speed 8.
2. During an event boost, recalculate how many TEs you need for your run, though the upgrade order stays mostly the same.
3. It can be worth rushing a UU run during Lunar New Year since tripled cores save a ton of time. If you're short on secrets for an upgrade, but buying Celestial Dissonance Trap (or its Chrome upgrade) gets you an extra TE, grab the trap.
4. For some upgrades, you won't have enough cores until after your final TE of the run. In that case, farm the secrets for that upgrade after the run finishes, taking advantage of your new mid-run bonuses.
