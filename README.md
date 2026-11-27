# Camera Wall Card

A Lovelace card for Home Assistant that shows one large camera and a strip of thumbnails for the rest. Click a thumbnail to focus that camera. When a camera's motion sensor turns on, the card jumps to it. No dependencies, one JavaScript file, a visual editor included.

![Camera Wall Card](https://raw.githubusercontent.com/JUDESTRAHM/lovelace-camera-wall-card/main/screenshot.png)

_The screenshot is rendered from a mocked `hass` object in a test page (see `test/`) with generated placeholder pictures, not real camera frames. This card has not been tested in a real Home Assistant install yet; please report anything that differs._

## Install

HACS: open HACS, search for "Camera Wall Card" under Frontend, download, reload the browser.

Manual: copy `camera-wall-card.js` to `config/www/`, then add a dashboard resource `/local/camera-wall-card.js` of type `JavaScript module`.

## Use

Add the card from the card picker ("Camera Wall Card") or in YAML. It works well on a dashboard view of type "Panel (1 card)".

```yaml
type: custom:camera-wall-card
title: Cameras
thumb_position: left
update_interval: 1
thumb_interval: 10
focus_motion: true
show_capture_buttons: true
cameras:
  - entity: camera.front_porch
    motion_entity: binary_sensor.front_porch_motion
  - entity: camera.back_yard
    name: Back yard
    motion_entity:
      - binary_sensor.back_yard_motion
      - binary_sensor.back_gate
  - camera.garage
```

| Key | Description | Default |
| --- | --- | --- |
| `cameras[]` | Camera entity id, or an object with `entity`, `name`, `motion_entity` (one id or a list; state `on` counts as motion). | required |
| `title` | Optional heading. | none |
| `thumb_position` | `left`, `right`, `top`, `bottom` or `none`. | `left` |
| `update_interval` | Seconds between refreshes of the main picture (minimum 0.5). | 1 |
| `thumb_interval` | Seconds between refreshes of the thumbnails (minimum 0.5). | 10 |
| `focus_motion` | Switch to a camera when its motion sensor turns on. Thumbnails with motion are outlined either way. | true |
| `show_capture_buttons` | Show the snapshot button. | true |
| `camera_view` | `auto` shows refreshing still pictures; `live` uses Home Assistant's stream player (`ha-camera-stream`) for the main view when the `stream` integration is set up. | `auto` |

Refresh timers run only while the card is on screen. The snapshot button saves the current picture as a JPEG through the browser; like any download it may not work in the companion apps.

## Coming from `custom:surveillance-card`

These keys use the same names and meaning, so most configs work after changing the card type: `cameras` (`entity`, `motion_entity` as a string or a list), `thumb_interval`, `update_interval`, `show_capture_buttons`, `focus_motion`, `camera_view` (`live`), `thumb_position`. Change `type: custom:surveillance-card` to `type: custom:camera-wall-card`, remove the old resource, and check the card.

Not supported: `recording_duration` and the record button (only single snapshots), and downloading frames in a loop. The key is ignored if present.

## Development

```
npm install
npm test        # jsdom tests against a mocked hass
npm run screenshot
```

MIT licensed. This is an independent implementation; it contains no code from other cards.
