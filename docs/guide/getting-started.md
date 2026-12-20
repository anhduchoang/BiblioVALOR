# Getting started

This page explains how to open BiblioVALOR, what you see on the screen, how your work is kept, and what to do when something goes wrong.

## Open the app

BiblioVALOR is a set of files that runs in a web browser. There is nothing to install and no account.

- **On the web.** Open the BiblioVALOR site at https://anhduchoang.github.io/BiblioVALOR/ in an up-to-date Chrome, Edge, Firefox or Safari.
- **On your own computer.** Download the code, then serve the `bibliovalor` folder with any static file server, for example:

```bash
cd bibliovalor
python3 -m http.server 8080
```

Then open `http://localhost:8080` in your browser. Opening `index.html` straight from the disk (by double-clicking it) does not work in most browsers, because the app's code is loaded as modules, which need a server.

The app works offline once it has loaded. Only the optional OpenAlex search and the optional AI wording need an internet connection.

## The first visit

On your first visit the app loads the **synthetic sample** (made-up data with known answers), runs every validation check, and opens the [Project](project.md) screen, so you can look around before you upload anything; the results of the checks are on the [Validation](validation.md) screen. The site's address without a screen name (no `#` part) always opens the Project screen; an address such as `#performance` opens that screen. A banner at the top says that you are looking at sample data. Press **Clear it and upload your own** to empty the app and go to [Upload](upload.md).

To try the app on real data instead, open the [Project](project.md) screen and press **Try the open sample**.

## A tour of the screen

- **Header (top).** The BiblioVALOR mark (click it to go to the Project screen), a **Guide** link that opens this guide inside the app, and two buttons: **Save project** and **Open project**.
- **Banner.** Shown only when sample data is loaded, with a button to clear it.
- **Menu (left).** The steps of a review, in order: Prepare, Analyse, Keywords, Check, Settings, About, and the User guide. Below the menu, a counter shows how many documents are in the analysis.
- **Main area.** The screen you chose. Most screens are made of cards: a settings card at the top, then maps, charts and tables. A small **Help** link at the top right of each screen opens its page in this guide.
- **Footer (bottom).** The version, copyright, a privacy note and the citation line.

## How your work is kept

- **Automatic saving in the browser.** Your data, decisions and settings are saved in the browser's local storage when there is room, so they are still there when you come back on the same computer and browser. Very large datasets may not fit, and clearing the browser's data removes them.
- **Project files.** Press **Save project** in the header to download one file with everything: records, settings, notes, weights, policy and coded data, and the edits you made to maps and labels. Open it later with **Open project**, on this or another computer. Connection keys (OpenAlex and AI) are never written into project files. See [Project screen](project.md).

Save a project file whenever you have done work you would not want to repeat. It is also the file to share with co-authors or deposit with a paper.

## Moving between screens

Every screen reads the same set of documents: the records left after merging, cleaning and screening. When you change something early in the chain (for example, accept a keyword merge on the Clean screen), every later screen updates the next time you open it.

Settings belong to the screen where you set them. Some screens share settings on purpose:

- The [Thematic map](thematic-map.md), the [Thematic evolution](thematic-evolution.md), the K2K stages and the clustering checks in [Validation](validation.md) use the keyword field, link normalization and resolution of the [Co-occurrence network](co-occurrence.md).
- The network position and bridge checks in Validation use the settings of the [Collaboration network](collaboration.md).

## When something goes wrong

- **The page stays on "Loading BiblioVALOR…".** After about 12 seconds the page shows "BiblioVALOR did not start" with a **Reload** button and, where available, the error. Reloading usually helps. If it does not, try another up-to-date browser.
- **"Something went wrong on this screen".** Your data is kept. Try another screen, or undo the setting you changed last. If it keeps happening, press **Clear saved work and reload** on that card; this empties the app, so save a project file first if you can.
- **A screen says "Upload an export first".** No data is loaded. Go to [Upload](upload.md) or load a sample from the [Project](project.md) screen.
- **A map or table is empty.** The threshold may be too high for your data. Lower the minimum occurrences, citations or documents on that screen.
- **Download does nothing.** Some viewers block downloads. Use the **Copy** button next to it, or open the app in its own browser tab.
