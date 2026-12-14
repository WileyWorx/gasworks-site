# Portfolio media

Drop cover photos and hover preview videos for each portfolio tile.

## File naming

For each category folder (`spotlights`, `narratives`, `immersions`), use matching numbered pairs:

| Cover (default) | Video (plays on hover) |
|-----------------|------------------------|
| `01.jpg`        | `01.mp4`               |
| `02.jpg`        | `02.mp4`               |
| …               | …                      |

Paths are wired in `portfolio.html` via `data-poster` and `data-video` on each card.

## Spotlights index (current)

| # | Client | Source folder on SSD |
|---|--------|----------------------|
| 01 | Amici | `Spotlights/Amici/` |
| 02 | Brighton | `Spotlights/Brighton/` |
| 03 | Ford | `Spotlights/Ford/` |
| 04 | Hoang | `Spotlights/Hoang/` |
| 05 | Kiltech | `Spotlights/Kiltech/` |
| 06 | Lincoln | `Spotlights/Lincoln/` |
| 07 | Porsche | `Spotlights/Porsche/` |
| 08 | Powder Mountain | `Spotlights/PowMow/` |
| 09 | SHAN | `Spotlights/SHAN/` (click opens Spotify) |
| 10 | USA Nordic | `Spotlights/US Nordic/` |
| 11 | WHOOP | `Spotlights/Whoop/` |
| 12 | BCA | `Spotlights/BCA/` |
| 13 | VastNaut | `Spotlights/VastNaut/` |
| 14 | Set Free | `Spotlights/Set Free/` (click opens YouTube) |
| 15 | Spin360 | `Spotlights/Spin360/` |
| 16 | Wild One | `Spotlights/Peech./Wild One/` (click opens YouTube) |
| 17 | Tomorrows | `Spotlights/Peech./tomorrows/` (click opens YouTube) |
| 18 | All This Time Is Wasting | `Spotlights/Murmurs/All this time is Wasting/` (click opens YouTube) |
| 22 | New Light | `Downloads/New Light for jack (1)/FINAL_compressed.mov` |
| 23 | Amici Dion | `Downloads/Amici_Dion_1080_Branded_Final.mov` |
| 24 | Suunto | `Downloads/Suunto Run 2 – See the Run Ahead - Suunto (1080p).mp4` |

Display order on Spotlights is custom (not file order). Peech tiles are spaced apart. Powder Mountain, Ford, Porsche, and Hoang stay below the first two rows.

Replace `01.jpg`–`11.jpg` with updated thumbnails from each client folder on the SSD when provided.

## Narratives index (current)

| # | Title | Source |
|---|--------|--------|
| 01 | Fixed Points | `FixedPoints-Trailer.mp4` |
| 02 | Shrike | `Narrative/Shrike/` (poster + website reel) |
| 03 | Salt | `Narrative/SALT/` (cover + trailer) |
| 04 | I See Red | `Narrative/I SEE RED/` (cover + website reel) |
| 05 | Homecoming | `Narrative/HomeComing/` (cover + website reel) |
| 06 | My Friend Mickey | `Narrative/My Friend Mickey/` (cover + website reel) |
| 07 | Between Us | `Narrative/Between Us/` (cover + website reel) |
| 08 | Shadow Deals | `Narrative/Shadow Deals/` (cover + website reel) |

## Immersions index (current)

| # | Title | Notes |
|---|--------|--------|
| 01 | Burton | `Immersive/BurtonImmersions_Website.mp4` + `BurrtonImmersionsCover copy.jpg` |
| 02 | Immersions reel | `Immersive/Immersions_Replace_Aug2026.mp4` + `Music_Cover_Web.jpg` |
| 03 | Broadcast | `Immersive/Broadcast_Web.mp4` + `Broadcast_Thumbnail.jpg` |

## Outdoor index (current)

Product brands only. Reuses existing Spotlights / Immersions media. Destinations (Powder Mountain, Brighton, Snowbird) and teams (USA Nordic, U.S. Ski & Snowboard) stay in Spotlights / logos.

| Tile | Client | Media source |
|------|--------|--------------|
| 1 | Suunto | `spotlights/24` |
| 2 | BCA | `spotlights/21` |
| 3 | Burton | `immersions/01` |
| 4 | Nathan | `spotlights/19` |

Outdoor logo strip is held until those credits are verified in `js/credits.js` (all six are still TODO).
