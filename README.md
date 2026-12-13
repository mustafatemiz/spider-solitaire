# Stilltable · Spider Solitaire

A mobile-first, Spider Solitaire PWA with one, two or four suits. Play offline after the first visit. Your game and undo history stay in this browser on this device.

## Play

Open `index.html` through any static web server. The game deals a standard 104-card deck into ten columns. Move face-up same-suit descending runs onto a card one rank higher or into an empty column. Deal from stock only when every column has cards. Complete eight same-suit King-to-Ace runs to win.

Tap a run and a highlighted destination, or drag it. Undo reverses a move or stock deal. Hint highlights a legal move without revealing hidden cards. Appearance follows system settings by default.

## Deploy

The GitHub Actions workflow in `.github/workflows/deploy.yml` publishes the static PWA to GitHub Pages after pushes to `main`. In the repository's **Settings → Pages**, select **GitHub Actions** as the build and deployment source. The first workflow run publishes the site.

## Feedback · 23-11-2026

Settings now offers the shared Feedback form before About, using the `@temiz/design` 0.4.0 static adapter. Save your AI Manager device feedback key, choose Pick this or Needs changes and add an optional comment. App version and the `?variant=` value (or `default`) are attached automatically. Offline feedback waits locally; reconnect or choose Retry waiting feedback. Invalid keys and delivery errors preserve the queue. Forget key removes the local credential. Existing app data is unchanged. Physical phone submission and reconnect acceptance remain open.

![Feedback in phone Settings](docs/feedback-mobile.png)
