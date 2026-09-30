# Still Journal

A quiet, private place to write about everyday life. Still Journal combines the familiar feel of a paper notebook with quick search, photos, rich text, and a responsive entry browser.

![Still Journal in light mode, showing the entry list and writing editor](docs/screenshots/desktop-light.png)

## The concept

The journal is the focus. A compact sidebar holds dates, search, and recent entries; the rest of the screen stays open for writing. Ruled lines, handwriting, and tilted polaroid photos give entries a personal feel. The surrounding controls use a clean sans-serif face so navigation stays easy to scan.

The typography pairs **DM Sans** for the interface, **Permanent Marker** for entry titles, and **Kalam** for the writing. Light and dark palettes keep the same visual rhythm. Motion gives feedback when opening an entry or changing the theme, and respects reduced-motion settings.

## Screenshots

### Dark mode

![Still Journal in dark mode](docs/screenshots/desktop-dark.png)

### Mobile

| Browse entries | Write an entry |
| --- | --- |
| ![Mobile entry list with search, dates, and recent entries](docs/screenshots/mobile-entries.png) | ![Mobile journal editor with formatting controls and writing area](docs/screenshots/mobile-editor.png) |

These screenshots show the built-in example entries in a fresh browser profile. Your entries and theme appear when you run the app with your own browser data.

## Features

- **Write and organize:** Create, edit, favorite, archive, and delete entries. Add a date, mood, and tags to each one.
- **Find an entry:** Search titles, writing, moods, and tags. Filter the list to all entries, favorites, or the archive.
- **Browse by date:** Use the week strip or hover/focus it to expand the full month calendar. Dates with entries are marked.
- **Format text:** Use the toolbar or right-click inside the writing area for bold, italic, underline, strikethrough, headings, bulleted and numbered lists, quotes, links, and clear formatting. On narrow screens, scroll the toolbar sideways to reach more options.
- **Add photos:** Insert an image at the writing cursor, float it left or right to wrap text around it, and choose an inserted image as the entry cover. Photos are displayed as tilted polaroids.
- **Navigate long writing:** The editor keeps the title and tags in place while the writing scrolls. A draggable minimap provides a compact overview when an entry is long enough to need one.
- **Choose a theme:** Toggle light or dark mode. Supporting browsers reveal the new palette in a circle from the switcher; other browsers and reduced-motion settings change it immediately.
- **Export text:** Journal settings can download entries with their dates, writing, moods, and tags as a text file.

## Run locally

You need Node.js and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. For a production build and local preview:

```bash
npm run build
npm run preview
```

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Create the production files in `dist/` |
| `npm run preview` | Serve the production build locally |

## Where data lives

Still Journal runs entirely in the browser. It does not require an account or send journal entries to a server.

| Data | Storage |
| --- | --- |
| Entries, formatting, moods, tags, cover references | Browser local storage |
| Inserted image files | Browser IndexedDB |
| Theme choice | Browser local storage |

There is no cloud sync or automatic backup. Clearing site data or switching browser profiles/devices will not carry your journal over. **Export journal as text does not include image files**, so keep separate copies of photos you want to preserve. Fonts are loaded from Google Fonts when available.

## Built with

React 19, Vite 6, plain CSS, [DOMPurify](https://github.com/cure53/DOMPurify) for stored editor HTML, [Lucide](https://lucide.dev/) icons, and [`@gavinlees/dom-minimap`](https://github.com/gavinlees/dom-minimap) for the writing minimap.

## Design credit

Inspired by [**Journals 📕 – Journaling App** by Patrick on Dribbble](https://dribbble.com/shots/17505005-Journals-Journaling-App). Credit for that original concept and visual inspiration belongs to Patrick. Still Journal is an independent implementation and is not affiliated with the creator.

This app was built with the help of AI during design and development.
