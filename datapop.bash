#!/bin/bash

API_URL="http://localhost:5000/api"

# Create Facility
curl -X POST "$API_URL/facility" \
  -H "Content-Type: application/json" \
  -d '{"name":"Main Facility","companyId":null}'

# Create Room (FacilityId assumed to be 1)
curl -X POST "$API_URL/room" \
  -H "Content-Type: application/json" \
  -d '{"name":"Room A","facilityId":1}'

# Create Board (RoomId assumed to be 1)
curl -X POST "$API_URL/board" \
  -H "Content-Type: application/json" \
  -d '{"name":"Board Alpha","roomId":1}'

# Create Layout (BoardId assumed to be 1)
curl -X POST "$API_URL/layout" \
  -H "Content-Type: application/json" \
  -d '{"name":"Layout1","boardId":1,"displayName":"Main Layout"}'

echo "Navigation data populated via API."


curl -X POST "http://localhost:5000/api/layout" \
  -H "Content-Type: application/json" \
  -d '{"name":"Layout1","boardId":1,"displayName":"Main Layout"}'

