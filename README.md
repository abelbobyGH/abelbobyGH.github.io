# Abel N Boby

My personal website: <https://abelbobygh.github.io/>

It is plain HTML, CSS and JavaScript, with no build step and no requests to other sites. The page opens as a laptop lid with one sticker for each project. The capstone network, Kudukka's bill splitter and Chuvadu's drawings all run in the page.

## Run it

```
python -m http.server 8090
```

Then open <http://localhost:8090>.

## Files

- `index.html`, `style.css` and `site.js`: the page
- `capstone-data.js`: the weights of the capstone network
- `metro-walks.js`: walking routes to Bengaluru's metro stations
- `data.js`: rainfall, map outlines, and results for the photos
- `kudukka-split.js`: the bill splitter, copied from [money-tracker](https://github.com/abelbobyGH/money-tracker)
- `chuvadu-moves.js`: the figure and five exercises, copied from [chuvadu](https://github.com/abelbobyGH/chuvadu)

## Credits

- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
- Pet photos from the [Oxford-IIIT Pet Dataset](https://www.robots.ox.ac.uk/~vgg/data/pets/), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The black cat sticker is cut from one of them, under the same licence
- Bus photo and sticker from [Ultralytics](https://github.com/ultralytics/ultralytics)
- Rainfall from the India Daily Rainfall Dataset on Kaggle
- Anybody and Instrument Sans fonts, under the SIL Open Font License ([Anybody](fonts/anybody-OFL.txt), [Instrument Sans](fonts/instrument-sans-OFL.txt))
