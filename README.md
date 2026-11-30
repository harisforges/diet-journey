# 💞 Our Diet Journey

A small web app for a couple to track a diet journey together. It's plain HTML, CSS and JS: no build step and no server.

## Features

- **⚖️ Weigh-ins every 2 weeks:** log both weights at once, with a countdown to the next weigh-in and a reminder when it's due or overdue.
- **📈 Progress chart:** both of your weight lines, with dashed goal lines. Hover or tap to see the values for any date.
- **🎯 Goal rings:** shows what % of the way to your goal weight you are, plus weight lost, change over the last 2 weeks and BMI.
- **💪 Daily workout checklist:** each of you has your own routine, and you pick which days of the week each exercise happens. Tap to tick an exercise off and you get confetti 🎉.
- **🔥 Streaks:** counts days in a row with every exercise done. Rest days don't break a streak.
- **📆 5-week heatmap:** both of you in each day square (left half / right half). Tap a past day to fill it in.
- **🍽️ Eat tab:** type what you ate in plain words, like *"2 roti canai, teh tarik kurang manis"* or *"150g chicken breast and brown rice"*. It looks each food up in a built-in database of about 170 Malaysian and everyday foods and adds up calories, protein, carbs, fat, fibre and sugar. Words like *besar / kecil / kurang manis / kosong* change the numbers. Foods it doesn't know get a rough estimate, which you can edit. There are one-tap quick-add buttons for foods you've logged before, and a button to copy an item to your partner's log when you ate the same thing.
- **🧮 Calorie calculator that updates with your weigh-ins:** it uses the Mifflin-St Jeor formula with your sex, age, height, activity level and **latest weigh-in**, then subtracts a deficit for the pace you chose (0.25–1 kg/week). It never goes below safe minimums (1,200 kcal for women, 1,500 kcal for men, 1,800 kcal when breastfeeding). It also sets daily protein and fibre targets.
- **🎯 Weight goals:** set a goal weight and pace and the app shows the date you'd reach your goal at that pace.
- **🩺 Diet health check:** looks at the last week and warns about eating too little, a deficit that is too big, low protein, fibre or fat, high sugar (and which foods it came from), and losing weight too fast. It also compares how much weight your food log says you should have lost with what the scale shows, and spots plateaus.
- **📊 Weekly calories chart:** daily calories against your target, your total deficit for the week and how much fat that roughly equals.
- **📚 Diet guide:** how fat loss works, a safe pace, protein, the Malaysian "suku-suku separuh" healthy plate, food swaps, fibre/sugar/salt, exercise, weigh-in tips, plateaus, sleep, doing it as a couple, and when to see a doctor.
- **💧 Water tracker and 😊 mood** for each day.
- **🏆 42 badges:** personal ones and team ones (*Power Couple*, *Watermelon Club* 🍉…).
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

## Your data

Everything is saved in the browser on **each device** (localStorage). Nothing is sent anywhere.
To keep two phones in sync, or to make a backup, use **Settings → Export backup** on one phone and **Import backup** on the other.

> Calorie numbers are estimates and this app is not medical advice. Check with a doctor first if you are pregnant or breastfeeding, or have a medical condition.
