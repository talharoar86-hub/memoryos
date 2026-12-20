# Memory Studio Specifications

This document outlines the templates architecture and output generators managed by `packages/studio-engine`.

---

## Data-Driven Template Design

Memory Studio does **not** hardcode design screens or layouts directly into page files. Doing so prevents dynamic additions and complicates multi-platform styling. 

Instead, Studio uses a **JSON-based canvas composition structure**.

```json
{
  "templateId": "classic-romantic-poster",
  "category": "POSTER",
  "canvas": {
    "width": 1200,
    "height": 1800,
    "background": "linear-gradient(135deg, #FFF0F0 0%, #FFE0E0 100%)",
    "layers": [
      {
        "type": "TEXT",
        "content": "{{memory.title}}",
        "style": {
          "fontFamily": "Outfit",
          "fontSize": 48,
          "color": "#1A0000",
          "align": "CENTER",
          "top": 200
        }
      },
      {
        "type": "IMAGE",
        "url": "{{memory.media.0.url}}",
        "style": {
          "width": 800,
          "height": 800,
          "top": 400,
          "left": 200,
          "borderRadius": 16
        }
      },
      {
        "type": "QUOTE",
        "content": "\"{{memory.quotes.0.text}}\"",
        "style": {
          "fontFamily": "Inter",
          "fontSize": 24,
          "color": "#4A3333",
          "top": 1300,
          "width": 800
        }
      }
    ]
  }
}
```

---

## File Structure

The canvas engines are structured under `packages/studio-engine/`:

```
packages/studio-engine/
├── templates/               # Standard configuration definitions
│   ├── posters/
│   ├── wallpapers/
│   ├── cards/
│   ├── social/
│   ├── print/
│   └── videos/
├── renderer/                # Framework-specific parser engine
│   ├── web-canvas.ts        # Render to HTML Canvas/SVG
│   └── native-canvas.ts     # Render to Expo-GL/Skia View
└── exporter/                # Exports SVG/PNG and print PDFs
```

---

## Compilation Pipeline

1. **Instantiation**: The client requests a target Template ID and provides a Memory dataset.
2. **Parsing & Token Replacement**: The template engine replaces variables (e.g. `{{memory.title}}`, `{{memory.quotes.0.text}}`) with the actual memory content.
3. **Evaluation**:
   * **On Web**: The browser canvas reads the compilation output and draws elements using Canvas APIs or SVG layers.
   * **On Mobile**: React Native Skia outputs the shapes on screen.
   * **On Backend**: A headless Puppeteer or canvas container parses the SVG output and builds print-quality PDFs or images (saving them to `services/media`).
