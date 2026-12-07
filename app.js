/* Itinerist — conversational intake.
   Reads the one-sentence request, asks only what's still needed, and submits to Netlify Forms ("trip-enquiry"). */
(function () {
  'use strict';

  // ---------- Small helpers ----------
  const $ = (sel, el) => (el || document).querySelector(sel);
  const el = (tag, attrs, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid != null) n.append(kid.nodeType ? kid : document.createTextNode(kid));
    return n;
  };
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);

  // ---------- Parsing the one-sentence request ----------
  const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
  const AU_CITIES = ['Perth', 'Sydney', 'Melbourne', 'Brisbane', 'Adelaide', 'Darwin', 'Hobart', 'Canberra', 'Gold Coast', 'Cairns'];
  const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  const REGIONS = [
    { key: 'Europe', north: true, re: /\beurope|european\b/i, ideas: ['London', 'Paris', 'Italy', 'Amalfi Coast', 'Greek islands', 'Spain', 'Portugal', 'Croatia', 'Switzerland', 'Scandinavia'] },
    { key: 'Italy', north: true, re: /\bitaly|rome|amalfi|tuscany|venice|sicily|lake como\b/i, ideas: ['Rome', 'Florence & Tuscany', 'Venice', 'Amalfi Coast', 'Lake Como', 'Sicily', 'Puglia', 'Dolomites'] },
    { key: 'Greece', north: true, re: /\bgreece|greek|santorini|mykonos\b/i, ideas: ['Athens', 'Santorini', 'Mykonos', 'Crete', 'Naxos', 'Milos'] },
    { key: 'UK', north: true, re: /\b(uk|england|london|scotland|britain)\b/i, ideas: ['London', 'Edinburgh', 'Cotswolds', 'Scottish Highlands', 'Cornwall', 'Lake District'] },
    { key: 'France', north: true, re: /\bfrance|paris|provence|riviera\b/i, ideas: ['Paris', 'Provence', 'French Riviera', 'Loire Valley', 'Bordeaux', 'French Alps'] },
    { key: 'Japan', north: true, re: /\bjapan|tokyo|kyoto|niseko|hakuba\b/i, ideas: ['Tokyo', 'Kyoto', 'Osaka', 'Niseko', 'Hakuba', 'Hokkaido', 'Hiroshima'] },
    { key: 'USA', north: true, re: /\b(usa|u\.s\.|america|united states|new york|hawaii|california)\b/i, ideas: ['New York', 'California', 'Hawaii', 'Las Vegas', 'National parks', 'Florida', 'New Orleans'] },
    { key: 'Canada', north: true, re: /\bcanada|vancouver|banff\b/i, ideas: ['Vancouver', 'Banff & Rockies', 'Whistler', 'Toronto', 'Montreal', 'Alaska cruise'] },
    { key: 'Asia', north: true, re: /\basia|thailand|vietnam|singapore|bali|korea|hong kong\b/i, ideas: ['Singapore', 'Bali', 'Thailand', 'Vietnam', 'Seoul', 'Hong Kong', 'Sri Lanka', 'Maldives'] },
    { key: 'New Zealand', north: false, re: /\bnew zealand|nz|queenstown\b/i, ideas: ['Queenstown', 'Auckland', 'Rotorua', 'Wanaka', 'Milford Sound'] },
    { key: 'South America', north: false, re: /\bsouth america|peru|argentina|chile|brazil|patagonia\b/i, ideas: ['Peru & Machu Picchu', 'Patagonia', 'Buenos Aires', 'Rio', 'Galápagos'] },
    { key: 'Africa', north: false, re: /\bafrica|safari|kenya|tanzania|cape town|morocco\b/i, ideas: ['Cape Town', 'Kruger safari', 'Kenya', 'Tanzania', 'Morocco', 'Victoria Falls'] },
  ];
  // Cities we recognise in the sentence, and the region they belong to.
  const CITIES = { Paris: 'France', Nice: 'France', Lyon: 'France', Rome: 'Italy', Florence: 'Italy', Venice: 'Italy', Milan: 'Italy', Naples: 'Italy',
    London: 'UK', Edinburgh: 'UK', Dublin: 'Europe', Barcelona: 'Europe', Madrid: 'Europe', Seville: 'Europe', Lisbon: 'Europe', Porto: 'Europe',
    Athens: 'Greece', Santorini: 'Greece', Mykonos: 'Greece', Amsterdam: 'Europe', Berlin: 'Europe', Munich: 'Europe', Vienna: 'Europe', Prague: 'Europe',
    Budapest: 'Europe', Zurich: 'Europe', Geneva: 'Europe', Copenhagen: 'Europe', Stockholm: 'Europe', Dubrovnik: 'Europe', Split: 'Europe',
    Istanbul: 'Europe', Tokyo: 'Japan', Kyoto: 'Japan', Osaka: 'Japan', Singapore: 'Asia', Bangkok: 'Asia', Bali: 'Asia', 'Hong Kong': 'Asia',
    Seoul: 'Asia', 'New York': 'USA', 'Los Angeles': 'USA', 'San Francisco': 'USA', Honolulu: 'USA', Vancouver: 'Canada', Dubai: 'Asia' };
  const AIRLINES = ['Qantas', 'Emirates', 'Singapore Airlines', 'Qatar', 'Etihad', 'Cathay', 'Virgin', 'Air France', 'British Airways', 'Turkish', 'Air New Zealand', 'JAL', 'ANA'];
  const INTEREST_WORDS = [
    [/\bbeach(es)?\b|\bcoast(al)?\b|\bislands?\b|\bseaside\b/i, 'Beaches'], [/\bmountains?\b|\balps\b|\bhik(e|ing)\b|\blakes?\b/i, 'Hiking & nature'],
    [/\bfood\b|\bwine\b|\brestaurants?\b/i, 'Food & wine'], [/\bhistory\b|\bhistoric\b|\bculture\b/i, 'History & culture'],
    [/\bmuseums?\b|\bart\b|\bgaller(y|ies)\b/i, 'Art & museums'], [/\bski(ing)?\b|\bsnow\b/i, 'Skiing'], [/\bshopping\b|\bmarkets?\b/i, 'Markets & shopping'],
    [/\bspa\b|\bwellness\b|\brelax(ing)?\b/i, 'Wellness & spas'], [/\bnightlife\b|\bparty\b|\bclubs?\b/i, 'Nightlife'],
  ];
  // Beach + mountain ideas by region, used when the sentence mentions them.
  const SCENERY_IDEAS = {
    beach: ['French Riviera', 'Amalfi Coast', 'Sardinia', 'Greek islands', 'Mallorca', 'Croatian coast', 'Algarve', 'Corsica'],
    mountain: ['Swiss Alps', 'Dolomites', 'Chamonix', 'Lake Como', 'Austrian Tyrol', 'Pyrenees'],
  };
  const BROAD_IDEAS = ['Europe', 'Japan', 'USA', 'UK', 'Southeast Asia', 'New Zealand', 'Canada', 'South America', 'Africa', 'Middle East'];
  const PROGRAM_HINTS = [
    [/qantas (points|frequent flyer|ff)|\bqff\b/i, 'Qantas Frequent Flyer'], [/velocity/i, 'Velocity'], [/krisflyer|singapore air/i, 'KrisFlyer'],
    [/amex|american express/i, 'Amex Membership Rewards'], [/asia miles|cathay/i, 'Asia Miles'], [/emirates|skywards/i, 'Emirates Skywards'],
    [/qatar|avios/i, 'Qatar Privilege Club (Avios)'], [/etihad/i, 'Etihad Guest'],
  ];

  function parse(text) {
    const t = ' ' + text + ' ';
    const p = { sentence: text.trim() };
    let m = t.match(/\b(\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twelve)[\s-]*(weeks?|wks?|days?|nights?|months?)\b/i);
    if (m) {
      const n = NUM[m[1].toLowerCase()] || parseInt(m[1], 10);
      const unit = m[2].toLowerCase().replace(/s$/, '').replace('wk', 'week');
      p.length = `${n} ${unit}${n > 1 ? 's' : ''}`;
    } else if (/fortnight/i.test(t)) p.length = '2 weeks';

    m = t.match(/\bfrom\s+([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)/);
    if (m && !MONTHS.includes(m[1].toLowerCase())) p.origin = m[1];
    else { const c = AU_CITIES.find((c) => new RegExp('\\b' + c + '\\b', 'i').test(t)); if (c) p.origin = c; }

    const regions = REGIONS.filter((r) => r.re.test(t));
    if (regions.length) { p.regions = regions; p.region = regions[0]; }

    const month = MONTHS.find((mo) => new RegExp('\\b' + mo + '\\b', 'i').test(t));
    if (month) p.month = cap(month);
    m = t.match(/\b(summer|winter|spring|autumn|fall)\b/i);
    if (m) p.season = m[1].toLowerCase() === 'fall' ? 'autumn' : m[1].toLowerCase();
    const now = new Date();
    m = t.match(/\b(20\d\d)\b/);
    if (m) p.year = m[1];
    else if (/next year/i.test(t)) p.year = String(now.getFullYear() + 1);
    else if (/this year/i.test(t)) p.year = String(now.getFullYear());

    if (/\bfirst class\b/i.test(t)) p.cabin = 'First';
    else if (/\bbusiness\b/i.test(t)) p.cabin = 'Business';
    else if (/premium economy/i.test(t)) p.cabin = 'Premium economy';
    else if (/\beconomy\b/i.test(t)) p.cabin = 'Economy';

    m = t.match(/\b(\d+)\s*adults?\b/i); if (m) p.adults = +m[1];
    m = t.match(/\b(\d+|one|two|three|four)\s*(kids?|children|child)\b/i); if (m) p.children = NUM[m[1].toLowerCase()] || +m[1];
    if (p.adults == null) {
      if (/\b(honeymoon|couple|my (wife|husband|partner)|for two|for 2|the two of us)\b/i.test(t)) p.adults = 2;
      else if (/\b(solo|by myself|just me|alone)\b/i.test(t)) p.adults = 1;
      else { m = t.match(/\bfor (\d+)\b(?!\s*(weeks?|days?|nights?))/i); if (m) p.party = +m[1]; }
    }
    if (/\bfamily\b/i.test(t)) p.family = true;

    m = t.match(/\b(\d{2,4})\s*k\b|\b(\d{2,3}),?000\s*(points|pts|miles)\b/i);
    if (m) p.points = (m[1] || m[2]) + 'k';
    p.programHints = PROGRAM_HINTS.filter(([re]) => re.test(t)).map(([, name]) => name);

    // Exact date, e.g. "19th May", "May 19", "19/5".
    const MON = MONTHS.join('|');
    m = t.match(new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(' + MON + '|' + MONTHS.map((x) => x.slice(0, 3)).join('|') + ')\\b', 'i'))
      || t.match(new RegExp('\\b(' + MON + ')\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b', 'i'));
    if (m) {
      const dayFirst = /^\d/.test(m[1]);
      const day = +(dayFirst ? m[1] : m[2]);
      const monTxt = (dayFirst ? m[2] : m[1]).toLowerCase();
      const mi = MONTHS.findIndex((x) => x.startsWith(monTxt.slice(0, 3)));
      if (day >= 1 && day <= 31 && mi >= 0) {
        let y = p.year ? +p.year : now.getFullYear();
        if (!p.year && new Date(y, mi, day) < now) y += 1;
        p.year = String(y); p.month = cap(MONTHS[mi]);
        p.exactDate = `${day} ${cap(MONTHS[mi])} ${y}`;
      }
    }
    // A date tied to a flight ("flying ... on 19th May") is treated as fixed.
    if (p.exactDate && /\b(fly|flying|flight|depart(ing|s)?|leav(e|ing)|booked)\b/i.test(t)) p.dateFixed = true;

    // Cities named in the sentence (not the origin).
    p.cities = Object.keys(CITIES).filter((c) => c !== p.origin && new RegExp('\\b' + c + '\\b', 'i').test(t));
    if (!p.region && p.cities.length) { const r = REGIONS.find((x) => x.key === CITIES[p.cities[0]]); if (r) { p.region = r; p.regions = [r]; } }

    // A specific airline / flight ("Qantas direct to Paris").
    // Common misspellings count too (people type fast): "Qanas", "Quantas", "Emerates".
    const ALIASES = { Qantas: 'qantas|quantas|qanas|qantus|qantis', Emirates: 'emirates|emerates|emirate', 'Singapore Airlines': 'singapore airlines?|singapore air|sia' };
    const airline = AIRLINES.find((a) => new RegExp('\\b(' + (ALIASES[a] || a) + ')\\b', 'i').test(t));
    const after = airline ? (t.split(new RegExp('\\b(?:' + (ALIASES[airline] || airline) + ')\\b', 'i')).slice(-1)[0] || '').slice(0, 20) : '';
    if (airline && !/points|frequent flyer/i.test(after)) {
      p.airline = airline;
      p.flightNote = airline + (/\bdirect\b|\bnon-?stop\b/i.test(t) ? ' direct' : '') + (p.origin ? ' from ' + p.origin : '') + (p.cities[0] ? ' to ' + p.cities[0] : '') + (p.exactDate ? ', ' + p.exactDate : '');
    }

    // Who's going: partner + babies/children with ages.
    if (p.adults == null && /\b(wife|husband|partner|girlfriend|boyfriend|fianc[eé]e?)\b/i.test(t)) p.adults = 2;
    const kidAges = [];
    for (const k of t.matchAll(/\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven)[\s-]*(month|mth|mo|year|yr)s?[\s-]*old\b/gi)) {
      const n = NUM[k[1].toLowerCase()] || +k[1];
      kidAges.push(n + (/^m/i.test(k[2]) ? (n === 1 ? ' month' : ' months') : (n === 1 ? ' year' : ' years')));
      if (/^m/i.test(k[2]) || n < 2) p.infant = true;
    }
    if (/\b(baby|infant|newborn)\b/i.test(t)) { p.infant = true; if (!kidAges.length) kidAges.push('baby'); }
    if (/\btoddler\b/i.test(t) && !kidAges.length) kidAges.push('toddler');
    if (kidAges.length) { p.childAges = kidAges.join(', '); if (!p.children) p.children = kidAges.length; p.family = true; }
    if (p.adults == null && p.children && /\b(we|us|our)\b|\bwith (my )?(wife|husband|partner)\b/i.test(t)) p.adults = 2;

    // Pace: "min 3 nights in each place".
    m = t.match(/\b(?:min(?:imum)?|at least)\s*(\d+)\s*nights?\b/i) || t.match(/\b(\d+)\s*nights?\s*(?:min(?:imum)?|at least)\b/i);
    if (m) p.minNights = +m[1];

    // Interests and leanings.
    p.interests = INTEREST_WORDS.filter(([re]) => re.test(t)).map(([, name]) => name);
    if (/skew(ed)?\s+(towards?|to)\s+(the\s+)?beach|more beach|mostly beach/i.test(t)) p.lean = 'beaches';
    else if (/skew(ed)?\s+(towards?|to)\s+(the\s+)?mountain|more mountain|mostly mountain/i.test(t)) p.lean = 'mountains';
    return p;
  }

  // Southern vs northern hemisphere "summer" check.
  const SEASON = {
    north: { summer: 'Jun–Aug', autumn: 'Sep–Nov', winter: 'Dec–Feb', spring: 'Mar–May' },
    south: { summer: 'Dec–Feb', autumn: 'Mar–May', winter: 'Jun–Aug', spring: 'Sep–Nov' },
  };

  // ---------- Program list ----------
  const PROGRAMS = [
    { group: 'Airline programs', items: ['Qantas Frequent Flyer', 'Velocity', 'KrisFlyer', 'Asia Miles', 'Emirates Skywards', 'Qatar Privilege Club (Avios)', 'Etihad Guest', 'Air NZ Airpoints', 'Virgin Atlantic Flying Club', 'Other airline'] },
    { group: 'Card & bank points', items: ['Amex Membership Rewards', 'Westpac Altitude', 'NAB Rewards', 'ANZ Rewards', 'CommBank Awards / Yello', 'Other card points'] },
    { group: 'Hotel programs', items: ['Marriott Bonvoy', 'Hilton Honors', 'IHG One Rewards', 'Accor ALL', 'World of Hyatt'] },
  ];

  // ---------- The conversation ----------
  // Each step: when(s) → ask?, ask(s) → {text, hint}, ui type, and an optional reaction after answering.
  // Trip size helpers: short single-place trips skip a few questions.
  function daysOf(txt) {
    const m = String(txt || '').match(/(\d+)\+?\s*(week|day|night|month)/i);
    if (!m) return null;
    const n = +m[1], u = m[2].toLowerCase();
    return u === 'week' ? n * 7 : u === 'month' ? n * 30 : n;
  }
  const tripDays = (s) => daysOf(s.answers.trip_length || s.p.length);
  const NOT_PLACES = /^(Surprise me|Open — suggest)/;
  const namedPlaces = (s) => String(s.answers.destinations || '').split(', ').filter((x) => x && !NOT_PLACES.test(x));
  const isShort = (s) => { const d = tripDays(s); return d != null && d <= 7 && namedPlaces(s).length <= 1; };

  const STEPS = [
    // ---- The trip ----
    {
      id: 'season', when: (s) => s.p.season && s.p.region && s.p.region.north && !s.p.month && !(daysOf(s.p.length) <= 7),
      ask: (s) => ({ text: `Quick check on "${s.p.season}" — do you mean ${s.p.region.key}'s ${s.p.season} or ours?`, hint: 'They are six months apart, and it changes prices, crowds and weather completely.' }),
      type: 'single', field: 'season_check',
      options: (s) => [`${cap(s.p.region.key)} ${s.p.season} (${SEASON.north[s.p.season]})`, `Australian ${s.p.season} (${SEASON.south[s.p.season]})`, 'Not sure — advise me'],
      react: (s, v) => (/not sure/i.test(v) ? 'No problem — we\'ll suggest the best window and show you the trade-offs.' : null),
    },
    {
      id: 'destinations',
      ask: (s) => s.p.cities.length
        ? { text: `Besides ${list(s.p.cities)}, any places already on your list?`, hint: s.p.interests.includes('Beaches') && s.p.interests.includes('Hiking & nature') ? `Here are some beach and mountain spots${s.p.lean ? ', leaning ' + s.p.lean : ''}. Leave it open and we\'ll pick the best mix.` : 'Leave it open and we\'ll find the route that fits best.' }
        : s.p.region
          ? { text: `Any ${s.p.region.key} places already on your list? Pick any, or add your own.`, hint: 'Leave it open and we\'ll find the route that fits your dates, weather and budget best.' }
          : { text: 'Where are you dreaming of? Pick any, or type your own.' },
      type: 'multi', field: 'destinations', other: 'Other places', keep: (s) => s.p.cities,
      options: (s) => {
        const europe = s.p.region && /Europe|Italy|France|Greece|UK/.test(s.p.region.key);
        let ideas = s.p.region ? s.p.region.ideas : BROAD_IDEAS;
        if (europe && (s.p.interests.includes('Beaches') || s.p.interests.includes('Hiking & nature'))) {
          const b = s.p.interests.includes('Beaches') ? SCENERY_IDEAS.beach : [];
          const mo = s.p.interests.includes('Hiking & nature') ? SCENERY_IDEAS.mountain : [];
          ideas = s.p.lean === 'mountains' ? mo.concat(b.slice(0, 4)) : b.concat(mo.slice(0, s.p.lean === 'beaches' ? 4 : 6));
        }
        return ideas.filter((x) => !s.p.cities.includes(x)).concat(['Surprise me — fit the best route']);
      },
    },
    {
      id: 'beenbefore', when: (s) => namedPlaces(s).length > 0,
      ask: (s) => ({ text: namedPlaces(s).length > 1 ? 'Been to any of these before?' : `Been to ${namedPlaces(s)[0]} before?`, hint: 'If so, we\'ll skip the obvious and go deeper.' }),
      type: 'multi', field: 'been_before',
      options: (s) => (namedPlaces(s).length > 1 ? namedPlaces(s).concat(['None of them']) : ['Yes', 'No']),
    },
    {
      id: 'flightbooked', when: (s) => !!s.p.flightNote,
      ask: (s) => ({ text: `Is your ${s.p.flightNote.split(',')[0]} already booked?`, hint: 'If it is, we\'ll plan everything else around it.' }),
      type: 'single', field: 'flights_booked', options: () => ['Yes, both ways', 'Outbound only', 'Not yet'],
    },
    {
      id: 'when', when: (s) => !(s.p.exactDate && s.p.dateFixed),
      ask: (s) => ({ text: s.p.month || s.answers.season_check ? 'When would you like to leave, and how flexible are you?' : 'When are you thinking of going, and how flexible are you?', hint: 'A little flexibility lets us pick the best weather, prices and seats.' }),
      type: 'when', field: 'when',
    },
    {
      id: 'length', when: (s) => !s.p.length,
      ask: () => ({ text: 'How long is the trip, door to door?' }),
      type: 'single', field: 'trip_length', options: () => ['1 week', '2 weeks', '3 weeks', '4 weeks', '5 weeks', '6+ weeks', 'Flexible'],
    },
    {
      id: 'origin', when: (s) => !s.p.origin,
      ask: () => ({ text: 'Where are you flying from?' }),
      type: 'single', field: 'origin', options: () => AU_CITIES.slice(0, 7), other: 'Another city',
    },

    // ---- Who's going ----
    {
      id: 'travellers', when: (s) => !s.answers.adults,
      ask: (s) => ({ text: s.p.adults || s.p.party ? 'Just confirming who\'s travelling:' : 'Who\'s coming?', hint: 'Ages shape everything — the pace, the stays, the activities and even the flights.' }),
      type: 'travellers', field: 'adults',
      react: (s) => (+s.answers.children > 0 ? 'Lovely — we\'ll plan around the kids: realistic travel days, family-friendly stays and things they\'ll actually enjoy.' : (/70\+/.test(s.answers.adult_ages || '') ? 'Noted — we\'ll keep walking, stairs and long transfers in mind.' : null)),
    },
    {
      id: 'occasion', optional: true, when: (s) => !s.answers.occasion,
      ask: () => ({ text: 'Is this trip for anything special?', hint: 'We\'ll add a few touches to match.' }),
      type: 'single', field: 'occasion', options: () => ['Honeymoon / anniversary', 'Big birthday', 'Family holiday', 'Bucket-list trip', 'Just because'],
    },
    {
      id: 'experience',
      ask: () => ({ text: 'How well-travelled is the group?' }),
      type: 'single', field: 'experience',
      options: () => ['First big trip overseas', 'We\'ve travelled a fair bit', 'Seasoned — take us off the beaten track'],
      react: (s, v) => (/first/i.test(v) ? 'Exciting! We\'ll include the classics and keep the logistics simple.' : /seasoned/i.test(v) ? 'Love it — we\'ll mix the icons with places most people miss.' : null),
    },

    {
      id: 'access', ask: (s) => ({ text: 'Anything we should plan around?', hint: s.p.infant ? 'With a baby, things like a cot, pram access and nap-friendly travel times make a big difference.' : 'It shapes the stays, transfers and activities we choose.' }),
      type: 'multi', field: 'access_needs', other: 'Details (e.g. vegetarian, coeliac, wheelchair)',
      options: (s) => (s.p.infant ? ['Cot & baby gear', 'Pram-friendly', 'Baby-friendly flight times', 'Kitchen for bottles & food'] : []).concat(['Step-free access', 'Limited walking', 'Dietary needs', 'None']),
    },

    // ---- How you like to travel ----
    {
      id: 'interests', ask: (s) => ({ text: s.p.interests.length ? 'I\'ve ticked what you mentioned. Anything else you love doing?' : 'What do you love doing when you travel? Pick any.' }),
      type: 'multi', field: 'interests', other: 'Anything else?', keep: (s) => s.p.interests, preselect: true,
      options: (s) => ['Food & wine', 'History & culture', 'Beaches', 'Hiking & nature', 'Art & museums', 'Markets & shopping', 'Nightlife', 'Festivals & events', 'Skiing', 'Kids\' activities', 'Wellness & spas', 'Slow travel']
        .filter((x) => !(s.p.infant && /Nightlife|Kids/.test(x))),
    },
    {
      id: 'pace', when: (s) => !s.answers.pace, ask: () => ({ text: 'What pace suits you?', hint: 'This decides how many places make sense in your time.' }),
      type: 'single', field: 'pace',
      options: () => ['Relaxed — 4+ nights per stop', 'Balanced — 2–3 nights', 'Packed — see as much as possible'],
    },
    {
      id: 'ease', ask: (s) => ({ text: 'How do you feel about travel days?', hint: s.p.infant ? 'With a baby, fewer, shorter moves usually win.' : null }),
      type: 'single', field: 'ease',
      options: () => ['Keep it easy — few hotel changes, short hops', 'Balanced', 'Adventurous — early starts and long days are fine'],
    },
    {
      id: 'weather', ask: () => ({ text: 'What weather are you hoping for?', hint: 'If your dates are flexible, we\'ll pick the best weeks for it.' }),
      type: 'single', field: 'weather',
      options: () => ['Warm & sunny', 'Mild — not too hot', 'Cool is fine', 'Snow — skiing or winter magic', 'Don\'t mind — avoid the crowds instead', 'Not fussed'],
    },
    {
      id: 'around', when: (s) => !isShort(s), ask: (s) => ({ text: 'How do you like to get between places? Pick any.', hint: s.p.region && /Europe|Italy|France|UK/.test(s.p.region.key) ? 'In Europe, trains are often faster city-to-city than flying.' : null }),
      type: 'multi', field: 'getting_around',
      options: () => ['Trains', 'Road trip / rental car', 'Low-cost flights are fine', 'Prefer full-service airlines', 'Private transfers & taxis', 'Public transport is fine'],
    },

    // ---- Where to stay ----
    {
      id: 'staytypes', ask: () => ({ text: 'Where do you like to stay? Pick any.', hint: 'We look across hotels, apartments and holiday homes on the major platforms.' }),
      type: 'multi', field: 'stay_types',
      options: () => ['Hotels', 'Boutique hotels & B&Bs', 'Apartments (kitchen & laundry)', 'Holiday homes / Airbnb-style', 'Resorts', 'Mix it up'],
    },
    {
      id: 'hotels', ask: () => ({ text: 'What standard feels right?' }),
      type: 'single', field: 'hotel_standard',
      options: () => ['Great value (3★, top reviews)', 'Comfortable (4★)', 'Luxury (5★)', 'A mix — splurge on a few special nights'],
    },
    {
      id: 'hotelstyle', optional: true, ask: () => ({ text: 'Anything that matters in a place to stay?' }),
      type: 'multi', field: 'hotel_style',
      options: (s) => (s.p.infant ? ['Cot available', 'Separate bedroom (baby sleeps early)'] : ['Separate bedrooms']).concat(['Kitchen / laundry', 'Pool', 'Family rooms', 'Lift / step-free access', 'Quiet at night', 'Character & charm', 'Big brands (earn or use hotel points)']),
    },
    {
      id: 'location', ask: () => ({ text: 'Where in town do you like to be?' }),
      type: 'single', field: 'hotel_location',
      options: () => ['Walk to the main sights', 'Quieter local neighbourhood', 'Near the station / transport', 'You choose the best area'],
    },

    // ---- Money & points ----
    {
      id: 'budget',
      ask: () => ({ text: 'Roughly what\'s the cash budget for flights, transport and stays — for everyone?', hint: 'Not counting any points, food or activities. A ballpark is fine.' }),
      type: 'single', field: 'cash_budget', options: () => ['Under $5k', '$5k–10k', '$10k–20k', '$20k–35k', '$35k+', 'Not sure — show me options'],
    },
    {
      id: 'budgetfirm', when: (s) => s.answers.cash_budget && !/not sure/i.test(s.answers.cash_budget),
      ask: () => ({ text: 'Is that firm or flexible?' }),
      type: 'single', field: 'budget_firmness', options: () => ['Firm — don\'t go over', 'Flexible for the right trip'],
    },
    {
      id: 'dailyspend', ask: () => ({ text: 'And day to day — food, activities, getting around town?', hint: 'So your total is realistic.' }),
      type: 'single', field: 'daily_spend', options: () => ['Easy-going', 'Comfortable', 'Treat ourselves'],
    },
    {
      id: 'programs',
      ask: (s) => ({ text: /^Yes/.test(s.answers.flights_booked || '') ? 'Any points to use for stays, or flights within ' + (s.p.region ? s.p.region.key : 'the trip') + '? Pick every program you have.' : 'Any points to use? Pick every program you (or your travel partner) have.', hint: 'Optional — plenty of great trips are cash. Card points like Amex can move into several airlines.' }),
      type: 'programs', field: 'points_programs',
      react: (s, v) => {
        if (/none/i.test(v)) return 'All good — we\'ll find the smartest cash prices.';
        if (/Amex|Westpac|NAB|ANZ|CommBank/.test(v)) return 'Nice — your card points can transfer into airline programs, which gives us more ways to find good seats.';
        return 'Great, that gives us options.';
      },
    },
    {
      id: 'balances', when: (s) => s.programs.length > 0,
      ask: () => ({ text: 'Roughly how many points in each?', hint: 'Ballpark is fine. Include a partner\'s balance if you\'d pool them.' }),
      type: 'balances', field: 'points_balances',
    },
    {
      id: 'status', optional: true, when: (s) => s.programs.length > 0,
      ask: () => ({ text: 'Any airline status?', hint: 'Status can unlock better seats, lounges and free bags.' }),
      type: 'single', field: 'status', options: () => ['None', 'Qantas Silver', 'Qantas Gold', 'Qantas Platinum / P1', 'Velocity Gold', 'Velocity Platinum'], other: 'Other status',
    },
    {
      id: 'cabin', when: (s) => !/^Yes/.test(s.answers.flights_booked || ''),
      ask: (s) => ({ text: s.answers.flights_booked === 'Outbound only' ? 'For the flight home, which cabin?' : s.p.cabin ? `You mentioned ${s.p.cabin.toLowerCase()}. For the long flights, how firm is that?` : 'For the long flights, which cabin?' }),
      type: 'single', field: 'cabin_longhaul',
      options: (s) => s.p.cabin === 'Business' || s.p.cabin === 'First'
        ? [`${s.p.cabin} both ways — must have`, `${s.p.cabin} if possible, premium economy as backup`, `${s.p.cabin} one way is fine`]
        : ['Economy', 'Premium economy', 'Business', 'First', 'Business if points allow, else premium economy'],
    },
    {
      id: 'reserve', when: (s) => s.programs.length > 0,
      ask: () => ({ text: 'How hard should we use your points?' }),
      type: 'single', field: 'points_reserve',
      options: () => ['Use them for the best value', 'Keep some in reserve', 'Use as few as possible — save them'],
    },

    // ---- Must-haves & judgement calls ----
    {
      id: 'priorities', ask: () => ({ text: 'What matters most? Tap your top 3, in order.', hint: 'This is how we weigh every trade-off in your plan.' }),
      type: 'rank', field: 'priorities', max: 3,
      options: () => ['Price', 'Comfort', 'Experiences', 'Weather', 'Ease of travel', 'Using points well'],
    },
    {
      id: 'mustdos', ask: () => ({ text: 'What must this trip include?', hint: 'Fixed dates, events, places or experiences — e.g. "Wimbledon on 3 July", "a cooking class in Tuscany".' }),
      type: 'textarea', field: 'must_dos', optional: true, placeholder: 'Type your must-dos…',
    },
    {
      id: 'avoid', optional: true, ask: () => ({ text: 'Anything to avoid or work around?', hint: 'e.g. no red-eyes, mobility or dietary needs, places you\'ve already been.' }),
      type: 'textarea', field: 'avoid', placeholder: 'Optional',
    },
    {
      id: 'tradeoffs', ask: () => ({ text: 'If a small change made the trip better — shifting a day, swapping a stop, or getting a cheaper or better seat — should we suggest it?' }),
      type: 'single', field: 'tradeoffs',
      options: () => ['Yes — always show me the smart swap', 'Only if it moves less than a day', 'No — my dates are fixed'],
    },
    {
      id: 'ideas', when: (s) => !isShort(s), ask: () => ({ text: 'Open to a place you didn\'t mention, if it fits better?' }),
      type: 'single', field: 'open_to_ideas', options: () => ['Yes, I love ideas', 'Maybe one', 'No, stick to my list'],
    },
    { id: 'contact', ask: () => ({ text: 'Last step — where should we send your free outcome?' }), type: 'contact', field: 'email' },
    { id: 'review', ask: () => ({ text: 'Here\'s your brief. Look right?' }), type: 'review', field: 'review' },
  ];

  // ---------- State ----------
  let S = null;
  const chat = $('#chat'), composer = $('#composer'), dialog = $('#intake');
  let lastFocus = null;

  function fresh(sentence) {
    const p = parse(sentence);
    const a = { sentence: p.sentence };
    if (p.length) a.trip_length = p.length;
    if (p.origin) a.origin = p.origin;
    if (p.exactDate) { a.when = p.exactDate; a.date_flexibility = p.dateFixed ? 'Fixed (flight date)' : ''; }
    if (p.adults && (!p.children ? !p.family : !!p.childAges)) { a.adults = String(p.adults); a.children = String(p.children || 0); if (p.childAges) a.child_ages = p.childAges; }
    if (p.minNights) a.pace = `At least ${p.minNights} nights per stop`;
    if (p.infant || (p.family && p.children)) a.occasion = 'Family holiday';
    if (p.flightNote) a.known_flights = p.flightNote;
    return { p, answers: a, programs: p.programHints.slice(), balances: {}, history: [], idx: -1 };
  }

  const visible = (i) => !STEPS[i].when || STEPS[i].when(S);
  function nextIndex(from) { for (let i = from + 1; i < STEPS.length; i++) if (visible(i)) return i; return -1; }
  function progress() {
    const total = STEPS.filter((_, i) => visible(i)).length;
    const done = STEPS.slice(0, Math.max(S.idx, 0)).filter((_, i) => visible(i)).length;
    $('#intake-progress').style.width = Math.round((done / total) * 100) + '%';
  }

  function scroll() { requestAnimationFrame(() => { chat.scrollTop = chat.scrollHeight; }); }
  function bot(text, hint, extra) {
    const m = el('div', { class: 'msg bot' }, text, hint ? el('span', { class: 'hint', text: hint }) : null, extra || null);
    chat.append(m); scroll(); return m;
  }
  function user(text) { const m = el('div', { class: 'msg user', text }); chat.append(m); scroll(); return m; }
  function typing() {
    const t = el('div', { class: 'msg bot typing', 'aria-label': 'typing' }, el('i'), el('i'), el('i'));
    chat.append(t); scroll(); return t;
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms));

  // ---------- Open / close ----------
  function open(sentence) {
    lastFocus = document.activeElement;
    S = fresh(sentence);
    chat.textContent = ''; composer.textContent = '';
    dialog.hidden = false; document.body.classList.add('locked');
    user(sentence);
    intro().then(() => go(nextIndex(-1)));
  }
  function close() {
    dialog.hidden = true; document.body.classList.remove('locked');
    if (lastFocus) lastFocus.focus();
  }

  async function intro() {
    const t = typing(); await wait(700); t.remove();
    const p = S.p, tags = [];
    if (p.length) tags.push(p.length);
    if (p.regions) tags.push(...p.regions.map((r) => r.key).filter((k, i, arr) => arr.indexOf(k) === i));
    if (p.origin) tags.push('from ' + p.origin);
    if (p.cities && p.cities.length) tags.push(...p.cities);
    if (p.exactDate) tags.push((p.dateFixed ? 'leaving ' : '') + p.exactDate);
    else if (p.month) tags.push(p.month + (p.year ? ' ' + p.year : ''));
    else if (p.season) tags.push(p.season + (p.year ? ' ' + p.year : ''));
    else if (p.year) tags.push(p.year);
    if (p.cabin) tags.push(p.cabin);
    if (p.adults) tags.push(p.adults + (p.adults > 1 ? ' adults' : ' adult'));
    if (p.children) tags.push(p.infant && p.children === 1 ? 'baby' + (p.childAges && p.childAges !== 'baby' ? ' (' + p.childAges + ')' : '') : p.children + (p.children > 1 ? ' kids' : ' kid') + (p.childAges ? ' (' + p.childAges + ')' : ''));
    if (p.airline) tags.push(p.flightNote.split(' from ')[0].split(' to ')[0].split(',')[0]);
    if (p.minNights) tags.push(`min ${p.minNights} nights per stop`);
    if (p.interests && p.interests.length) tags.push(...p.interests.map((x) => (x === 'Hiking & nature' ? 'mountains' : x.toLowerCase()) + (p.lean && x.toLowerCase().startsWith(p.lean.slice(0, 5)) ? ' (lean)' : '')));
    if (p.points) tags.push(p.points + ' points');
    p.programHints.forEach((x) => tags.push(x));
    const text = tags.length ? 'Love it. Here\'s what I picked up:' : 'Love it. Let\'s shape this together.';
    bot(text, 'I\'ll only ask what changes the plan — about 4 minutes.', tags.length ? el('div', { class: 'tags' }, tags.map((x) => el('span', { text: x }))) : null);
    await wait(350);
  }

  async function go(i) {
    composer.textContent = '';
    if (i < 0) return;
    S.idx = i; progress();
    const step = STEPS[i];
    const t = typing(); await wait(450); t.remove();
    const q = step.ask(S);
    const node = bot(q.text, q.hint);
    S.history.push({ i, nodes: [node] });
    renderInput(step);
  }

  async function answer(step, display, values) {
    Object.assign(S.answers, values);
    const h = S.history[S.history.length - 1];
    h.nodes.push(user(display || 'Skipped'));
    composer.textContent = '';
    const r = step.react && display ? step.react(S, display) : null;
    if (r) { const t = typing(); await wait(500); t.remove(); h.nodes.push(bot(r)); }
    go(nextIndex(S.idx));
  }

  function back() {
    if (!S || S.history.length < 2) return;
    const cur = S.history.pop();
    cur.nodes.forEach((n) => n.remove());
    const prev = S.history[S.history.length - 1];
    prev.nodes.slice(1).forEach((n) => n.remove());
    prev.nodes = prev.nodes.slice(0, 1);
    S.idx = prev.i; progress();
    composer.textContent = '';
    renderInput(STEPS[prev.i]);
  }

  // ---------- Input renderers ----------
  function actions(onNext, step, nextLabel) {
    const btn = el('button', { class: 'btn btn-accent', type: 'button', onclick: onNext }, nextLabel || 'Continue');
    const skip = step.optional ? el('button', { class: 'skip', type: 'button', onclick: () => answer(step, '', { [step.field]: '' }) }, 'Skip') : el('span');
    return { row: el('div', { class: 'actions' }, skip, btn), btn };
  }

  function otherField(label, id) {
    return el('div', { class: 'field' }, el('label', { for: id, text: label }), el('input', { id, type: 'text', maxlength: '200' }));
  }

  function renderInput(step) {
    const box = composer;
    const opts = step.options ? step.options(S) : [];

    if (step.type === 'single') {
      const wrap = el('div', { class: 'choices', role: 'group', 'aria-label': 'Choose one' },
        opts.map((o) => el('button', { class: 'chip', type: 'button', onclick: () => answer(step, o, { [step.field]: o }) }, o)));
      box.append(wrap);
      if (step.other) {
        const id = 'o-' + step.id;
        const f = otherField(step.other, id);
        const go2 = () => { const v = $('#' + id).value.trim(); if (v) answer(step, v, { [step.field]: v }); };
        f.querySelector('input').addEventListener('keydown', (e) => { if (e.key === 'Enter') go2(); });
        box.append(el('div', { class: 'row' }, f, el('button', { class: 'btn btn-ghost', type: 'button', onclick: go2 }, 'Use this')));
      }
      if (step.optional) box.append(actions(() => {}, step).row.firstChild);
      focusFirst();
      return;
    }

    if (step.type === 'multi') {
      const kept = step.keep ? step.keep(S) : [];
      const picked = new Set(step.preselect ? kept : []);
      if (step.preselect) kept.forEach((k) => { if (!opts.includes(k)) opts.unshift(k); });
      const wrap = el('div', { class: 'choices', role: 'group', 'aria-label': 'Choose any' },
        opts.map((o) => el('button', {
          class: 'chip', type: 'button', 'aria-pressed': String(picked.has(o)),
          onclick: (e) => { const b = e.currentTarget; const on = !picked.has(o); on ? picked.add(o) : picked.delete(o); b.setAttribute('aria-pressed', String(on)); },
        }, o)));
      box.append(wrap);
      let id = null;
      if (step.other) { id = 'o-' + step.id; box.append(otherField(step.other, id)); }
      const a = actions(() => {
        const all = (step.preselect ? [] : kept).concat([...picked]);
        const extra = id ? $('#' + id).value.trim() : '';
        if (extra) all.push(extra);
        if (!all.length && !step.optional) { all.push('Open — suggest the best'); }
        const v = (all.length > 1 ? all.filter((x) => !/^(None|No)$|^None of/.test(x)) : all).join(', ');
        answer(step, v, { [step.field]: v });
      }, step);
      box.append(a.row); focusFirst(); return;
    }

    if (step.type === 'rank') {
      const order = [];
      const btns = opts.map((o) => el('button', {
        class: 'chip', type: 'button', 'aria-pressed': 'false',
        onclick: () => {
          const i = order.indexOf(o);
          if (i >= 0) order.splice(i, 1); else if (order.length < step.max) order.push(o);
          btns.forEach((b, k) => {
            const r = order.indexOf(opts[k]);
            b.setAttribute('aria-pressed', String(r >= 0));
            b.textContent = (r >= 0 ? (r + 1) + '. ' : '') + opts[k];
          });
          a.btn.disabled = order.length === 0;
        },
      }, o));
      box.append(el('div', { class: 'choices', role: 'group', 'aria-label': 'Pick up to ' + step.max + ', in order' }, btns));
      const a = actions(() => {
        const v = order.map((x, k) => `${k + 1}. ${x}`).join(', ');
        answer(step, v, { [step.field]: v });
      }, step);
      a.btn.disabled = true;
      box.append(a.row); focusFirst(); return;
    }

    if (step.type === 'textarea') {
      const id = 't-' + step.id;
      box.append(el('div', { class: 'field' }, el('label', { for: id, class: 'sr-only', text: step.id }), el('textarea', { id, maxlength: '1500', placeholder: step.placeholder || '' })));
      const a = actions(() => { const v = $('#' + id).value.trim(); answer(step, v, { [step.field]: v }); }, step);
      box.append(a.row); $('#' + id).focus(); return;
    }

    if (step.type === 'when') {
      const pre = S.p.month ? `${S.p.month}${S.p.year ? ' ' + S.p.year : ''}`
        : S.answers.season_check && !/not sure/i.test(S.answers.season_check) ? S.answers.season_check.replace(/^.*\((.*)\)$/, '$1') + (S.p.year ? ' ' + S.p.year : '')
        : S.p.year || '';
      box.append(el('div', { class: 'field' }, el('label', { for: 'w-when', text: 'Dates or month' }),
        el('input', { id: 'w-when', type: 'text', value: pre, placeholder: 'e.g. leave around 10 June 2027', maxlength: '120' })));
      let flex = '';
      const chips = ['Exact dates', '± 3 days', '± 1 week', 'Any time that month', 'Totally flexible'].map((o) => el('button', {
        class: 'chip', type: 'button', 'aria-pressed': 'false',
        onclick: (e) => { flex = o; chips.forEach((c) => c.setAttribute('aria-pressed', String(c === e.currentTarget))); },
      }, o));
      box.append(el('div', { class: 'group-label', text: 'How flexible?' }), el('div', { class: 'choices' }, chips));
      const a = actions(() => {
        const w = $('#w-when').value.trim() || 'Not sure yet';
        answer(step, flex ? `${w} · ${flex}` : w, { when: w, date_flexibility: flex });
      }, step);
      box.append(a.row); $('#w-when').focus(); return;
    }

    if (step.type === 'travellers') {
      let adults = S.p.adults || S.p.party || 2, kids = S.p.children || (S.p.family && !S.p.children ? 2 : 0);
      if (S.p.party && S.p.family) { adults = 2; kids = Math.max(S.p.party - 2, 0); }
      const make = (label, get, set, min) => {
        const out = el('output', { 'aria-live': 'polite', text: String(get()) });
        return el('div', { class: 'field', style: 'flex:0 1 auto' }, el('span', { style: 'font-size:.88rem;font-weight:600', text: label }),
          el('div', { class: 'stepper' },
            el('button', { type: 'button', 'aria-label': 'Fewer ' + label.toLowerCase(), onclick: () => { set(Math.max(min, get() - 1)); out.textContent = get(); ages.hidden = kids === 0; } }, '−'),
            out,
            el('button', { type: 'button', 'aria-label': 'More ' + label.toLowerCase(), onclick: () => { set(Math.min(12, get() + 1)); out.textContent = get(); ages.hidden = kids === 0; } }, '+')));
      };
      const ages = otherField('Children\'s ages', 'tr-ages'); ages.hidden = kids === 0;
      const adultAges = new Set();
      const ageChips = ['Under 30', '30s–40s', '50s–60s', '70+'].map((o) => el('button', {
        class: 'chip', type: 'button', 'aria-pressed': 'false',
        onclick: (e) => { const on = !adultAges.has(o); on ? adultAges.add(o) : adultAges.delete(o); e.currentTarget.setAttribute('aria-pressed', String(on)); },
      }, o));
      box.append(el('div', { class: 'row' }, make('Adults', () => adults, (v) => { adults = v; }, 1), make('Children', () => kids, (v) => { kids = v; }, 0)), ages,
        el('div', { class: 'group-label', text: 'Adults\' ages (pick any)' }), el('div', { class: 'choices' }, ageChips));
      const a = actions(() => {
        const ageTxt = kids ? $('#tr-ages').value.trim() : '';
        const aa = [...adultAges].join(', ');
        const v = `${adults} adult${adults > 1 ? 's' : ''}${aa ? ' (' + aa + ')' : ''}` + (kids ? `, ${kids} child${kids > 1 ? 'ren' : ''}${ageTxt ? ' (' + ageTxt + ')' : ''}` : '');
        answer(step, v, { adults: String(adults), children: String(kids), child_ages: ageTxt, adult_ages: aa });
      }, step);
      box.append(a.row); focusFirst(); return;
    }

    if (step.type === 'programs') {
      const picked = new Set(S.programs);
      const none = el('button', { class: 'chip', type: 'button', 'aria-pressed': 'false' }, 'None — cash only');
      const all = [];
      PROGRAMS.forEach((g) => {
        box.append(el('div', { class: 'group-label', text: g.group }));
        box.append(el('div', { class: 'choices' }, g.items.map((o) => {
          const b = el('button', {
            class: 'chip', type: 'button', 'aria-pressed': String(picked.has(o)),
            onclick: () => { const on = !picked.has(o); on ? picked.add(o) : picked.delete(o); b.setAttribute('aria-pressed', String(on)); none.setAttribute('aria-pressed', 'false'); },
          }, o);
          all.push(b); return b;
        })));
      });
      none.addEventListener('click', () => { picked.clear(); all.forEach((b) => b.setAttribute('aria-pressed', 'false')); none.setAttribute('aria-pressed', 'true'); });
      box.append(el('div', { class: 'choices' }, none));
      const a = actions(() => {
        S.programs = [...picked];
        const v = S.programs.length ? S.programs.join(', ') : 'None — cash only';
        answer(step, v, { points_programs: v });
      }, step);
      box.append(a.row); focusFirst(); return;
    }

    if (step.type === 'balances') {
      const grid = el('div', { class: 'balances' }, S.programs.map((p, k) => el('div', { class: 'field' },
        el('label', { for: 'b-' + k, text: p }),
        el('input', { id: 'b-' + k, type: 'text', inputmode: 'numeric', placeholder: k === 0 && S.p.points ? S.p.points : 'e.g. 150,000', value: S.balances[p] || '' }))));
      box.append(grid);
      const a = actions(() => {
        const parts = [];
        S.programs.forEach((p, k) => { const v = $('#b-' + k).value.trim(); S.balances[p] = v; if (v) parts.push(`${p}: ${v}`); });
        const v = parts.join('; ') || 'Not sure';
        answer(step, v, { points_balances: v });
      }, step);
      box.append(a.row); focusFirst(); return;
    }

    if (step.type === 'contact') {
      const err = el('p', { class: 'error', role: 'alert' });
      box.append(
        el('div', { class: 'row' },
          el('div', { class: 'field' }, el('label', { for: 'c-name', text: 'First name' }), el('input', { id: 'c-name', type: 'text', autocomplete: 'given-name', maxlength: '80', value: S.answers.name || '' })),
          el('div', { class: 'field' }, el('label', { for: 'c-email', text: 'Email' }), el('input', { id: 'c-email', type: 'email', autocomplete: 'email', required: true, maxlength: '120', value: S.answers.email || '' }))),
        el('div', { class: 'row' },
          el('div', { class: 'field' }, el('label', { for: 'c-phone', text: 'Mobile (optional)' }), el('input', { id: 'c-phone', type: 'tel', autocomplete: 'tel', maxlength: '30', value: S.answers.phone || '' })),
          el('div', { class: 'field' }, el('label', { for: 'c-heard', text: 'How did you hear about us?' }),
            el('select', { id: 'c-heard' }, ['', 'Friend or family', 'Social media', 'Points forum or blog', 'Search', 'Other'].map((o) => el('option', { value: o, text: o || 'Choose…' }))))),
        el('label', { class: 'check' }, el('input', { id: 'c-wait', type: 'checkbox', checked: true }), 'Put me on the waitlist for the book-ready plan (no payment now).'),
        el('label', { class: 'check' }, el('input', { id: 'c-ok', type: 'checkbox' }), el('span', {}, 'I\'m happy for Itinerist to contact me about my trip. ', el('a', { href: 'privacy.html', target: '_blank', rel: 'noopener', text: 'Privacy' }))),
        err);
      const a = actions(() => {
        const email = $('#c-email').value.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = 'Please enter a valid email so we can send your outcome.'; $('#c-email').focus(); return; }
        if (!$('#c-ok').checked) { err.textContent = 'Please tick the box so we can contact you about your trip.'; return; }
        const name = $('#c-name').value.trim();
        answer(step, `${name ? name + ' · ' : ''}${email}`, {
          name, email, phone: $('#c-phone').value.trim(), heard: $('#c-heard').value, waitlist: $('#c-wait').checked ? 'Yes' : 'No',
        });
      }, step, 'Review my brief');
      box.append(a.row); $('#c-name').focus(); return;
    }

    if (step.type === 'review') {
      const rows = briefRows();
      const h = S.history[S.history.length - 1];
      const card = el('div', { class: 'summary' }, el('dl', {}, rows.flatMap(([k, v]) => [el('dt', { text: k }), el('dd', { text: v })])));
      chat.append(card); h.nodes.push(card); scroll();
      const err = el('p', { class: 'error', role: 'alert' });
      const a = actions(() => submit(a.btn, err), step, 'Send my brief →');
      box.append(err, a.row); a.btn.focus(); return;
    }
  }

  function focusFirst() { const f = composer.querySelector('button.chip, input, textarea'); if (f) f.focus({ preventScroll: true }); }

  // ---------- Brief + submit ----------
  const LABELS = [
    ['sentence', 'Request'], ['origin', 'From'], ['known_flights', 'Flights mentioned'], ['flights_booked', 'Flights booked'], ['destinations', 'Places'], ['been_before', 'Been before'], ['season_check', 'Season'], ['when', 'When'],
    ['date_flexibility', 'Flexibility'], ['trip_length', 'Length'], ['travellers', 'Travellers'], ['occasion', 'Occasion'],
    ['experience', 'Experience'], ['access_needs', 'Plan around'], ['interests', 'Interests'], ['pace', 'Pace'], ['ease', 'Travel days'], ['weather', 'Weather'],
    ['getting_around', 'Getting around'], ['stay_types', 'Stays'], ['hotel_standard', 'Standard'], ['hotel_style', 'Must-haves in stays'],
    ['hotel_location', 'Location'], ['cash_budget', 'Cash budget'], ['budget_firmness', 'Budget is'], ['daily_spend', 'Day-to-day spend'], ['points_programs', 'Points programs'], ['points_balances', 'Balances'],
    ['status', 'Status'], ['cabin_longhaul', 'Long-haul cabin'], ['points_reserve', 'Points use'], ['priorities', 'Top priorities'], ['must_dos', 'Must-dos'], ['avoid', 'Avoid'],
    ['tradeoffs', 'Trade-offs'], ['open_to_ideas', 'New ideas'], ['name', 'Name'], ['email', 'Email'], ['phone', 'Mobile'], ['waitlist', 'Waitlist'],
  ];
  function briefRows() {
    const a = Object.assign({}, S.answers);
    if (!a.origin && S.p.origin) a.origin = S.p.origin;
    if (!a.trip_length && S.p.length) a.trip_length = S.p.length;
    a.travellers = `${a.adults || '?'} adults${a.adult_ages ? ' (' + a.adult_ages + ')' : ''}` + (a.children && a.children !== '0' ? `, ${a.children} children${a.child_ages ? ' (' + a.child_ages + ')' : ''}` : '');
    return LABELS.map(([k, label]) => [label, a[k]]).filter(([, v]) => v);
  }

  // ---------- Sending: enquiry + instant preview ----------
  const FORM_ENDPOINT = '';
  const FORM_ACCESS_KEY = '';
  const PREVIEW_ENDPOINT = '';
  const FIELDS = ['sentence', 'origin', 'destinations', 'season_check', 'when', 'date_flexibility', 'trip_length', 'adults', 'children', 'child_ages',
    'adult_ages', 'occasion', 'experience', 'ease', 'weather', 'getting_around', 'stay_types',
    'known_flights', 'flights_booked', 'been_before', 'access_needs', 'budget_firmness', 'daily_spend', 'priorities',
    'points_programs', 'points_balances', 'status', 'cabin_longhaul', 'cash_budget', 'points_reserve', 'hotel_standard', 'hotel_style',
    'hotel_location', 'pace', 'interests', 'must_dos', 'avoid', 'tradeoffs', 'open_to_ideas', 'name', 'email', 'phone', 'heard', 'waitlist'];
  const money = (n) => '$' + Math.round(Number(n) || 0).toLocaleString('en-AU');

  async function postForm(pairs) {
    const body = new URLSearchParams({ 'form-name': 'trip-enquiry' });
    for (const [k, v] of Object.entries(pairs)) body.append(k, v == null ? '' : String(v));
    if (FORM_ACCESS_KEY) body.append('access_key', FORM_ACCESS_KEY);
    const res = await fetch(FORM_ENDPOINT || '/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: body.toString(),
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
  }

  async function getPreview(brief) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 90000);
    try {
      const res = await fetch(PREVIEW_ENDPOINT, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brief }), signal: ctrl.signal,
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (!data || !data.preview || !Array.isArray(data.preview.stops)) throw new Error('bad preview');
      return data.preview;
    } finally { clearTimeout(timer); }
  }

  const LOCK = () => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', '15'); svg.setAttribute('height', '15'); svg.setAttribute('viewBox', '0 0 16 16'); svg.setAttribute('aria-label', 'Locked');
    svg.innerHTML = '<rect x="3" y="7" width="10" height="7" rx="2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" fill="none" stroke="currentColor" stroke-width="1.4"/>';
    return svg;
  };

  function renderPreview(pv, a) {
    const nights = pv.stops.reduce((t, x) => t + (Number(x.nights) || 0), 0);
    const metric = (b, label) => el('div', { class: 'pc-metric' }, el('b', { text: b }), el('span', { text: label }));
    const card = el('div', { class: 'pcard' },
      el('div', { class: 'pc-top' }, el('span', { class: 'pc-label', text: 'Your trip preview' }), el('span', { class: 'pill-live', text: 'Planned' })),
      el('h3', { text: pv.headline }),
      el('div', { class: 'pc-metrics' },
        metric(nights + ' nights', 'in total'), metric(String(pv.stops.length), pv.stops.length === 1 ? 'stop' : 'stops'),
        metric(String(pv.travel_days), 'travel days'), metric(pv.fit_score + '%', 'trip fit')),
      el('ol', { class: 'pc-stops', 'aria-label': 'Your stops, names locked' }, pv.stops.map((x) => el('li', { class: 'k-' + x.kind },
        el('span', { class: 'pc-n', text: x.nights + (x.nights === 1 ? ' night' : ' nights') }),
        el('span', { class: 'pc-t' }, el('span', { text: x.label }), el('small', { text: x.area })),
        LOCK()))),
      el('div', { class: 'pc-cost' }, el('b', { text: money(pv.cost_low_aud) + '–' + money(pv.cost_high_aud).slice(1) }), el('span', { text: 'estimated total for all of you' })),
      pv.saving_note ? el('p', { class: 'pc-note', text: pv.saving_note }) : null,
      el('dl', { class: 'pc-info' },
        el('dt', { text: 'Weather' }), el('dd', { text: pv.weather }),
        el('dt', { text: 'Stays' }), el('dd', { text: pv.stays }),
        el('dt', { text: 'Why it fits' }), el('dd', { text: (pv.fit_reasons || []).join(' · ') })),
    );
    const fee = money(pv.fee_aud);
    const unlockBtn = el('button', { class: 'btn btn-accent', type: 'button' }, 'Unlock full plan · ' + fee);
    unlockBtn.addEventListener('click', async () => {
      unlockBtn.disabled = true; unlockBtn.textContent = 'Requested';
      bot(`Great. We'll email ${a.email} within 1 business day to unlock your full plan: every place, date, stay and booking, in order.`);
      try { await postForm({ subject: 'Unlock request: ' + (a.sentence || '').slice(0, 60), email: a.email, name: a.name || '', unlock_requested: 'Yes', quoted_fee: pv.fee_aud, trip_value: pv.trip_value_aud, preview_summary: pv.headline }); } catch (e) { /* the enquiry itself was already saved */ }
    });
    card.append(el('div', { class: 'pc-unlock' }, unlockBtn,
      el('p', { text: `${pv.fee_percent || '1.5'}% of a ${money(pv.trip_value_aud)} trip, incl. GST. Places, dates and bookings are in the full plan.` }),
      pv.caveats ? el('p', { class: 'pc-cav', text: pv.caveats }) : null));
    const h = S.history[S.history.length - 1];
    chat.append(card); h.nodes.push(card); scroll();
  }

  async function submit(btn, err) {
    btn.disabled = true; btn.textContent = 'Sending…'; err.textContent = '';
    const a = Object.assign({}, S.answers);
    if (!a.origin && S.p.origin) a.origin = S.p.origin;
    if (!a.trip_length && S.p.length) a.trip_length = S.p.length;

    // 1. Instant preview (when the preview service is switched on).
    let preview = null;
    if (PREVIEW_ENDPOINT) {
      composer.textContent = '';
      const t = bot('Planning your trip…', 'Checking routes, weather, stays and costs. This takes about 20 seconds.');
      const brief = {};
      FIELDS.forEach((f) => { if (a[f] && !/^(name|email|phone|heard)$/.test(f)) brief[f] = a[f]; });
      try { preview = await getPreview(brief); } catch (e) { preview = null; }
      t.remove();
    }

    // 2. Save the enquiry (with the preview and quoted fee, so you can follow up).
    const pairs = { subject: 'New trip enquiry: ' + (a.sentence || '').slice(0, 80) };
    FIELDS.forEach((f) => { pairs[f] = a[f] || ''; });
    pairs.brief = briefRows().map(([k, v]) => `${k}: ${v}`).join('\n');
    if (preview) {
      pairs.quoted_fee = preview.fee_aud; pairs.trip_value = preview.trip_value_aud;
      pairs.preview_summary = preview.headline + '\n' + preview.stops.map((x) => `${x.nights}n · ${x.label} (${x.area})`).join('\n');
    }
    let saved = true;
    try { await postForm(pairs); } catch (e) { saved = false; }

    if (!saved && !preview) {
      if (!PREVIEW_ENDPOINT) { btn.disabled = false; btn.textContent = 'Try again'; }
      else { composer.append(el('div', { class: 'actions' }, el('span'), btn)); btn.disabled = false; btn.textContent = 'Try again'; composer.append(err); }
      err.textContent = 'Sorry, that didn\'t send. Please try again, or email us at hello@itinerist.com.';
      return;
    }
    composer.textContent = '';
    $('#intake-progress').style.width = '100%';
    const first = a.name ? `, ${a.name}` : '';
    if (preview) {
      bot(`Here's your trip${first}.`, 'The places, dates and bookings are locked until you unlock the full plan.');
      renderPreview(preview, a);
      if (!saved) bot('We couldn\'t save your details just now. Please email us at hello@itinerist.com so we can follow up.');
    } else {
      bot(`You're in${first}!` + '\n\nYour trip preview (the shape of the trip, what it costs and what you save) will arrive at ' + a.email + ' within 2 business days.',
        a.waitlist === 'Yes' ? 'You\'re also on the waitlist for the book-ready plan. Nothing to pay now.' : null);
    }
    composer.append(el('div', { class: 'actions' }, el('span'), el('button', { class: 'btn btn-ink', type: 'button', onclick: close }, 'Done')));
  }

  // ---------- Wire up the page ----------
  const form = $('#ask-form'), input = $('#ask-input');
  const autosize = () => { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 160) + 'px'; };
  input.addEventListener('input', autosize);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = input.value.trim();
    if (v.length < 4) { input.focus(); input.setAttribute('placeholder', 'Tell us where and roughly when — one sentence is plenty'); return; }
    open(v);
  });
  document.querySelectorAll('[data-example]').forEach((b) => b.addEventListener('click', () => { input.value = b.dataset.example; autosize(); input.focus(); }));
  document.querySelectorAll('[data-start]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); setTimeout(() => input.focus({ preventScroll: true }), 350);
  }));
  $('#intake-close').addEventListener('click', close);
  $('#intake-back').addEventListener('click', back);
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') { // keep focus inside the dialog
      const f = [...dialog.querySelectorAll('button, input, textarea, select, a[href]')].filter((n) => !n.disabled && n.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });
  const header = $('#header');
  window.addEventListener('scroll', () => header.classList.toggle('scrolled', window.scrollY > 8), { passive: true });

  // Gentle reveal on scroll.
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    revealEls.forEach((n) => io.observe(n));
  } else revealEls.forEach((n) => n.classList.add('in'));

  // Exposed for tests only.
  window.__planParse = parse;
})();
