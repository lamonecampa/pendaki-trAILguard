# TRAILGUARD wearable ↔ basecamp protocol (v1)

Transport: JSON messages over an authenticated WebSocket or HTTP gateway adapter. The watch may send short packets over LoRa via firmware; the browser microsite itself does not implement LoRa radio access.

## Telemetry
```json
{
  "type": "telemetry",
  "schema_version": 1,
  "device_id": "TG-024",
  "packet_id": "TG-024-00001234",
  "sequence": 1234,
  "timestamp_device": "2026-12-01T08:30:00Z",
  "vitals": {"heart_rate_bpm": 88, "body_temperature_c": 36.5},
  "motion": {"state": "walking", "accel_magnitude_g": 1.02, "fall_candidate": false},
  "location": {"lat": -7.9, "lon": 112.5, "altitude_m": 1680, "accuracy_m": 5, "fix_time": "2026-12-01T08:29:58Z"},
  "battery_pct": 78,
  "network": {"transport": "lora", "rssi_dbm": -86, "snr_db": 8.2, "hop_count": 2, "next_hop": "R2", "packet_state": "delivered"},
  "device_state": "live"
}
```

## Chat
Watch -> Basecamp:
`{"type":"chat.message","device_id":"TG-024","message_id":"uuid","text":"Saya butuh bantuan","timestamp":"ISO-8601"}`

Basecamp -> Watch uses the same shape with `sender:"basecamp"`.

## SOS
`{"type":"sos.trigger","device_id":"TG-024","event_id":"uuid","timestamp":"ISO-8601","source":"manual"}`

Server acknowledgement:
`{"type":"sos.ack","event_id":"uuid","accepted":true,"received_at":"ISO-8601"}`

## Call request
`{"type":"call.request","device_id":"TG-024","request_id":"uuid","target":"basecamp","mode":"voice","timestamp":"ISO-8601"}`

This is a call coordination request, not a cellular call. Voice transport needs a separately implemented phone/VoIP/audio/modem path.

## Command response
All commands must return an acknowledgement with `command_id`, `accepted`, and `reason`. Server must authenticate device identity, deduplicate packet_id/message_id/event_id, check timestamps, and persist events.

## Device states
- LIVE: fresh telemetry received within configured threshold.
- DELAYED: telemetry stale but within offline threshold.
- OFFLINE: no telemetry beyond configured offline threshold.
- BUFFERED: packet is held by a relay or gateway.
- DELIVERED: packet acknowledged at basecamp.

Thresholds must be configurable based on actual reporting interval.


## Live map on wearable
The watch map uses the same topographic tile source configured by the basecamp deployment. Set `window.TG_MAP_CONFIG = { tileUrl, maxZoom, attribution }` before `watch.js` if the basecamp uses a non-default tile provider. The default is OpenTopoMap.

The watch map consumes the same authenticated inbound event stream as telemetry:
- `telemetry` with `location: { lat, lon, altitude_m, accuracy_m, fix_time }`
- or `gps.update` / `location.update` with the same location object.
- `tracking.position` may be broadcast by the server for the matching wearable device.

The map shows the watch's own GPS marker and its recent breadcrumb trail. It does not invent a marker when no GPS fix exists. When GPS is stale, the server/client should mark the location stale and retain its timestamp rather than presenting it as live. The browser microsite is a UI prototype; physical watch GPS must be forwarded by firmware through the authenticated gateway. Map tiles require an internet connection unless a local/offline tile package is deployed.


## Group voice call (all hikers)
A wearable or Basecamp may request a group call. The server must fan out an invitation to all authorized active hiking devices; do not rely on a browser-local broadcast for remote devices.

Request:
`{"type":"group.call.request","call_id":"unique-id","device_id":"TG-024","initiator_id":"TG-024","target":"all_hikers","recipient_ids":["TG-017","TG-008","TG-024","TG-031","TG-032","TG-033","TG-034","TG-035","TG-036"],"mode":"voice","timestamp":"ISO-8601"}`

Server fan-out invitation: `group.call.invite` with the same `call_id` and recipient IDs. Each wearable responds with `group.call.join` or `group.call.leave`. The server broadcasts `group.call.participant`, `group.call.started`, and `group.call.ended` events to all participants. Authenticate the initiator, authorize the recipient group, rate-limit requests, and persist call audit events.

**Important:** these messages implement call signaling only. Actual two-way group audio requires a WebRTC media service (preferably an SFU), signaling/ICE/TURN configuration, microphone/speaker hardware and permissions, plus a gateway/server path that bridges LoRa users to the IP audio service. LoRa telemetry alone cannot carry a practical multi-party voice call. The UI must not claim that audio is connected until the media service confirms it.
