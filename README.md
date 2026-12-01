# TRAILGUARD Wearable Companion

Microsite UI for a square/rectangular smartwatch display, designed for ESP32-S3-class wearable prototypes.

## Screens
- Home/status
- Vitals (heart rate, body temperature)
- Activity / motion
- GPS location
- SOS confirmation
- Chat
- Call request
- Device and network status

## Important hardware boundary
This repository is a browser-based UI prototype. It does not directly read watch sensors or LoRa hardware. Firmware must expose sensor readings and a transport adapter (Wi-Fi HTTP/WebSocket, BLE bridge, or local LoRa-connected gateway) before values become live.

A watch without a cellular modem and audio hardware cannot place ordinary telephone calls by itself. The call page therefore sends a call request to the basecamp service; actual voice calling requires a separate supported voice path such as paired phone, cellular modem plus audio codec, or basecamp VoIP.

## Run locally
Open `index.html` in a browser or run `python -m http.server 8081`.

## Integration contract
See `protocol.md` for telemetry and command event shapes. Basecamp web uses the matching event names.

## Data safety
Prototype values are labeled DEMO. Never use this prototype as a sole safety device or as a replacement for official SAR procedures.
