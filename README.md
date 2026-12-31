# Night into day, a New Year ride from ArcGX

![Bose on the ArcGX arrow in a street that is half night and half morning, 2027 above him](assets/preview.jpg)

A small game for the phone browser. Bose rides an arrow through a city, and one tap turns the whole city from night to day and back. Neon walls stand only at night, sun walls stand only by day, so you tap at the right moment and glide through. The ride has no end and gets faster step by step. When it is over the year lights up over the city, the sun rises and a wish appears that you can send on with a name.

## Play

* Slide your finger to steer.
* Tap to turn night into day, or day into night. A second finger can tap while the first one steers.
* Stars count at night, suns count by day. The next lights on the street show which half of the day you will need.
* A tap at the last moment before a wall is "Great" or "Perfect" and gives extra points.
* Blocks of 2026 stand day and night. Steer around them.
* The sign with half a sun and half a moon is the golden hour: for a few seconds everything is open, points count double and the old blocks can be broken.
* Every big number of 2 0 2 7 raises the multiplier.

After three crashes, or with the button "To the wish", the ride goes into the first morning of 2027. On a computer use the arrow keys and the space bar, or the mouse.

## Names

The first screen asks for the name of the player. The first sign over the street says good morning to him, and the wish at the end is for him: "Happy New Year, Priya". Without a name the wish is for everybody.

* Opened with the plain link, the wish comes from ArcGX TechLabs.
* Opened with a link from a friend, the wish comes from the friend and ArcGX TechLabs, for example "From Suneel and ArcGX TechLabs".

The name stays on the phone. It is only part of a link when the player sends one.

## Send it with a name

The button "Send your wish" makes the link and a picture for stories, status and posts. You can also write the link by hand:

`https://arcgxtechlabs.github.io/2027/?to=Priya&from=Suneel&for=friends&s=5000`

| Part | What it does | Values |
| --- | --- | --- |
| `to` | who gets the ride, already written in the name field | text, up to 24 letters |
| `from` | who sends it, shown at the start and under the wish | text, up to 24 letters |
| `for` | which wish is shown | `family`, `friends`, `work`, or leave it out |
| `s` | score to beat | a number |

All parts are optional. Names are only shown as text, nothing is stored on a server.

## Put it online with GitHub Pages

1. Open Settings, then Pages in this repository.
2. Under Build and deployment choose Deploy from a branch.
3. Choose the branch `main` and the folder `/ (root)`, then Save.

The page is at https://arcgxtechlabs.github.io/2027/ and every change on `main` goes online after about a minute.

## Files

| Path | What it is |
| --- | --- |
| `index.html`, `style.css` | the page, the cards and the buttons |
| `app.js` | the finished script, made from `src` |
| `src/game.js` | the rules: what stands on the street, points, lives, speed |
| `src/street.js` | the endless street with its night look and its day look, walls, blocks, stars and suns |
| `src/city.js` | houses, the map city, river, sky and sunrise |
| `src/sign.js`, `src/path.js` | 2027 as roads in the map, as a sign in the sky and as big numbers on the street |
| `src/rider.js` | Bose: model, light, movement and face |
| `src/fx.js` | sparks, rings, weather, trail, fireworks, paper and birds |
| `src/post.js` | glow and film finish |
| `src/audio.js` | music with a night side and a day side, voice and the short sounds |
| `src/ui.js` | score, cards, names and sending |
| `src/card.js` | the wish picture |
| `src/main.js` | camera, story, touch control and speed control |
| `assets/` | 3D model, sound, font, logo and the preview picture for shared links |

## Change something

The page needs no server and no build to run. Only after a change in `src` make `app.js` again:

```
npm install
npm run build
```

`npm run dev` shows the page at http://localhost:8027 and rebuilds while you work.

After a change also raise the number in `app.js?v=3` and `style.css?v=3` in `index.html`, so phones that opened the page before load the new files at once.

Words that are easy to change: the wishes and who they are for are in `src/ui.js` (`KINDS`), the four words at the big numbers are in `src/game.js` (`WISHES`), the texts of the cards are in `index.html`, the signs over the street are in `src/street.js`.

## How it stays smooth on phones

The page measures the time of each picture. When a phone needs more than about 20 ms it lowers the resolution step by step, never the game. Everything is prepared before the Start button becomes active, so nothing has to load during the ride. Night and day are two looks of the same street in one drawing, so the change costs no extra time. The music clock leads and the picture follows it.

## Used work

* [three.js](https://threejs.org) (MIT), bundled in `app.js`
* Decoder of [meshoptimizer](https://github.com/zeux/meshoptimizer) (MIT), bundled in `app.js`
* [Outfit](https://github.com/Outfitio/Outfit-Fonts) font (SIL Open Font License 1.1)

The game idea, Bose, the ArcGX logo, the pictures, the music and the voice files belong to ArcGX TechLabs Private Limited.
