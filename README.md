# DOMINARIA

**Tienda 3D, Recomendador Multiplataforma y Diario de Videojuegos.**

DOMINARIA es una aplicación web multiusuario (FastAPI + PostgreSQL/Supabase + Three.js + motor recomendador híbrido `EASE^R` + embeddings semánticos + grafo IGDB) para descubrir videojuegos en todas tus consolas —desde retro (`NES`, `SNES`, `N64`, `PS2`, `GameCube`, `Wii`, `DS`) hasta actuales (`PS3`, `PS4`, `PS5`, `Switch`, `PC`, `PSVR`)— y llevar tu diario personal con puntuación **50% Valor Objetivo + 50% Valoración Subjetiva**.

---

## Arquitectura

- **Catálogo maestro (`src/data/igdb.py`)**: descarga paginada desde la API oficial de **IGDB** (Twitch OAuth) con portadas HD, plataformas, géneros, temas, keywords, franquicias, estudios, sinopsis, crítica y `similar_games`.
- **Motor recomendador híbrido (`src/models/`)**:
  $$B_{\text{híbrida}} = \alpha \cdot B_{\text{cf}} + \beta \cdot B_{\text{sem}} + \gamma \cdot B_{\text{graph}}$$
  - $B_{\text{cf}}$: `EASE^R` entrenado con reseñas reales de **Amazon Reviews 2023 (Video Games)** y **Steam Reviews**.
  - $B_{\text{sem}}$: embeddings de texto + similitud de metadatos estructurados (cobertura 100% en exclusivos retro y modernos).
  - $B_{\text{graph}}$: grafo comunitario `similar_games` de IGDB.
  - Ponderación continua `0–100` (con penalización suave para notas `D`/`F`), selector de base (`final`, `subjective`, `objective`), filtro por consolas propias, modo `discover` / `backlog` y control anti-burbuja de franquicias.
- **Serving ligero (`src/serving/`)**: exporta `artifacts/serving/` (`manifest.json`, `catalogue.parquet`, `popular.parquet`, `game_B.npz`, `item_index.parquet`) para arrancar la API en segundos con `< 150 MB` de RAM y distribución gratuita vía **GitHub Releases**.
- **Backend & Base de datos (`api/`)**: FastAPI + SQLAlchemy compatible con **SQLite** en local y **Supabase PostgreSQL** en producción.
- **Frontend 2D + Tienda 3D (`web/`)**: Vanilla HTML/CSS/JS + Three.js r152 con cajas fieles por consola por dentro y por fuera, estantería física interactiva y vistas **Todo junto ↔ Por consolas**.

---

## Arranque rápido (desarrollo local)

```bash
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
cp .env.example .env   # añade IGDB_CLIENT_ID y IGDB_CLIENT_SECRET
```

### Tests y estilo

```bash
ruff check .
pytest
node --test web/tests/*.test.js
```

---

## Créditos

La arquitectura de servicio ligero, el flujo multiusuario y la interacción física de cajas 3D parten y evolucionan el proyecto universitario **[`team-B1-recsys` (Videoclub Disco Loco)](https://github.com/2026-ADS-B1/team-B1-recsys)** desarrollado en la Universitat de Barcelona (ADS 2026) junto a Carla, Dídac, Jose, Kairi y Rebeca.
