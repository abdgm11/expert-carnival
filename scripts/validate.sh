#!/usr/bin/env bash
set -euo pipefail
curl -s http://localhost:3000/ >/dev/null
U1=$(curl -s -X POST http://localhost:3000/users -H 'Content-Type: application/json' -d '{"name":"Alice","gender":"female"}' | sed -E 's/.*"id":"?([0-9]+)"?.*/\1/')
U2=$(curl -s -X POST http://localhost:3000/users -H 'Content-Type: application/json' -d '{"name":"Bob","gender":"male"}' | sed -E 's/.*"id":"?([0-9]+)"?.*/\1/')
T1=$(curl -s -X POST http://localhost:3000/verify/request/$U1 | sed -E 's/.*"token":"([^"]+)".*/\1/')
curl -s -X POST http://localhost:3000/verify/$U1 -H 'Content-Type: application/json' -d '{"token":"'"$T1"'"}' >/dev/null
T2=$(curl -s -X POST http://localhost:3000/verify/request/$U2 | sed -E 's/.*"token":"([^"]+)".*/\1/')
curl -s -X POST http://localhost:3000/verify/$U2 -H 'Content-Type: application/json' -d '{"token":"'"$T2"'"}' >/dev/null
curl -s -X POST http://localhost:3000/connect -H 'Content-Type: application/json' -d '{"fromUserId":"'"$U1"'","toUserId":"'"$U2"'"}' >/dev/null
CID=$(printf "%s\n%s\n" "$U1" "$U2" | sort | paste -sd- -)
ERR=$(curl -s -X POST http://localhost:3000/messages -H 'Content-Type: application/json' -d '{"conversationId":"'"$CID"'","fromUserId":"'"$U2"'","text":"Hi"}')
echo "$ERR" | grep -q 'first message must be sent by the female'
OK=$(curl -s -X POST http://localhost:3000/messages -H 'Content-Type: application/json' -d '{"conversationId":"'"$CID"'","fromUserId":"'"$U1"'","text":"Hello"}')
echo "$OK" | grep -q '"text":"Hello"'
MSGS=$(curl -s http://localhost:3000/messages/$CID)
COUNT=$(echo "$MSGS" | grep -o '"text"' | wc -l | tr -d ' ')
[ "$COUNT" -ge "1" ]
CONV=$(curl -s http://localhost:3000/conversations/$U1)
echo "$CONV" | grep -q '"status":"active"'
echo "OK"
