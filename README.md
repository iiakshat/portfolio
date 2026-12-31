# akshatsanghvi.vercel.app

My portfolio. Plain HTML, CSS and JavaScript, no build step. Everything Vercel serves is in `public/`.

| File | What it does |
|---|---|
| `public/index.html` | All the words on the page |
| `public/css/site.css` | Layout and colours |
| `public/js/cord.js` | The phone cord: rope physics and the shape of the coil |
| `public/js/pen.js` | Draws the cord and the call line with WebGL, so they stay smooth |
| `public/js/main.js` | Hero, latency lanes, the example call, the 300 bars, the Jarvis demo |
| `public/js/keypad.js`, `scenes.js` | The project keypad and its nine drawings |
| `public/js/audio.js` | Key tones, dial tone and the mumbling callers |
| `public/Akshat-Sanghvi-Resume.pdf` | Replace this file to update the resume everywhere on the site |

To run it locally:

```
python -m http.server 8000 --directory public
```

`app.py`, `templates/`, `static/` and `requirements.txt` are the old Flask version. Nothing uses them any more.
