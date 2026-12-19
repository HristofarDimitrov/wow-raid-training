# Dry Pull raid trainer

An original browser game for practising raid mechanics: keep a rotation going while you dodge, stack, spread, soak, interrupt, swap and heal through damage.

- 8 original specs, two each for tank, healer, melee and ranged
- 3 built-in fights and 22 mechanic types
- A fight builder with per-mechanic tuning, your own labels and notes, health-percent triggers, exact time lists, and export and import as text

## Run it

It is a static site with no build step. Serve the folder with any web server, for example:

```
python -m http.server 8765
```

Then open http://localhost:8765.

## Layout

- `index.html` holds the page and styles
- `js/` holds the game (data, engine, mechanics, drawing, interface, setup screen)
- `dev/sim.js` is a scripted test player, loaded by hand in the browser console; it is not part of the site
