# 💞 Our Diet Journey

A small web app for a couple to track a diet journey together. It's plain HTML, CSS and JS: no build step and no server.

## Features

- **⚖️ Weigh-ins every 2 weeks:** log both weights at once, with a countdown to the next weigh-in and a reminder when it's due or overdue.
- **📈 Progress chart:** both of your weight lines, with dashed goal lines. Hover or tap to see the values for any date.
- **🎯 Goal rings:** shows what % of the way to your goal weight you are, plus weight lost, change over the last 2 weeks and BMI.
- **💪 Daily workout checklist:** each of you has your own routine, and you pick which days of the week each exercise happens. Tap to tick an exercise off and you get confetti 🎉.
- **🔥 Streaks:** counts days in a row with every exercise done. Rest days don't break a streak.
- **📆 5-week heatmap:** both of you in each day square (left half / right half). Tap a past day to fill it in.
- **💧 Water tracker and 😊 mood** for each day.
- **🏆 36 badges:** personal ones and team ones (*Power Couple*, *Watermelon Club* 🍉…).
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
