# MyBrowser

A modern, feature-rich desktop web browser built with Electron and Node.js.

## Features

- **Multi-tab browsing** — open, close, and switch tabs seamlessly
- **Navigation** — back, forward, refresh/stop, and home buttons
- **Smart address bar** — enter URLs or search queries directly
- **Bookmarks** — save and manage your favourite pages
- **History** — full browsing history with search and date grouping
- **Downloads** — real-time download progress toasts
- **Dark / Light / System theme** — toggle in Settings
- **Custom homepage & search engine** — Google, Bing, DuckDuckGo, Yahoo
- **Keyboard shortcuts** — power-user friendly
- **Secure** — context isolation enabled, node integration disabled in pages

## Requirements

- Node.js v16+
- npm

## Getting Started

```bash
# Install dependencies
npm install

# Run the browser
npm start
```

## Keyboard Shortcuts

| Action | Shortcut |
|---|---|
| New tab | `Ctrl+T` |
| Close tab | `Ctrl+W` |
| Focus address bar | `Ctrl+L` |
| Reload page | `F5` or `Ctrl+R` |
| Navigate back | `Alt+←` |
| Navigate forward | `Alt+→` |
| Bookmark page | `Ctrl+D` |
| Show bookmarks | `Ctrl+B` |
| Show history | `Ctrl+H` |
| Zoom in/out/reset | `Ctrl++` / `Ctrl+-` / `Ctrl+0` |
| Switch to tab N | `Ctrl+1`…`Ctrl+9` |
| Quit | `Ctrl+Q` |

## Project Structure

```
MyBrowser/
├── main.js          # Electron main process
├── preload.js       # Secure IPC bridge
├── src/
│   ├── index.html   # Browser UI
│   ├── style.css    # Theming and layout
│   └── renderer.js  # Frontend logic
└── package.json
```

## License

MIT
