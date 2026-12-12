# FireLens

Building-level wildfire damage assessment from paired pre- and post-disaster satellite imagery using Gemini, displayed on an interactive Mapbox dashboard with a grounded chat assistant.

![FireLens xBD evaluation report output](docs/media/evaluation-report.png)

**Zero-shot Gemini labeled 4,214 xBD buildings at 81.6% accuracy (team of 6, UT Dallas capstone).**

[Live demo](https://firelens-umber.vercel.app) | [Write-up](https://veermickey.com/projects/firelens/)

**Building-level wildfire damage assessment from satellite imagery.** FireLens pairs pre- and post-disaster satellite images of every building footprint, asks a vision-language model (Gemini) to classify the damage, and puts the results on an interactive map. The map has a chat assistant that answers questions about what happened where.

Built as a senior capstone project (CS 4485, UT Dallas) on the Santa Rosa wildfire scenes from the xView2 / xBD dataset.

**Live:** https://firelens-umber.vercel.app

![FireLens dashboard: map with pre/post imagery toggles, building list, damage filters and the damage assessment assistant](docs/screenshots/dashboard.png)

## The problem

After a wildfire, responders and insurers need to know which buildings are gone, which are damaged and which are fine, and they need it fast. Today much of that is done by people comparing aerial photos one building at a time. FireLens tests how far a general-purpose VLM can go on that comparison without any task-specific training, and wraps the output in a tool an analyst could actually use.

## What it does

- **Damage map.** A Mapbox map of the affected area with toggleable pre-disaster, post-disaster and base layers. Building footprints are colored by predicted damage class.
- **Building inspection.** Click a building to see its pre/post crops side by side, the model's label next to the FEMA ground-truth label, and its street address from reverse geocoding. Suspicious results can be flagged.
- **Filters and synced list.** Filter by damage class. The building list follows the current map view.
- **Metrics.** Accuracy, per-class precision, recall and F1, and a confusion matrix against ground truth.
- **Damage assessment assistant.** Ask "Where are the least damaged areas?" or "Show false positives and false negatives." The assistant is grounded in the evaluation results, the current map view and the selected building.
- **Live evaluation.** Upload any pre/post image pair and get a damage label, confidence and a short reason back.

## How it works

```
xBD tiles + building polygons
        │
        ▼
crop_buildings.py ── pads each footprint's bounding box, writes pre/post crops
        │             and dataset_records.csv (uid, tile, bbox, label)
        ▼
Gemini VLM ──────── pre crop + post crop + system prompt → JSON
        │             {damage_level, confidence_score, reasoning}
        ▼
evaluation_results.csv (uid, true_label, gemini_label, correct)
        │
        ├──▶ Cloudflare R2 (crops, tiles, CSVs, GeoJSON)
        ▼
Next.js app (Vercel) ──▶ FastAPI backend (Render)
  map, metrics, chat      /v1/chat, /v1/evaluate, building context
```

1. **Crop.** `data_pipeline/crop_buildings.py` reads each xBD tile's WKT building polygons with Shapely. It pads each footprint's bounding box by 10 px and cuts matching pre- and post-disaster crops with Pillow, recording each building's tile, box and FEMA label.
2. **Classify.** Each crop pair goes to Gemini with a system prompt that defines four damage levels and asks for strict JSON: label, confidence and a reason of at most 20 words. The prompt tells the model to account for smoke, shadows and image quality. Responses are parsed (including fenced JSON) and normalized to the xBD classes `no-damage`, `minor-damage`, `major-damage` and `destroyed`.
3. **Batch, then serve.** The whole scene is run offline into `evaluation_results.csv`, so the dashboard, metrics page and chatbot all read the same stored predictions without per-request model calls or rate limits. Only the Evaluate page calls the model live (Gemini 2.5 Flash through the FastAPI backend).
4. **Ground the chat.** The Next.js API builds context from the current map viewport, the selected building and the evaluation summary. That includes accuracy, per-class results and false positives and negatives for severe damage. The FastAPI backend sends this context, the conversation and optional web search results to Gemini 2.5 Flash Lite.

## Results

Zero-shot Gemini on the Santa Rosa wildfire scenes: 4,214 buildings with a ground-truth label, from [`backend/evaluation_results.csv`](backend/evaluation_results.csv).

| Class | Buildings | Precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: |
| no-damage | 3,222 | 0.85 | 0.93 | 0.89 |
| destroyed | 964 | 0.74 | 0.47 | 0.57 |
| minor-damage | 19 | 0.00 | 0.00 | 0.00 |
| major-damage | 9 | 0.00 | 0.00 | 0.00 |

**Overall accuracy: 81.6%.** Macro F1 across the four classes is 0.36.

What this says:
- The model is reliable on intact buildings.
- When it calls a building destroyed, it is usually right (74%). But it misses about half of the destroyed buildings, and most of those misses are labeled no-damage.
- The intermediate classes are too rare in this scene (28 buildings) to learn anything from. The model never got one right.

A fine-tuned classifier, or a second pass on low-confidence "no-damage" calls, would be the next step. Rerun the numbers with `python backend/scripts/evaluation_script.py`.

## Stack

- **Frontend:** Next.js (App Router), React, TypeScript, Tailwind, shadcn/ui, Mapbox GL, Sharp for server-side tile composition
- **Backend:** Python, FastAPI, Pydantic, google-genai
- **Model:** Gemini 2.5 Flash (classification), Gemini 2.5 Flash Lite (chat)
- **Data:** xView2 / xBD, Shapely, Pillow, pandas, scikit-learn
- **Storage and hosting:** Cloudflare R2, Vercel (frontend), Render (backend)

## Team & my role

Built by a team of six for CS 4485:

- **Veer Shah** ([@veermshah](https://github.com/veermshah))
- **Shyam Venkatesan** ([@Shyam4142](https://github.com/Shyam4142)): frontend pages and data layer, initial FastAPI endpoints, data pipeline
- [@hxg220033](https://github.com/hxg220033): project documentation (API contract, data schema, runbook, tech stack, demo plan)
- **Vasudev Nair** ([@vasudevnair113](https://github.com/vasudevnair113)): VLM inference and cropping scripts, batch evaluation run
- **Jeremiah Boban** ([@jeremiahboban](https://github.com/jeremiahboban)): evaluation script
- [@Kh0nshu](https://github.com/Kh0nshu): dataset chatbot module

**My part (Veer), top committer:**
- Built the first dashboard UI: map panel, building list, details drawer and filters.
- Set up the Vercel deployment, and later the Render deployment for the backend.
- Wired Mapbox data into the overview and fixed the building crop images.
- Added building flagging and summaries, and showed street addresses instead of building IDs.
- Integrated the Python chatbot into the FastAPI backend and the dashboard, and extended what it can answer.
- Added the live `/v1/evaluate` VLM endpoint and API rate-limit handling.
- Fixed map and pre/post layer rendering in the final week.

## Running it

**Backend** (Python 3.10+):

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
# backend/.env: GEMINI_API_KEY=...
uvicorn app.main:app --reload --port 8000
```

**Frontend** (Node 20+):

```bash
cd client
npm install
# client/.env:
#   FIRELENS_DATA_BASE_URL=<public base URL of the data bucket>
#   NEXT_PUBLIC_MAPBOX_TOKEN=...
#   BACKEND_URL=http://localhost:8000/
npm run dev
```

The data bucket holds the crops, tiles, `dataset_records.csv`, `evaluation_results.csv` and building GeoJSON produced by the pipeline above. To regenerate crops, put xBD `images/` and `labels/` under `data/` and run `python data_pipeline/crop_buildings.py`.

More detail is in the [runbook](docs/runbook.md). The full internal course documentation (API contract, data schema, tech stack, demo plan) is in [`docs/`](docs/).
