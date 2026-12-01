# 💞 Our Diet Journey

A small web app for a couple to track a diet journey together. It's plain HTML, CSS and JS: no build step and no server.

## Features

- **⚖️ Weigh-ins every 2 weeks:** log both weights at once, with a countdown to the next weigh-in and a reminder when it's due or overdue.
- **📈 Progress chart:** both of your weight lines, with dashed goal lines. Hover or tap to see the values for any date.
- **🎯 Goal rings:** shows what % of the way to your goal weight you are, plus weight lost, change over the last 2 weeks and BMI.
- **🎓 Beginner workout program that gets harder as you go:** 5 phases (Foundation → Build → Strength → Level Up → Athlete) over 16 levels. You move up one level each week you finish at least 2 of the 3 strength sessions; otherwise you repeat the level, so it never runs ahead of you. The exercises get harder over time, for example wall push-ups → table push-ups → knee push-ups → full push-ups, and brisk walks → walk-jog intervals → easy jog. Each exercise has a short how-to tip.
  - **Weekly plan:** Mon Strength A · Tue light day (walk + stretch) · Wed Strength B · Thu cardio · Fri Strength A · Sat fun active day together · **Sun full rest**. There's an option for 2 full rest days (Thu + Sun).
  - **Treadmill days (Tue light walk, Thu cardio)** give exact settings that progress by phase, e.g. *30 min · 5.0 km/h · 4–5% incline*, starting with a separate speed for each of you. **Strength days** use your yoga mat and **kettlebell** (goblet squats, deadlifts, rows, presses, swings). Set your bell weight and it shows on every exercise. **Saturday is a home session together** (kettlebell circuit + partner yoga), so no crowds.
  - **Gym time setting** (early morning / before the evening rush / late evening). The coach tells you when to hit the condo gym's treadmill while it's quiet.
  - **Low-impact (knee-friendly) mode** swaps out jumping and jogging. It switches on automatically when BMI is 30 or above.
  - Buttons for "too hard, go back a level" and "too easy, skip ahead".
  - **📣 Coach card** on Home: today's and tomorrow's session for each of you (including rest days), what changed at the new level, and level-up messages with confetti.
- **💪 Daily workout checklist:** each of you has your own routine, and you pick which days of the week each exercise happens. Tap to tick an exercise off and you get confetti 🎉.
- **🔥 Streaks:** counts days in a row with every exercise done. Rest days don't break a streak.
- **📆 5-week heatmap:** both of you in each day square (left half / right half). Tap a past day to fill it in.
- **🍽️ Eat tab:** type what you ate in plain words, like *"2 roti canai, teh tarik kurang manis"* or *"150g chicken breast and brown rice"*. It looks each food up in a built-in database of about 250 Malaysian and everyday foods (including Ayam Gepuk, The Chicken Rice Shop, McD, KFC, Marrybrown, Texas, Nando's, Subway, Sushi King, A&W, Secret Recipe, Mixue, CHAGEE, Tealive, ZUS and FamilyMart) and adds up calories, protein, carbs, fat, fibre and sugar. Words like *besar / kecil / kurang manis / kosong* change the numbers. Foods it doesn't know get a rough estimate, which you can edit. There are one-tap quick-add buttons for foods you've logged before, and a button to copy an item to your partner's log when you ate the same thing.
- **🧮 Calorie calculator that updates with your weigh-ins:** it uses the Mifflin-St Jeor formula with your sex, age, height, activity level and **latest weigh-in**, then subtracts a deficit for the pace you chose (0.25–1 kg/week). It never goes below safe minimums (1,200 kcal for women, 1,500 kcal for men, 1,800 kcal when breastfeeding). It also sets daily protein and fibre targets.
- **🎯 Weight goals:** set a goal weight and pace and the app shows the date you'd reach your goal at that pace.
- **🩺 Diet health check:** looks at the last week and warns about eating too little, a deficit that is too big, low protein, fibre or fat, high sugar (and which foods it came from), and losing weight too fast. It also compares how much weight your food log says you should have lost with what the scale shows, and spots plateaus.
- **📊 Weekly calories chart:** daily calories against your target, your total deficit for the week and how much fat that roughly equals.
- **📚 Diet guide:** how fat loss works, a safe pace, protein, the Malaysian "suku-suku separuh" healthy plate, food swaps, fibre/sugar/salt, exercise, treadmill settings and quiet gym times, kettlebell weights and what to buy, weigh-in tips, plateaus, sleep, doing it as a couple, and when to see a doctor.
- **💧 Water tracker and 😊 mood** for each day.
- **🏆 46 badges:** personal ones and team ones (*Power Couple*, *Watermelon Club* 🍉…).
- **💞 Team total:** how much weight you've lost combined, shown as watermelons, cats or bowling balls.
- Dark mode, kg/lb, daily motivational quote, works offline, and you can add it to your phone's home screen.

## Run it

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000   # then visit http://localhost:8000
```

### Put it online for free (GitHub Pages)

Repo **Settings → Pages → Deploy from a branch →** pick the branch and `/ (root)`.
Open the link on both phones and use **Share → Add to Home Screen**.

## 🔄 Sync between your two phones

The app can sync live between both phones through a free **Firebase Realtime Database** that you own. It uses Firebase's plain web (REST) API, so no extra library is needed and nobody has to log in.

**One-time setup** (only one of you needs to do this; the steps are also inside the app under *Settings → Sync between phones*):

1. Go to <https://console.firebase.google.com> and **create a project** (any name; Google Analytics can be off).
2. **Build → Realtime Database → Create database.** Choose **Singapore (asia-southeast1)**, then **Start in locked mode**.
3. On the **Rules** tab, paste the rules below and click **Publish**:
   ```json
   {
     "rules": {
       ".read": false,
       ".write": false,
       "rooms": {
         "$room": {
           ".read": "$room.length >= 20",
           ".write": "$room.length >= 20"
         }
       }
     }
   }
   ```
4. Copy the database URL shown at the top of the **Data** tab (`https://…firebasedatabase.app`).
5. In the app: **Settings → Sync between phones**. Paste the URL and tap **Create sync**, then **Share invite** and open the link on your partner's phone.

**How it works**
- Every weigh-in, workout tick, food entry and setting is synced as its own item. That means you can both log at the same time without overwriting each other. If you both edit the *same* item, the most recent edit wins.
- Changes made while offline are kept on the phone and sent when it's back online. The dot in the top bar shows the status: 🟢 live, 🟡 syncing, 🔴 offline.
- When a phone joins, its existing data is merged in. Anything your partner already has takes priority.
- Some things stay separate on each phone: dark/light theme, "who uses this phone", and badge/level-up celebrations (each phone celebrates on its own).
- 🔒 The sync room's address is a random 24-character code, and the rules block anyone from listing the rooms. Anyone who has your invite link can read and change your data, so keep it between the two of you.

## Your data

Without sync, everything stays in the browser on each phone (localStorage). With sync on, a copy is also kept in your Firebase database.
**Settings → Export backup / Import backup** saves your data to a file or restores it from one.

> Calorie numbers are estimates and this app is not medical advice. Check with a doctor first if you are pregnant or breastfeeding, or have a medical condition.
