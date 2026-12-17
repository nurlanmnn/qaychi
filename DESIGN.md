# Design: Salon

Bottle green and cream, one bold sans, cards that feel like a real booking app. Tokens live in `src/app/globals.css`.

- **Type.** Manrope for everything. 800 (`font-display`, `.title`) for headings, shop names, times and big amounts; 700 for buttons, chosen values and prices; 400-600 for text. It covers Azerbaijani (`ə`) and Russian; check `ə` and `₼` before swapping it.
- **Color.** Cream `paper` ground, `card` for raised surfaces. `accent` bottle green for the main action, the chosen value and one full-colour panel per page (home hero, shop header, business steps). `brass` only as a small mark on green (today's hours, earliest times, check marks). Green, amber and red status colours only state a fact (came, unpaid, no-show).
- **Surfaces.** Rounded cards (`.panel`, `rounded-3xl`), no hairline-only lists. The home search sits as a white card overlapping the green hero. A soft green-tinted shadow only under things that float (search card, city list, map card).
- **Shape.** Buttons, chips and time slots are `rounded-xl`/`rounded-2xl`, not pills. Choices (service, place, deposit mode) are cards with a 2px border that turns green when picked.
- **Home.** Today's free times are shown up front: earliest three in the hero (desktop) and three time chips on every shop card. No photos yet, so cards show the shop's newest work photo or a monogram tile.
- **Search.** Live: results update as you type or pick a city. No search button.
- **Motion.** `ease-silk`, no bounce. `.unveil` for parts that appear as you choose. Off under reduced motion.
- **Booking.** The booking is written as one sentence that grows with each choice: "Saç kəsimi, Elvin ilə, 17 dekabr saat 14:30". Word order comes from `booking.sentence` in each dictionary.
