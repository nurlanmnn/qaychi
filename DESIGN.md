# Design: Silk

White ground, burgundy accent, hairline rules, a fine serif. Calm and precise. Tokens live in `src/app/globals.css`.

- **Type.** Noto Serif Display (`font-display`) for names, headings, dates, times and large amounts, 22px and up only, because its hairlines vanish when small. Onest for everything else, weights 400 and 500. Both cover Azerbaijani and Russian; check `ə` and `₼` before swapping either.
- **Color.** `accent` burgundy for the main action, the chosen value and the one full-colour panel per page. Green, amber and red only state a fact (came, unpaid, no-show). Red is orange-leaning so it never reads as the accent.
- **Surfaces.** Lists are rows between `line` rules, not cards. `.panel` is for a form that sits beside a list. No shadows, except under the open city list, which floats over the page.
- **Shape.** Buttons, chips and time slots are pills. Text fields are `rounded-xl`.
- **Motion.** `ease-silk`, no bounce. One reveal, `.unveil`, for parts that appear as you choose. Off under reduced motion.
- **Signature.** The booking is written as one sentence that grows with each choice: "Saç kəsimi, Elvin ilə, 17 dekabr saat 14:30". Word order comes from `booking.sentence` in each dictionary.
- **Mark.** Open scissors, burgundy on white or white on burgundy.
