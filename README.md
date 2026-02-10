# Match Me

## Overview
Backend and simple UI for verified-only connections. Includes token-based verification, gender-aware women-first rule, first-message expiry, conversations, and messaging.

## Local Run
DATA_PATH=$(pwd)/data/data.json PORT=3000 ORIGIN=* RATE_LIMIT_WINDOW_MS=900000 RATE_LIMIT_MAX=200 FIRST_MOVE_WINDOW_MS=86400000 npm run start  
UI: http://localhost:3000/app/

## Docker
Build: npm run docker:build  
Run: npm run docker:run

## Docker Compose
Up: npm run compose:up  
Down: npm run compose:down

## Render Deploy
Push repo; create New Web Service using render.yaml.  
Set ORIGIN to your frontend domain. Disk mounts at /data; DATA_PATH=/data/data.json.

## API
- POST /users {"name","gender"}  
- POST /verify/request/:userId  
- POST /verify/:userId {"token"}  
- POST /connect {"fromUserId","toUserId"}  
- GET /conversations/:userId  
- POST /messages {"conversationId","fromUserId","text"}  
- GET /messages/:conversationId

## Env Vars
PORT, ORIGIN, RATE_LIMIT_WINDOW_MS, RATE_LIMIT_MAX, DATA_PATH, FIRST_MOVE_WINDOW_MS

## Validation
npm run validate
