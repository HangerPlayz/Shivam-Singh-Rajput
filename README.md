# Pay By UPI

Static site — open `index.html` directly, or host the folder anywhere (Netlify, GitHub Pages, Vercel…). No build step.

```
index.html          both views (Home, Credits) + payment popup
css/styles.css
js/effects.js       toast, copy helper, 3D tilt, cursor, scroll reveal
js/music.js         looped music, autoplay fallback, play/pause
js/payment.js       copy UPI ID, amount popup, validation, UPI deep links
js/credits.js       infinite credits scroll
js/main.js          loader, Home/Credits routing
assets/             qr.png, icons/, audio/song.mp3, bg/, fonts/
```

Change payee/UPI ID: `CONFIG` at the top of `js/payment.js` (and the text in `index.html`).
Add a Snapchat icon: save it as `assets/icons/snapchat.jpg`, then in `index.html` replace
`<span class="social-icon social-icon--text">SC</span>` with
`<span class="social-icon"><img src="assets/icons/snapchat.jpg" alt=""></span>`.
