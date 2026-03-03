# Keyword Tagger UI

React app for:
- Filtering keyword rows by `PER ASIN` / `ALL ASINS`
- Uploading a new PRD `.docx`
- Sending PRD bytes to your backend refresh endpoint
- Rendering the keyword classification table

## Run

```bash
npm install
npm run dev
```

## Environment

Create `.env` inside `keyword-tagger`:

```bash
VITE_KEYWORD_DATA_ENDPOINT=http://localhost:3000/api/keywords/latest
VITE_PRD_REFRESH_ENDPOINT=http://localhost:3000/api/prd/refresh
```

## API contract expected by UI

### 1) Get latest keyword rows
- `GET VITE_KEYWORD_DATA_ENDPOINT`
- Response can be:
  - `[{...row}]`
  - `{ "items": [{...row}] }`
  - `{ "data": [{...row}] }`
  - `{ "rows": [{...row}] }`

Each row supports these fields (any casing/alias handled):
- `ASIN`
- `Keyword text`
- `Assigned color`
- `Confidence level`
- `Search Volume`
- `SQ Score`
- `Purchase Share %`
- `Click Share %`
- `ASIN Purchases`
- `% of total ASIN sales this keyword represents`
- `Reason for classification`

### 2) Send new PRD
- `POST VITE_PRD_REFRESH_ENDPOINT`
- JSON body:

```json
{
  "fileName": "prd.docx",
  "fileBytesBase64": "<base64-string>"
}
```

The UI enforces `.docx` selection before sending.
