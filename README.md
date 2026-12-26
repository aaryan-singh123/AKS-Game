# AKS Games

A game portfolio website built with HTML, CSS and JavaScript. No build step or server code.

## Run
Extract the ZIP and open `index.html`. A local server works better:

    python -m http.server 8080      (then open http://localhost:8080)

## Add a game
1. Create `games/your-game/` with `index.html` and a thumbnail (1280x720). `preview.mp4` is optional.
2. In `my-games.js`, copy a game block, paste it at "PASTE YOUR NEXT GAME HERE" and edit it.
3. Save and refresh.

## Folder structure
    index.html            page layout (About / Contact text is here too)
    my-games.js           your games  <-- edit this one
    css/base.css          colours, fonts, background
    css/welcome.css       tap to start and welcome screen
    css/navigation.css    navbar, dropdown, buttons
    css/home.css          banner, game cards, player
    css/controls.css      footer, popup, logo, speaker, cursor
    css/responsive.css    tablet and mobile
    js/utils.js           shared helpers
    js/sound.js           music, effects, speaker button
    js/welcome.js         tap to start and welcome animation
    js/background.js      animated background
    js/app.js             cards, search, player
    js/hero3d.js          3D controller in the banner
    assets/               logo, icons, fonts, three.js
    games/                one folder per game

## Sound
The welcome screen shows on a fresh visit or new tab, not on refresh. Sound stops when you leave the tab or app.
Sound starts after "Tap to start" (after a refresh, on the first click if the browser blocks it). Click the speaker to mute or unmute; scroll over it to change volume.
The website volume applies to a game only if the game uses `games/shared/aks-game-audio.js`.

## Install as an app
Open the site on `http://localhost` or `https://` in Chrome and choose "Install page as app".

## Publish
Upload the whole folder to GitHub Pages or Netlify.

The games load three.js and fonts from the assets folder, so no third-party website is needed.
