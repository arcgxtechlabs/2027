# 2027, a New Year ride from ArcGX

![Bose on the ArcGX arrow in front of a night city, 2027 in light above him](assets/share.jpg)

A small game for the phone browser. Bose rides an arrow through a glowing night city. You slide left and right and catch 12 wishes, one for each month. At the end the camera rises and you see that the road you rode has written 2027. Then come the fireworks and a wish that you can send on with a name.

## Play

Open the page, press Start, then slide your finger left and right. A tap on one side also moves you to that side. On a computer use the arrow keys or drag with the mouse. The ride takes about 45 seconds.

## Put it online with GitHub Pages

1. Open Settings, then Pages in this repository.
2. Under Build and deployment choose Deploy from a branch.
3. Choose the branch `main` and the folder `/ (root)`, then Save.

After about a minute the page is at https://arcgxtechlabs.github.io/2027/

## Send it with a name

The Send button makes the link for you. You can also write it by hand:

`https://arcgxtechlabs.github.io/2027/?to=Priya&from=Suneel`

`to` is the name in the wish at the end, `from` is the name of the sender. Both are optional.

## Files

| Path | What it is |
| --- | --- |
| `index.html`, `style.css` | the page, the cards and the buttons |
| `app.js` | the finished script, made from `src` |
| `src/path.js` | the road of the year: four roads in the shape of 2, 0, 2, 7, the months and the timing |
| `src/city.js` | the city that grows out of scan points, the map ground, river and sky |
| `src/road.js` | the road, the wishes, the lights and the 2027 sign |
| `src/rider.js` | Bose: model, light, movement and face |
| `src/fx.js` | sparks, rings, weather, trail and fireworks |
| `src/post.js` | glow and film finish |
| `src/audio.js` | music, voice and the short sounds |
| `src/ui.js` | cards, names and sending |
| `src/main.js` | camera, story, touch control and speed control |
| `assets/` | 3D model, sound, font, logo and the preview picture for shared links |

## Change something

The page needs no server and no build to run. Only after a change in `src` make `app.js` again:

```
npm install
npm run build
```

`npm run dev` shows the page at http://localhost:8027 and rebuilds while you work.

Words that are easy to change: the 12 wishes are in `src/path.js` (`WISHES`), the texts of the cards are in `src/ui.js` and `index.html`.

## How it stays smooth on phones

The page measures the time of each picture. When a phone needs more than about 20 ms it lowers the resolution step by step, never the story. Everything is prepared before the Start button becomes active, so nothing has to load during the ride. The music clock leads and the picture follows it.

## Used work

* [three.js](https://threejs.org) (MIT), bundled in `app.js`
* Decoder of [meshoptimizer](https://github.com/zeux/meshoptimizer) (MIT), bundled in `app.js`
* [Outfit](https://github.com/Outfitio/Outfit-Fonts) font (SIL Open Font License 1.1)

Bose, the ArcGX logo, the music and the voice files belong to ArcGX TechLabs Private Limited.
