/* Food database + free-text parser.
 * Values are typical per-serving estimates (Malaysian Food Composition data, HPB/USDA
 * references and common nutrition labels). Real portions vary — treat as good guesses.
 *
 * Row: [name, "alias|alias", serving, kcal, protein g, carbs g, fat g, fibre g, sugar g, category, grams?]
 * category: m = meal, p = protein, c = carb/side, v = veg, f = fruit, s = snack/sweet, d = drink
 */
(() => {
  "use strict";
  const RAW = [
    // ---------- Malaysian meals
    ["Nasi lemak (biasa)", "nasi lemak|nasi lemak biasa|nasi lemak bungkus|nasi lemak telur", "1 plate", 450, 12, 55, 20, 3, 6, "m"],
    ["Nasi lemak ayam goreng", "nasi lemak ayam|nasi lemak ayam goreng|nasi lemak with fried chicken|nasi lemak ayam berempah", "1 plate", 750, 35, 70, 36, 3, 6, "m"],
    ["Nasi lemak rendang", "nasi lemak rendang|nasi lemak daging", "1 plate", 700, 30, 62, 36, 3, 6, "m"],
    ["Nasi lemak sotong", "nasi lemak sotong", "1 plate", 620, 25, 65, 27, 3, 8, "m"],
    ["Roti canai", "roti canai|roti kosong|roti prata|prata", "1 piece + dhal", 300, 7, 40, 12, 2, 2, "m"],
    ["Roti telur", "roti telur|roti telor|egg prata", "1 piece", 420, 13, 42, 22, 2, 2, "m"],
    ["Roti bawang", "roti bawang", "1 piece", 340, 7, 44, 15, 2, 3, "m"],
    ["Roti planta", "roti planta|roti mentega", "1 piece", 420, 7, 42, 25, 2, 3, "m"],
    ["Roti tisu", "roti tisu|roti tissue", "1 piece", 500, 8, 65, 23, 2, 25, "m"],
    ["Roti jala + kari", "roti jala", "4 pieces + curry", 420, 15, 45, 20, 2, 3, "m"],
    ["Chapati", "chapati|capati|chapatti", "1 piece", 150, 5, 25, 4, 4, 1, "c"],
    ["Thosai", "thosai|tosai|dosa|thosai kosong", "1 piece + chutney", 170, 4, 33, 2, 2, 1, "m"],
    ["Murtabak", "murtabak|martabak", "1 serving", 650, 28, 55, 35, 3, 4, "m"],
    ["Nasi goreng kampung", "nasi goreng|nasi goreng kampung|fried rice|nasi goreng ayam|nasi goreng cina", "1 plate", 640, 20, 85, 24, 3, 3, "m"],
    ["Nasi goreng pattaya", "nasi goreng pattaya|pattaya", "1 plate", 760, 26, 90, 32, 3, 6, "m"],
    ["Mee goreng mamak", "mee goreng|mee goreng mamak|fried noodles|mi goreng", "1 plate", 660, 18, 85, 28, 4, 8, "m"],
    ["Maggi goreng", "maggi goreng|megi goreng", "1 plate", 620, 16, 70, 30, 3, 6, "m"],
    ["Bihun goreng", "bihun goreng|mee hoon goreng|fried bee hoon|fried vermicelli", "1 plate", 500, 13, 75, 16, 2, 4, "m"],
    ["Kuey teow goreng", "kuey teow goreng|kway teow goreng|char kway teow|char kuey teow|ckt", "1 plate", 740, 23, 75, 38, 3, 5, "m"],
    ["Kuey teow / mee soup", "kuey teow soup|kuey teow sup|mee sup|mee soup|mee hoon soup|bihun sup|noodle soup", "1 bowl", 350, 15, 55, 7, 2, 2, "m"],
    ["Wantan mee (dry)", "wantan mee|wonton mee|wanton mee", "1 plate", 410, 17, 55, 14, 2, 5, "m"],
    ["Pan mee", "pan mee|pan mee soup|chilli pan mee", "1 bowl", 480, 20, 62, 16, 2, 2, "m"],
    ["Mee rebus", "mee rebus", "1 plate", 560, 20, 80, 17, 4, 12, "m"],
    ["Mee bandung", "mee bandung", "1 bowl", 550, 25, 70, 18, 3, 8, "m"],
    ["Mee kari / curry laksa", "curry laksa|laksa kari|mee kari|curry mee", "1 bowl", 590, 22, 55, 32, 4, 5, "m"],
    ["Asam laksa", "laksa|asam laksa|penang laksa|laksa penang|laksa johor", "1 bowl", 430, 18, 70, 8, 5, 10, "m"],
    ["Hokkien mee", "hokkien mee|hokkien mee goreng", "1 plate", 620, 22, 70, 28, 3, 4, "m"],
    ["Nasi ayam", "nasi ayam|chicken rice|nasi ayam panggang|nasi ayam roasted|hainanese chicken rice", "1 plate", 620, 30, 75, 22, 1, 3, "m"],
    ["Nasi kandar", "nasi kandar", "1 plate (rice + chicken + curry)", 800, 35, 90, 33, 4, 5, "m"],
    ["Nasi campur", "nasi campur|economy rice|chap fan|mixed rice|nasi bungkus", "1 plate (1 lauk + 2 sayur)", 650, 28, 80, 23, 5, 5, "m"],
    ["Nasi kerabu", "nasi kerabu", "1 plate", 550, 22, 80, 16, 6, 5, "m"],
    ["Nasi dagang", "nasi dagang", "1 plate", 600, 22, 80, 22, 3, 5, "m"],
    ["Nasi briyani ayam", "nasi briyani|briyani|biryani|nasi beriani", "1 plate", 850, 35, 100, 33, 3, 5, "m"],
    ["Nasi tomato + ayam masak merah", "nasi tomato|ayam masak merah", "1 plate", 750, 30, 90, 28, 3, 12, "m"],
    ["Lontong", "lontong", "1 bowl", 500, 15, 55, 25, 5, 8, "m"],
    ["Ketupat + kuah kacang", "ketupat", "4 pieces + peanut sauce", 320, 9, 45, 12, 3, 8, "m"],
    ["Yong tau foo (soup)", "yong tau foo|ytf|yong tau fu", "6 pieces + soup", 300, 20, 25, 12, 3, 4, "m"],
    ["Popiah basah", "popiah|popiah basah", "1 roll", 190, 6, 25, 7, 3, 4, "m"],
    ["Bubur ayam", "bubur|bubur ayam|porridge|congee|chicken porridge", "1 bowl", 300, 15, 45, 6, 1, 1, "m"],
    ["Sup ayam / sup daging", "sup ayam|chicken soup|sup daging|sup tulang|soup", "1 bowl", 150, 15, 6, 7, 1, 2, "p"],
    ["Mee segera (instant noodles)", "maggi|maggi kari|instant noodles|mee segera|ramen|indomie|megi", "1 packet", 380, 8, 52, 15, 2, 3, "m"],
    ["Kebab / shawarma wrap", "kebab|shawarma|wrap|burrito", "1 wrap", 550, 30, 50, 25, 4, 5, "m"],
    ["Ramly burger", "ramly|burger ramly|ramly burger", "1 burger", 450, 18, 40, 24, 2, 7, "m"],
    ["Sushi", "sushi|sushi roll|maki", "6 pieces", 300, 12, 55, 4, 2, 8, "m"],
    ["Sandwich (chicken/tuna)", "sandwich|sandwic|sub", "1 sandwich", 350, 20, 35, 13, 3, 5, "m"],
    ["Pizza", "pizza|pizza hut|dominos|domino|pizza slice", "1 slice", 285, 12, 36, 10, 2, 4, "m"],
    ["Burger (fast food)", "burger|cheeseburger|beef burger|chicken burger", "1 burger", 350, 17, 35, 15, 2, 7, "m"],
    ["Big burger (double)", "double burger|big burger", "1 burger", 550, 28, 45, 28, 3, 9, "m"],
    ["Fried chicken (fast food)", "fried chicken|fast food chicken", "1 piece", 320, 25, 10, 20, 0, 0, "p"],
    ["French fries", "fries|french fries|kentang goreng|chips", "1 medium", 340, 4, 44, 16, 4, 0, "s"],
    ["Pasta (with sauce)", "pasta|spaghetti|bolognese|carbonara|aglio olio|mac and cheese", "1 plate", 600, 22, 75, 22, 4, 8, "m"],
    ["Grilled chicken salad", "salad ayam|chicken salad|grilled chicken salad", "1 bowl", 350, 35, 12, 18, 5, 5, "m"],

    // ---------- Malaysian sides & proteins
    ["Nasi putih (white rice)", "nasi|nasi putih|rice|white rice|steamed rice|nasi kosong", "1 cup (200 g)", 260, 5, 57, 0.5, 1, 0, "c", 200],
    ["Nasi lemak rice only", "nasi santan|coconut rice", "1 cup", 340, 6, 55, 11, 1, 0, "c", 200],
    ["Brown rice", "brown rice|nasi perang|beras perang", "1 cup (200 g)", 220, 5, 46, 2, 3.5, 0, "c", 200],
    ["Ayam goreng", "ayam goreng|ayam goreng berempah|fried chicken drumstick|chicken drumstick", "1 piece", 280, 20, 8, 19, 0, 0, "p"],
    ["Ayam bakar / panggang", "ayam bakar|ayam panggang|grilled chicken|roast chicken|ayam percik", "1 piece", 220, 25, 3, 12, 0, 2, "p"],
    ["Ayam masak kicap", "ayam masak kicap|ayam kicap", "1 piece + gravy", 260, 20, 10, 15, 0, 7, "p"],
    ["Kari ayam", "kari ayam|chicken curry|curry chicken|ayam kari|kari", "1 serving", 300, 22, 8, 20, 2, 3, "p"],
    ["Rendang daging", "rendang|rendang daging|beef rendang|rendang ayam", "1 serving (100 g)", 300, 22, 6, 21, 2, 4, "p", 100],
    ["Daging masak hitam", "daging masak hitam|daging kicap", "1 serving", 280, 22, 10, 17, 1, 7, "p"],
    ["Ikan bakar", "ikan bakar|grilled fish|ikan panggang|ikan pari bakar", "1 portion", 250, 35, 3, 11, 0, 1, "p"],
    ["Ikan goreng", "ikan goreng|fried fish|ikan kembung goreng", "1 fish/piece", 220, 22, 4, 13, 0, 0, "p"],
    ["Ikan masak asam pedas", "asam pedas|ikan asam pedas", "1 serving", 200, 22, 8, 9, 2, 4, "p"],
    ["Steamed fish", "steamed fish|ikan kukus|ikan stim", "1 portion", 180, 30, 2, 6, 0, 1, "p"],
    ["Sotong goreng tepung", "sotong goreng|calamari|sotong goreng tepung", "1 plate", 350, 18, 25, 20, 1, 1, "p"],
    ["Udang masak sambal", "udang|sambal udang|udang sambal|prawns", "1 serving", 200, 20, 8, 10, 1, 5, "p"],
    ["Satay ayam/daging", "satay|sate|satay ayam|satay daging|satay chicken", "1 stick", 40, 4, 1.5, 2, 0, 1, "p"],
    ["Kuah kacang (peanut sauce)", "kuah kacang|peanut sauce|kuah satay", "2 tbsp", 90, 3, 7, 6, 1, 5, "c"],
    ["Telur goreng (fried egg)", "telur goreng|telur mata|fried egg|telur mata kerbau|sunny side up", "1 egg", 90, 6, 0.4, 7, 0, 0, "p"],
    ["Telur rebus (boiled egg)", "telur rebus|boiled egg|egg|telur|eggs|hard boiled egg", "1 egg", 75, 6.3, 0.6, 5, 0, 0, "p"],
    ["Telur separuh masak", "telur separuh masak|half boiled egg|half-boiled egg|soft boiled egg", "1 egg", 75, 6.3, 0.6, 5, 0, 0, "p"],
    ["Telur dadar / omelette", "telur dadar|omelette|omelet|scrambled egg|telur hancur", "2 eggs", 200, 13, 2, 15, 0, 1, "p"],
    ["Tempe goreng", "tempe|tempeh|tempe goreng", "3 pieces (80 g)", 200, 12, 10, 13, 4, 1, "p"],
    ["Tauhu goreng", "tauhu|tauhu goreng|tofu goreng|fried tofu", "1 piece", 150, 9, 4, 11, 1, 1, "p"],
    ["Ikan bilis + kacang", "ikan bilis|ikan bilis kacang|anchovies peanuts", "2 tbsp", 120, 7, 3, 9, 1, 1, "p"],
    ["Sambal", "sambal|sambal belacan|sambal tumis|chili sauce", "1 tbsp", 40, 0.5, 4, 2.5, 0.5, 3, "c"],
    ["Sayur goreng (stir-fried veg)", "sayur|sayur goreng|stir fry vegetables|sayur campur|vegetables|veg|sawi goreng|sayur sawi", "1 serving", 100, 3, 8, 6, 3, 3, "v"],
    ["Kangkung belacan", "kangkung|kangkung belacan", "1 serving", 120, 3, 6, 9, 3, 2, "v"],
    ["Sayur lodeh / masak lemak", "sayur lodeh|masak lemak|lodeh|sayur masak lemak", "1 serving", 160, 4, 10, 12, 3, 3, "v"],
    ["Ulam / salad (no dressing)", "ulam|salad|green salad|timun|cucumber|tomato|lettuce", "1 bowl", 40, 2, 7, 0.5, 3, 3, "v"],
    ["Broccoli (steamed)", "broccoli|brokoli|cauliflower", "1 cup", 55, 4, 11, 0.5, 5, 2, "v"],
    ["Jagung (corn)", "jagung|corn|corn on the cob", "1 cob", 90, 3, 19, 1.5, 2, 6, "c"],

    // ---------- Breads, breakfast
    ["Roti bakar kaya butter", "roti bakar|kaya toast|roti kaya|roti bakar kaya", "2 slices", 300, 6, 38, 14, 2, 14, "c"],
    ["Wholemeal bread", "wholemeal bread|roti gandum|whole wheat bread|brown bread", "1 slice", 80, 4, 13, 1, 2, 1.5, "c"],
    ["White bread", "bread|roti|white bread|roti putih|toast", "1 slice", 75, 2.5, 14, 1, 0.7, 1.5, "c"],
    ["Oats", "oats|oatmeal|oat|quaker oats|overnight oats", "40 g dry", 150, 5, 27, 3, 4, 0.5, "c", 40],
    ["Cereal with milk", "cereal|cornflakes|koko krunch|nestum", "1 bowl", 250, 7, 42, 5, 2, 18, "c"],
    ["Pau (bun)", "pau|bun|char siew pau|pau kacang|bao", "1 piece", 200, 6, 32, 5, 1, 8, "c"],
    ["Dim sum (siew mai/har gow)", "dim sum|siew mai|siu mai|har gow|dumpling|dumplings|gyoza", "1 piece", 50, 3, 4, 2.5, 0, 0, "p"],
    ["Pancake", "pancake|lempeng|apam balik", "1 piece", 230, 5, 30, 10, 1, 12, "s"],
    ["Sweet potato / ubi", "sweet potato|ubi keledek|keledek|ubi|ubi kayu|tapioca", "1 medium", 115, 2, 27, 0.2, 4, 6, "c"],
    ["Potato (boiled)", "potato|kentang|mashed potato", "1 medium", 160, 4, 37, 0.2, 4, 2, "c"],

    // ---------- Proteins (plain)
    ["Chicken breast (grilled)", "chicken breast|dada ayam|ayam dada", "100 g", 165, 31, 0, 3.6, 0, 0, "p", 100],
    ["Chicken thigh (skinless)", "chicken thigh|peha ayam", "100 g", 210, 26, 0, 11, 0, 0, "p", 100],
    ["Lean beef", "beef|daging|steak|daging lembu", "100 g", 250, 26, 0, 15, 0, 0, "p", 100],
    ["Lamb / mutton", "lamb|mutton|kambing|daging kambing", "100 g", 290, 25, 0, 21, 0, 0, "p", 100],
    ["Salmon", "salmon", "100 g", 210, 22, 0, 13, 0, 0, "p", 100],
    ["Tuna (canned in water)", "tuna|canned tuna|tuna can", "1 can drained (100 g)", 120, 26, 0, 1, 0, 0, "p", 100],
    ["Sardin (canned)", "sardin|sardine|sardines", "1/2 can (110 g)", 200, 20, 3, 12, 0, 2, "p", 110],
    ["Prawns (plain)", "prawn|shrimp|udang rebus", "100 g", 100, 24, 0, 0.3, 0, 0, "p", 100],
    ["Tofu (firm)", "tofu|tauhu putih|silken tofu", "100 g", 145, 15, 3, 9, 2, 0.5, "p", 100],
    ["Greek yogurt (plain)", "greek yogurt|greek yoghurt", "170 g", 100, 17, 6, 0.7, 0, 6, "p", 170],
    ["Yogurt (flavoured)", "yogurt|yoghurt|dutch lady yogurt|marigold yogurt", "1 cup (130 g)", 120, 4, 20, 2.5, 0, 17, "s", 130],
    ["Whey protein shake", "whey|protein shake|protein powder|whey protein", "1 scoop", 120, 24, 3, 1.5, 0, 2, "p"],
    ["Protein bar", "protein bar", "1 bar", 200, 20, 20, 7, 3, 4, "p"],
    ["Cheese", "cheese|keju|cheddar|cheese slice", "1 slice", 70, 4, 1, 5, 0, 0.5, "p"],
    ["Cottage cheese", "cottage cheese", "100 g", 100, 11, 3.4, 4.3, 0, 2.7, "p", 100],
    ["Edamame", "edamame", "1 cup", 190, 17, 14, 8, 8, 3, "p"],
    ["Kacang dal / lentils", "dhal|dal|lentils|kacang dal|chickpeas|kacang kuda", "1 cup cooked", 230, 18, 40, 1, 15, 3, "p"],

    // ---------- Fruit
    ["Banana / pisang", "banana|pisang|pisang berangan|pisang emas", "1 medium", 105, 1.3, 27, 0.4, 3, 14, "f"],
    ["Apple / epal", "apple|epal", "1 medium", 95, 0.5, 25, 0.3, 4.4, 19, "f"],
    ["Orange / oren", "orange|oren|limau|mandarin", "1 medium", 62, 1.2, 15, 0.2, 3, 12, "f"],
    ["Papaya / betik", "papaya|betik", "1 cup", 60, 0.7, 15, 0.4, 2.5, 11, "f"],
    ["Watermelon / tembikai", "watermelon|tembikai", "1 slice", 50, 1, 12, 0.2, 0.6, 10, "f"],
    ["Mango / mangga", "mango|mangga", "1 cup", 100, 1.4, 25, 0.6, 2.6, 23, "f"],
    ["Guava / jambu batu", "guava|jambu batu|jambu", "1 medium", 68, 2.6, 14, 1, 5.4, 9, "f"],
    ["Pineapple / nanas", "pineapple|nanas", "1 cup", 82, 0.9, 22, 0.2, 2.3, 16, "f"],
    ["Dragon fruit / buah naga", "dragon fruit|buah naga|pitaya", "1 cup", 100, 2, 22, 0.5, 5, 13, "f"],
    ["Grapes / anggur", "grapes|anggur", "1 cup", 100, 1, 27, 0.2, 1.4, 23, "f"],
    ["Durian", "durian|ulas durian", "1 seed (pulp)", 60, 0.7, 11, 2, 1.3, 7, "f"],
    ["Rambutan", "rambutan|longan|lychee|laici|mata kucing", "1 piece", 14, 0.1, 3.4, 0, 0.2, 3, "f"],
    ["Dates / kurma", "kurma|dates|date", "1 piece", 23, 0.2, 6.3, 0, 0.7, 5.3, "f"],
    ["Avocado", "avocado|avokado", "1/2 fruit", 160, 2, 9, 15, 7, 0.7, "f"],
    ["Mixed fruit", "fruit|buah|fruits|buah buahan|fruit salad", "1 cup", 80, 1, 20, 0.3, 3, 15, "f"],

    // ---------- Snacks & sweets
    ["Kuih (traditional)", "kuih|kueh|kuih lapis|seri muka|kuih talam|onde onde|kuih koci|kuih muih|kuih seri muka|lepat", "1 piece", 130, 2, 22, 4, 1, 12, "s"],
    ["Karipap", "karipap|curry puff|epok epok", "1 piece", 130, 2.5, 14, 7, 1, 1, "s"],
    ["Pisang goreng", "pisang goreng|goreng pisang|banana fritter|cucur|cucur udang|jemput jemput", "1 piece", 150, 1, 20, 7, 1, 8, "s"],
    ["Keropok lekor", "keropok lekor|keropok", "5 pieces", 250, 8, 30, 11, 0, 1, "s"],
    ["Cendol", "cendol|chendol", "1 bowl", 400, 4, 60, 17, 2, 45, "s"],
    ["Ais kacang / ABC", "ais kacang|abc|air batu campur|ice kacang", "1 bowl", 300, 4, 65, 4, 4, 50, "s"],
    ["Biscuits / cookies", "biscuit|biskut|cookie|cookies|marie biscuit", "1 piece", 50, 0.7, 7, 2.2, 0.2, 3, "s"],
    ["Cream crackers", "cream crackers|crackers|jacob", "1 piece", 43, 1, 6.7, 1.5, 0.3, 0.2, "s"],
    ["Potato chips", "potato chips|crisps|mister potato|twisties|snack", "1 small pack (30 g)", 160, 2, 15, 10, 1, 0.5, "s"],
    ["Chocolate", "chocolate|coklat|kitkat|cadbury|snickers", "1 bar (40 g)", 210, 3, 24, 12, 1, 22, "s"],
    ["Ice cream", "ice cream|aiskrim|ais krim", "1 scoop", 140, 2.5, 16, 7, 0.5, 14, "s"],
    ["Cake", "cake|kek|cheesecake|kek lapis|brownie", "1 slice", 350, 4, 45, 17, 1, 30, "s"],
    ["Donut", "donut|doughnut|bigapple|big apple|krispy kreme|dunkin|dunkin donut", "1 donut", 250, 4, 30, 13, 1, 12, "s"],
    ["Almonds / nuts", "almonds|nuts|kacang|cashew|gajus|peanuts|kacang tanah|walnuts", "30 g handful", 170, 6, 6, 15, 3.5, 1.5, "s", 30],
    ["Peanut butter", "peanut butter|pb", "1 tbsp", 95, 4, 3, 8, 1, 1.5, "s"],
    ["Popcorn", "popcorn|bertih jagung", "1 cup (salted)", 55, 1, 6, 3, 1, 0, "s"],

    // ---------- Drinks
    ["Teh tarik", "teh tarik|teh|teh susu|milk tea|teh panas", "1 glass", 150, 3, 25, 4, 0, 22, "d"],
    ["Teh ais", "teh ais|teh peng|iced milk tea", "1 glass", 160, 3, 27, 4, 0, 24, "d"],
    ["Kopi (with milk)", "kopi|kopi susu|kopi ais|white coffee|kopi panas|nescafe|nescafe tarik|nescafe ais", "1 glass", 140, 2.5, 24, 4, 0, 20, "d"],
    ["Kopi O / Teh O (sweet)", "kopi o|teh o|teh o ais|kopi o ais|teh o panas|kopi o panas", "1 glass", 70, 0, 17, 0, 0, 17, "d"],
    ["Kopi O / Teh O kosong", "kopi o kosong|teh o kosong|black coffee|americano|kopi kosong|teh kosong|green tea|plain tea|tea", "1 glass", 3, 0, 0.5, 0, 0, 0, "d"],
    ["Milo", "milo|milo ais|milo panas|horlicks|nescafe milo", "1 glass", 200, 5, 33, 5, 1, 28, "d"],
    ["Sirap bandung", "sirap bandung|bandung|air sirap|sirap|rose syrup", "1 glass", 180, 2, 38, 3, 0, 38, "d"],
    ["Teh/Limau ais (sweet)", "limau ais|lemon tea|ice lemon tea|iced lemon tea|teh o ais limau|teh o limau|teh limau|air limau|barley|air tebu|sugarcane", "1 glass", 120, 0, 30, 0, 0, 29, "d"],
    ["Latte / cappuccino", "latte|cappuccino|flat white|caramel macchiato|mocha|starbucks|starbucks latte|zus|zus latte|kenangan|kopi kenangan|gigi coffee|tim hortons|coffee bean", "1 cup (350 ml)", 190, 10, 18, 7, 0, 16, "d"],
    ["Bubble tea", "bubble tea|boba|chatime|teh boba|milk tea boba|tealive|tealive pearl milk tea|pearl milk tea|tiger sugar", "1 cup (500 ml)", 330, 3, 60, 8, 0, 40, "d"],
    ["Soft drink", "coke|cola|pepsi|soda|sprite|fanta|f&n|soft drink|carbonated|kickapoo|mirinda|root beer|a&w root beer", "1 can (330 ml)", 140, 0, 35, 0, 0, 35, "d"],
    ["Diet soft drink", "coke zero|diet coke|pepsi black|zero sugar|diet soda", "1 can", 1, 0, 0, 0, 0, 0, "d"],
    ["Fruit juice", "juice|jus|orange juice|apple juice|jus oren|fresh orange", "1 glass (250 ml)", 110, 1, 26, 0.3, 0.5, 21, "d"],
    ["Coconut water", "air kelapa|coconut water|kelapa muda", "1 glass", 45, 0.5, 9, 0.5, 2.6, 6, "d"],
    ["Milk (full cream)", "milk|susu|fresh milk|dutch lady|susu segar", "1 glass (250 ml)", 160, 8, 12, 9, 0, 12, "d"],
    ["Milk (low fat)", "low fat milk|susu rendah lemak|skim milk|hilo", "1 glass (250 ml)", 110, 9, 13, 2.5, 0, 13, "d"],
    ["Soy milk", "soy milk|soya|susu soya|soya bean", "1 glass (250 ml)", 120, 7, 13, 4, 1, 10, "d"],
    ["Water", "water|air kosong|air|mineral water|air suam", "1 glass", 0, 0, 0, 0, 0, 0, "d"],
    ["Energy drink", "redbull|red bull|livita|energy drink|monster", "1 can", 110, 0, 28, 0, 0, 27, "d"],

    // ---------- Malaysian favourites & chains (estimates from published menus / typical portions)
    ["Ayam gepuk set (nasi + sambal + tempe/tauhu)", "ayam gepuk|ayam gepuk tokmat|ayam gepuk tok mat|tokmat|tok mat|ayam gepuk pak gembus|pak gembus|nasi ayam gepuk|ayam gepuk set|ayam gepuk top global", "1 set", 850, 40, 80, 40, 4, 5, "m"],
    ["Ayam gepuk (no rice)", "ayam gepuk tanpa nasi|ayam gepuk no rice|ayam gepuk sahaja|ayam gepuk only", "1 piece + sambal", 480, 32, 12, 33, 2, 3, "p"],
    ["Ayam penyet set", "ayam penyet|nasi ayam penyet|ayam penyet ap|ayam penyet ria|ayam penyet set", "1 set", 820, 38, 82, 38, 4, 5, "m"],
    ["Nasi kukus ayam berempah", "nasi kukus|nasi kukus ayam|nasi kukus ayam berempah|nasi kukus dara", "1 plate", 760, 34, 85, 30, 3, 4, "m"],
    ["Nasi arab / mandy ayam", "nasi arab|nasi mandy|mandy|nasi mandi|nasi arab ayam|chicken mandy|nasi kabsah|kabsah", "1 plate", 900, 45, 100, 33, 3, 4, "m"],
    ["Nasi arab / mandy kambing", "lamb mandy|nasi arab kambing|nasi mandy kambing|mandy kambing", "1 plate", 1100, 50, 100, 52, 3, 4, "m"],
    ["Nasi minyak + ayam masak merah", "nasi minyak|nasi kenduri|nasi minyak ayam", "1 plate", 780, 30, 92, 30, 3, 12, "m"],
    ["Nasi lemak kukus", "nasi lemak kukus|nasi lemak ayam kukus", "1 plate", 700, 32, 75, 30, 3, 6, "m"],
    ["Nasi goreng USA", "nasi goreng usa", "1 plate", 850, 30, 95, 38, 3, 12, "m"],
    ["Nasi goreng tom yam / paprik set", "nasi paprik|ayam paprik|nasi goreng tom yam|tom yam|tomyam|tom yam campur|nasi goreng tomyam", "1 plate / bowl", 650, 28, 75, 25, 4, 8, "m"],
    ["Chicken chop (western)", "chicken chop|chicken chop black pepper|chicken chop mushroom|western chicken chop", "1 plate with fries & coleslaw", 850, 40, 60, 48, 5, 8, "m"],
    ["Fish & chips", "fish and chips|fish & chips|fish n chips", "1 plate", 750, 30, 70, 40, 5, 3, "m"],
    ["Lamb chop (western)", "lamb chop", "1 plate with fries", 850, 38, 50, 55, 4, 5, "m"],
    ["Roti john", "roti john", "1 roll", 650, 25, 60, 33, 3, 8, "m"],
    ["Soto ayam / mee soto", "soto|soto ayam|mee soto|nasi soto|bihun soto", "1 bowl", 400, 22, 55, 10, 2, 2, "m"],
    ["Sup kambing", "sup kambing|mutton soup|sup ekor|oxtail soup", "1 bowl", 300, 20, 6, 22, 1, 2, "p"],
    ["Wat tan hor / kuey teow kungfu", "wat tan hor|kuey teow kungfu|kungfu|yuen yong|wa tan hor|hor fun", "1 plate", 650, 22, 80, 26, 2, 4, "m"],
    ["Chee cheong fun", "chee cheong fun|ccf", "1 plate", 300, 8, 50, 7, 1, 8, "m"],
    ["Kolo mee / mee kolok", "kolo mee|mee kolok|kampua", "1 plate", 450, 18, 60, 15, 2, 3, "m"],
    ["Sarawak laksa", "sarawak laksa|laksa sarawak|laksa kuching", "1 bowl", 520, 22, 60, 22, 3, 4, "m"],
    ["Mee jawa / mee siam", "mee jawa|mee siam|mihun siam|bihun siam", "1 plate", 480, 16, 72, 14, 3, 10, "m"],
    ["Laksam / nasi ulam", "laksam|nasi ulam", "1 plate", 450, 15, 70, 12, 5, 6, "m"],
    ["Tandoori chicken", "tandoori|ayam tandoori|tandoori chicken", "1 piece", 260, 30, 5, 14, 1, 2, "p"],
    ["Naan (plain)", "naan|nan|roti nan|garlic naan", "1 piece", 260, 8, 45, 5, 2, 3, "c"],
    ["Cheese naan", "cheese naan|cheese nan|naan cheese", "1 piece", 450, 15, 50, 21, 2, 3, "c"],
    ["Otak-otak", "otak otak|otak-otak", "1 piece", 50, 5, 2, 2.5, 0, 0.5, "p"],
    ["Lemang + rendang", "lemang", "2 pieces + rendang", 450, 18, 50, 20, 2, 4, "m"],
    ["Kuih bahulu", "bahulu|kuih bahulu", "1 piece", 40, 1, 7, 1, 0, 5, "s"],
    ["Dodol", "dodol|wajik|kuih wajik", "1 piece", 80, 0.5, 15, 2.5, 0, 12, "s"],
    ["Kaya puff", "kaya puff|curry puff kaya|egg tart|tart telur", "1 piece", 140, 2, 16, 8, 0.5, 7, "s"],
    ["Roti Boy / bun", "roti boy|rotiboy|papparoti|mexican bun", "1 bun", 300, 6, 38, 14, 1, 15, "s"],
    ["Ais krim potong", "ais krim potong|aiskrim potong|ice cream potong|potong", "1 stick", 100, 2, 15, 3.5, 0.5, 14, "s"],
    ["Milo dinosaur", "milo dinosaur|milo godzilla|milo dino", "1 glass", 300, 7, 50, 8, 1, 42, "d"],
    ["Air mata kucing", "air mata kucing|mata kucing drink|longan drink", "1 glass", 150, 0.5, 38, 0, 1, 32, "d"],
    ["100PLUS", "100 plus|100plus|isotonic|revive", "1 can (325 ml)", 80, 0, 20, 0, 0, 20, "d"],
    ["Yakult", "yakult|vitagen|nutrigen", "1 bottle", 50, 1, 11, 0, 0, 11, "d"],
    ["Chocolate milk (packet)", "dutch lady chocolate|susu coklat|chocolate milk|farm fresh chocolate", "1 packet (200 ml)", 150, 6, 22, 4, 0, 20, "d"],
    // The Chicken Rice Shop
    ["TCRS roasted chicken rice", "chicken rice shop|the chicken rice shop|tcrs|tcrs roasted|chicken rice shop roasted|tcrs roasted chicken rice|chicken rice shop roast", "1 set (rice + roasted chicken)", 680, 35, 75, 26, 1, 3, "m"],
    ["TCRS steamed (Hainanese) chicken rice", "tcrs steamed|chicken rice shop steamed|tcrs hainanese|chicken rice shop hainanese|tcrs steam", "1 set (rice + steamed chicken)", 610, 33, 74, 20, 1, 3, "m"],
    ["TCRS lemon chicken rice", "tcrs lemon|chicken rice shop lemon|lemon chicken rice|lemon chicken", "1 set", 780, 30, 95, 28, 1, 20, "m"],
    ["TCRS sambal / curry chicken rice", "tcrs sambal|tcrs curry|chicken rice shop sambal|chicken rice shop curry", "1 set", 740, 33, 80, 32, 2, 8, "m"],
    ["TCRS Nyonya curry laksa", "tcrs laksa|chicken rice shop laksa|nyonya laksa|nyonya curry laksa", "1 bowl", 620, 24, 55, 33, 4, 5, "m"],
    ["TCRS chicken rice (rice only)", "tcrs rice|chicken rice only|nasi ayam rice only|nasi minyak ayam only", "1 bowl", 340, 6, 60, 8, 1, 0, "c"],
    ["Kailan / sayur oyster sauce", "kailan|kai lan|kailan oyster sauce|sayur sos tiram|choy sum|tcrs kailan", "1 serving", 90, 3, 8, 5, 3, 3, "v"],
    ["Tauge (bean sprouts)", "tauge|taugeh|bean sprouts|beansprouts|tcrs tauge", "1 serving", 70, 3, 6, 4, 2, 2, "v"],
    // McDonald's Malaysia
    ["McD Big Mac", "big mac|mcd big mac|mcdonalds big mac", "1 burger", 550, 26, 44, 29, 3, 8, "m"],
    ["McD McChicken", "mcchicken|mc chicken|mcd chicken burger", "1 burger", 400, 15, 40, 20, 2, 5, "m"],
    ["McD Spicy Chicken McDeluxe", "spicy chicken mcdeluxe|mcdeluxe|chicken mcdeluxe", "1 burger", 530, 27, 45, 27, 3, 7, "m"],
    ["McD Double Cheeseburger", "double cheeseburger|mcd double cheese|double cheese burger", "1 burger", 440, 25, 33, 23, 2, 7, "m"],
    ["McD Filet-O-Fish", "filet o fish|fillet o fish|filet-o-fish", "1 burger", 330, 14, 38, 14, 2, 5, "m"],
    ["McD Ayam Goreng McD", "ayam goreng mcd|ayam goreng mcd spicy|mcd ayam goreng|mcd fried chicken|ayam spicy mcd", "1 piece", 300, 20, 12, 19, 0.5, 0, "p"],
    ["McD Chicken McNuggets (6 pc)", "mcnuggets|nuggets|chicken nuggets|mcd nuggets|nugget", "6 pieces", 260, 15, 16, 15, 1, 0, "p"],
    ["McD Nasi Lemak McD", "nasi lemak mcd|mcd nasi lemak", "1 set with ayam goreng", 800, 35, 75, 40, 3, 6, "m"],
    ["McD Bubur Ayam McD", "bubur ayam mcd|mcd porridge|bubur mcd", "1 bowl", 250, 10, 38, 6, 1, 1, "m"],
    ["McD Sausage McMuffin with Egg", "mcmuffin|sausage mcmuffin|egg mcmuffin|breakfast mcd", "1 muffin", 450, 20, 30, 27, 2, 3, "m"],
    ["McD Hotcakes (with syrup)", "hotcakes|hotcake|mcd hotcakes|pancake mcd", "3 pieces", 560, 9, 95, 16, 2, 40, "s"],
    ["McD Sundae / McFlurry", "sundae|mcflurry|mcd sundae|mcd ice cream|mcd cone", "1 regular", 330, 7, 50, 11, 0.5, 40, "s"],
    // KFC Malaysia
    ["KFC Original / Hot & Spicy chicken", "kfc|kfc original|kfc hot and spicy|kfc spicy|ayam kfc|original recipe|hot & spicy", "1 piece (average)", 280, 20, 10, 18, 0.5, 0, "p"],
    ["KFC Zinger burger", "zinger|zinger burger|kfc zinger", "1 burger", 480, 24, 46, 22, 3, 6, "m"],
    ["KFC Colonel burger", "colonel burger|kfc colonel|kfc burger", "1 burger", 390, 18, 40, 17, 2, 5, "m"],
    ["KFC Cheezy wedges", "cheezy wedges|cheesy wedges|kfc wedges|wedges", "1 regular", 300, 5, 33, 17, 3, 1, "s"],
    ["KFC Whipped potato", "whipped potato|mashed potato kfc|kfc potato", "1 regular", 110, 2, 16, 4, 1, 1, "c"],
    ["KFC Coleslaw", "coleslaw|kfc coleslaw", "1 regular", 130, 1, 14, 8, 2, 11, "v"],
    ["KFC Popcorn chicken", "popcorn chicken|kfc popcorn", "1 regular", 290, 16, 18, 17, 1, 0, "p"],
    // Other chains
    ["Marrybrown Nasi Marrybrown", "nasi marrybrown|marrybrown|mb nasi|marrybrown rice", "1 set", 650, 28, 75, 26, 2, 5, "m"],
    ["Texas Chicken (1 piece)", "texas chicken|texas", "1 piece", 290, 20, 10, 19, 0.5, 0, "p"],
    ["Texas honey butter biscuit", "honey butter biscuit|texas biscuit|biscuit texas", "1 biscuit", 220, 4, 24, 12, 1, 6, "s"],
    ["Nando's 1/4 chicken + 2 sides", "nandos|nando's|nandos quarter chicken|peri peri chicken", "1 plate", 750, 45, 55, 38, 6, 6, "m"],
    ["Subway 6-inch sub", "subway|subway 6 inch|subway sandwich|subway chicken|subway tuna|subway teriyaki", "6-inch", 380, 26, 50, 8, 4, 8, "m"],
    ["Sushi King bento / don", "sushi king|bento|unagi don|chicken teriyaki don|teriyaki don|katsu don|chicken katsu", "1 set", 700, 30, 95, 20, 2, 12, "m"],
    ["A&W coney dog", "coney dog|a&w coney|aw coney|hot dog", "1 coney dog", 340, 12, 30, 19, 2, 6, "m"],
    ["A&W root beer float", "root beer float|a&w float|aw float|float", "1 regular", 220, 2, 40, 5, 0, 38, "d"],
    ["A&W waffle with ice cream", "waffle|a&w waffle|waffle ice cream", "1 plate", 420, 7, 55, 19, 1, 25, "s"],
    ["Secret Recipe cake (slice)", "secret recipe|secret recipe cake|chocolate indulgence|cheesecake secret recipe", "1 slice", 480, 6, 50, 28, 2, 40, "s"],
    ["Mixue ice cream cone", "mixue|mixue ice cream|mixue cone|mixue sundae", "1 cone", 170, 3, 26, 6, 0, 18, "s"],
    ["Mixue lemonade / fruit tea", "mixue lemonade|mixue lemon|fresh lemonade|mixue tea|ice fresh lemonade", "1 cup (500 ml)", 200, 0, 50, 0, 0, 45, "d"],
    ["CHAGEE milk tea", "chagee|chagee milk tea|bo ya jue xian|jasmine milk tea", "1 cup (standard sugar)", 250, 4, 38, 9, 0, 25, "d"],
    ["Brown sugar boba milk", "brown sugar boba|brown sugar milk tea|tealive brown sugar|brown sugar pearl|tiger sugar boba", "1 cup (500 ml)", 450, 6, 75, 14, 0, 50, "d"],
    ["Spanish latte", "spanish latte|zus spanish latte|kenangan latte|aren latte|gula aren latte", "1 cup", 220, 7, 30, 8, 0, 22, "d"],
    ["Frappuccino / blended coffee", "frappuccino|frappe|blended coffee|ice blended|java chip", "1 grande", 380, 5, 55, 15, 0, 50, "d"],
    ["FamilyMart oden", "oden|familymart oden|famima oden", "5 pieces + soup", 200, 12, 20, 8, 1, 4, "p"],
    ["Onigiri", "onigiri|rice ball|familymart onigiri|7 eleven onigiri", "1 piece", 190, 5, 38, 2, 1, 2, "c"],
    ["FamilyMart soft serve", "famima soft serve|familymart ice cream|soft serve|softserve", "1 cup", 200, 4, 30, 7, 0, 22, "s"],

    // ---------- Add-ons
    ["Cooking oil", "oil|minyak|olive oil|minyak masak", "1 tbsp", 120, 0, 0, 14, 0, 0, "c"],
    ["Butter / margarine", "butter|mentega|planta|margarine", "1 tbsp", 100, 0, 0, 11, 0, 0, "c"],
    ["Sugar", "sugar|gula", "1 tsp", 16, 0, 4, 0, 0, 4, "c"],
    ["Condensed milk", "susu pekat|condensed milk|susu manis", "1 tbsp", 65, 1.6, 11, 1.7, 0, 11, "c"],
    ["Honey", "honey|madu", "1 tbsp", 64, 0, 17, 0, 0, 17, "c"],
    ["Mayonnaise / dressing", "mayo|mayonnaise|dressing|salad dressing|thousand island", "1 tbsp", 90, 0, 1, 10, 0, 1, "c"],
    ["Kicap / sos", "kicap|soy sauce|ketchup|sos cili|sos tomato|oyster sauce", "1 tbsp", 20, 1, 4, 0, 0, 3, "c"],
  ];

  const FOODS = RAW.map((r, i) => ({
    key: "f" + i, name: r[0], aliases: [r[0].toLowerCase(), ...r[1].split("|")].map(norm),
    serving: r[2], kcal: r[3], p: r[4], c: r[5], f: r[6], fib: r[7], sug: r[8], cat: r[9], grams: r[10] || null,
  }));

  function norm(s) {
    return String(s).toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9&/.\s-]/g, " ").replace(/-/g, " ").replace(/\s+/g, " ").trim();
  }

  const WORD_NUM = { one: 1, a: 1, an: 1, satu: 1, se: 1, two: 2, dua: 2, three: 3, tiga: 3, four: 4, empat: 4, five: 5, lima: 5, six: 6, enam: 6, half: 0.5, separuh: 0.5, setengah: 0.5, double: 2 };
  const UNIT_WORDS = "pcs|pc|piece|pieces|keping|biji|ketul|cup|cups|cawan|glass|glasses|gelas|cucuk|stick|sticks|slice|slices|scoop|scoops|plate|plates|pinggan|bowl|bowls|mangkuk|pack|packs|packet|bungkus|can|cans|tin|tbsp|tsp|sudu|serving|servings|portion|x|of";
  const SIZE = [
    { re: /\b(large|besar|upsize|jumbo|banyak|extra large|xl)\b/, mult: 1.4, label: "large" },
    { re: /\b(small|kecil|sikit|little|mini|sedikit)\b/, mult: 0.7, label: "small" },
  ];
  const LESS_SWEET = /\b(kurang manis|less sweet|less sugar|kurang gula|siew dai|half sugar)\b/;
  const NO_SUGAR = /\b(kosong|no sugar|tanpa gula|without sugar|unsweetened|zero sugar)\b/;

  // Rough fallback when a food isn't in the database.
  function estimate(text) {
    const t = " " + text + " ";
    const has = (re) => re.test(t);
    let e = { kcal: 350, p: 15, c: 40, f: 14, fib: 2, sug: 5, cat: "m" };
    if (has(/\b(air|drink|minum|jus|juice|teh|kopi|tea|coffee|shake|smoothie|latte)\b/)) e = { kcal: 130, p: 2, c: 28, f: 2, fib: 0, sug: 24, cat: "d" };
    else if (has(/\b(buah|fruit)\b/)) e = { kcal: 80, p: 1, c: 20, f: 0.3, fib: 3, sug: 15, cat: "f" };
    else if (has(/\b(kuih|kek|cake|cookie|biskut|dessert|manisan|pastry|pie|tart|waffle|crepe)\b/)) e = { kcal: 250, p: 4, c: 35, f: 11, fib: 1, sug: 20, cat: "s" };
    else if (has(/\b(sayur|veg|vegetable|salad|ulam)\b/)) e = { kcal: 100, p: 3, c: 8, f: 6, fib: 3, sug: 3, cat: "v" };
    else if (has(/\b(nasi|rice)\b/)) e = { kcal: 600, p: 22, c: 80, f: 20, fib: 3, sug: 4, cat: "m" };
    else if (has(/\b(mee|mi|noodle|noodles|bihun|kuey teow|kway teow|pasta|spaghetti)\b/)) e = { kcal: 550, p: 18, c: 75, f: 18, fib: 3, sug: 5, cat: "m" };
    else if (has(/\b(ayam|chicken|daging|beef|ikan|fish|kambing|lamb|udang|seafood|sotong)\b/)) e = { kcal: 250, p: 22, c: 6, f: 15, fib: 0, sug: 2, cat: "p" };
    else if (has(/\b(roti|bread|bun|pau)\b/)) e = { kcal: 250, p: 7, c: 35, f: 9, fib: 2, sug: 5, cat: "c" };
    if (has(/\b(goreng|fried|deep fried|crispy|rangup|berlemak|santan|creamy|cheesy|cheese)\b/)) { e.kcal = Math.round(e.kcal * 1.25); e.f = Math.round(e.f * 1.5); }
    if (has(/\b(bakar|grilled|steamed|kukus|rebus|boiled|panggang|sup|soup|clear)\b/)) { e.kcal = Math.round(e.kcal * 0.8); e.f = Math.round(e.f * 0.6); }
    return e;
  }

  function matchFood(seg) {
    const padded = " " + seg + " ";
    const segTokens = new Set(seg.split(" "));
    let best = null, bestScore = 0;
    for (const food of FOODS) {
      for (const a of food.aliases) {
        let score = 0;
        if (seg === a) score = a.length * 3;
        else if (padded.includes(" " + a + " ")) score = a.length * 2;
        else {
          const at = a.split(" ");
          const hit = at.filter((w) => segTokens.has(w)).length;
          if (at.length > 1 && hit / at.length >= 0.66) score = (hit / at.length) * a.length;
        }
        if (score > bestScore) { bestScore = score; best = food; }
      }
    }
    return best;
  }

  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // Parse one chunk like "2 roti canai", "teh tarik kurang manis", "150g chicken breast"
  function parseSegment(raw) {
    let s = norm(raw);
    if (!s) return null;
    let qty = 1, grams = null;

    const g = s.match(/(\d+(?:\.\d+)?)\s*(g|gram|grams|gm)\b/);
    if (g) { grams = parseFloat(g[1]); s = s.replace(g[0], " "); }
    const ml = s.match(/(\d+(?:\.\d+)?)\s*(ml)\b/);
    if (ml) { grams = parseFloat(ml[1]); s = s.replace(ml[0], " "); }

    const frac = s.match(/^(\d+)\s*\/\s*(\d+)\b/);
    const num = s.match(/^(\d+(?:\.\d+)?)\s*x?\b/) || s.match(/\bx\s*(\d+(?:\.\d+)?)\b/) || s.match(/\b(\d+(?:\.\d+)?)\s*x\b/);
    if (frac) { qty = +frac[1] / +frac[2]; s = s.replace(frac[0], " "); }
    else if (num) { qty = parseFloat(num[1]); s = s.replace(num[0], " "); }
    else {
      const w = s.split(" ")[0];
      const any = s.match(/\b(\d+(?:\.\d+)?)\b/);
      if (WORD_NUM[w] != null && s.split(" ").length > 1) { qty = WORD_NUM[w]; s = s.slice(w.length); }
      else if (any) { qty = parseFloat(any[1]); s = s.replace(any[0], " "); }
    }

    let mult = 1, notes = [];
    for (const z of SIZE) if (z.re.test(s)) { mult *= z.mult; notes.push(z.label); s = s.replace(z.re, " "); }
    const lessSweet = LESS_SWEET.test(s);
    const noSugarHit = NO_SUGAR.test(s);
    s = s.replace(new RegExp(`\\b(${UNIT_WORDS})\\b`, "g"), " ").replace(/\s+/g, " ").trim();
    if (!s) return null;

    const food = matchFood(s);
    if (food) {
      const item = { name: food.name, serving: food.serving, kcal: food.kcal, p: food.p, c: food.c, f: food.f, fib: food.fib, sug: food.sug, est: false, key: food.key };
      if (grams && food.grams) { qty = grams / food.grams; notes.push(`${grams} g`); }
      else if (grams && !food.grams) notes.push(`${grams} g?`);
      // Sugar tweaks only for drinks whose alias didn't already say "kosong"
      if (food.cat === "d" || food.cat === "s") {
        if (noSugarHit && item.sug > 0 && !/kosong/.test(food.name.toLowerCase())) {
          item.kcal = Math.max(5, Math.round(item.kcal - item.sug * 4 * 0.9)); item.c = Math.max(0, item.c - item.sug * 0.9); item.sug = Math.round(item.sug * 0.1); notes.push("no sugar");
        } else if (lessSweet && item.sug > 0) {
          item.kcal = Math.round(item.kcal - item.sug * 4 * 0.45); item.c = item.c - item.sug * 0.45; item.sug = Math.round(item.sug * 0.55); notes.push("less sweet");
        }
      }
      if (mult !== 1) for (const k of ["kcal", "p", "c", "f", "fib", "sug"]) item[k] = Math.round(item[k] * mult * 10) / 10;
      if (notes.length) item.serving += ` · ${notes.join(", ")}`;
      item.qty = Math.round(qty * 100) / 100;
      return item;
    }
    const e = estimate(s);
    const item = { name: cap(s), serving: "estimated portion", est: true, ...e };
    if (mult !== 1) for (const k of ["kcal", "p", "c", "f", "fib", "sug"]) item[k] = Math.round(item[k] * mult);
    item.qty = Math.round(qty * 100) / 100;
    return item;
  }

  function parse(text) {
    return String(text || "")
      .split(/\n|,|;|\+|&|\bdan\b|\band\b|\bwith\b|\bngan\b|\bdengan\b|\bplus\b/i)
      .map((x) => x.trim()).filter(Boolean)
      .map(parseSegment).filter(Boolean);
  }

  function search(q, limit = 6) {
    const s = norm(q);
    if (s.length < 2) return [];
    const scored = [];
    for (const food of FOODS) {
      let best = 0;
      for (const a of food.aliases) {
        if (a === s) best = Math.max(best, 100);
        else if (a.startsWith(s)) best = Math.max(best, 80 - a.length / 10);
        else if (a.includes(" " + s) || a.includes(s)) best = Math.max(best, 50 - a.length / 10);
      }
      if (best) scored.push([best, food]);
    }
    return scored.sort((a, b) => b[0] - a[0]).slice(0, limit).map((x) => x[1]);
  }

  window.FoodDB = { FOODS, parse, search, norm };
})();
