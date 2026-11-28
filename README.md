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

## Example dashboard

A small sample view you can paste into the raw configuration editor (replace the placeholder entity ids with your own):

```yaml
title: Cameras
path: cameras
type: sections
max_columns: 1
sections:
  - type: grid
    cards:
      - type: custom:camera-wall-card
        title: Cameras
        thumb_position: left
        focus_motion: true
        cameras:
          - entity: camera.front_porch
            motion_entity: binary_sensor.front_porch_motion
          - entity: camera.back_yard
            name: Back yard
          - camera.garage
      - type: grid
        columns: 2
        square: false
        cards:
          - type: tile
            entity: light.office
          - type: tile
            entity: climate.thermostat
          - type: tile
            entity: cover.garage_door
          - type: tile
            entity: lock.front_door
```

8 more ready-made views (living room, bedroom, kitchen, cameras, security, energy, mobile) are in the Home Dashboard Layout Pack ($9): https://dashpack.judestrahm.workers.dev/

Free dashboard guides with copy-paste YAML: https://dashpack.judestrahm.workers.dev/guides/ Related guide: https://dashpack.judestrahm.workers.dev/guides/home-assistant-camera-dashboard/

## Coming from `custom:surveillance-card`

These keys use the same names and meaning, so most configs work after changing the card type: `cameras` (`entity`, `motion_entity` as a string or a list), `thumb_interval`, `update_interval`, `show_capture_buttons`, `focus_motion`, `camera_view` (`live`), `thumb_position`. Change `type: custom:surveillance-card` to `type: custom:camera-wall-card`, remove the old resource, and check the card.

Not supported: `recording_duration` and the record button (only single snapshots), and downloading frames in a loop. The key is ignored if present.

## More cards by the same author

- [activity-feed-card](https://github.com/JUDESTRAHM/activity-feed-card): Activity feed card for Home Assistant: entity changes, calendar events and notifications in one timeline (maintained replacement for home-feed-card) (in HACS default)
- [lovelace-room-banner-card](https://github.com/JUDESTRAHM/lovelace-room-banner-card): Home Assistant Lovelace card: a linkable room banner with a heading and live entity glances. Dependency-free, with a visual editor (in HACS default)
- [lovelace-glance-weather-card](https://github.com/JUDESTRAHM/lovelace-glance-weather-card): A compact Home Assistant weather card: condition, temperature, high/low and a few details, with a visual editor (in HACS default)
- [lovelace-round-sensor-card](https://github.com/JUDESTRAHM/lovelace-round-sensor-card): Circular gauge card for Home Assistant: one sensor as a ring with color stops. Maintained replacement for circle-sensor-card (in HACS default)
- [lovelace-board-monitor-card](https://github.com/JUDESTRAHM/lovelace-board-monitor-card): Status card for single-board computers reporting over MQTT: temperature, CPU, memory, disk, OS, updates (in HACS default)
- [lovelace-entity-panel-card](https://github.com/JUDESTRAHM/lovelace-entity-panel-card): Shows the controls of an entity's more-info dialog inline as a Home Assistant card (in HACS default)
- [lovelace-zha-device-table-card](https://github.com/JUDESTRAHM/lovelace-zha-device-table-card): Sortable table of ZHA (Zigbee) devices with LQI, RSSI, availability and last seen for Home Assistant dashboards (in HACS default)
- [lovelace-desk-height-card](https://github.com/JUDESTRAHM/lovelace-desk-height-card): Sit/stand desk card for Home Assistant: live height, animated desk drawing, up/down/stop and height presets. Replaces the unmaintained linak-desk-card (in HACS default)
- [lovelace-energy-wheel-card](https://github.com/JUDESTRAHM/lovelace-energy-wheel-card): Home Assistant card: solar, grid, home and battery as a wheel of animated arrows, with power, energy and money views (HACS custom repository; default listing pending)
- [lovelace-light-controls-row](https://github.com/JUDESTRAHM/lovelace-light-controls-row): Home Assistant entities-card row for lights: toggle, brightness, color temperature, color sliders, picker and buttons (HACS custom repository; default listing pending)
- [lovelace-media-shelf-card](https://github.com/JUDESTRAHM/lovelace-media-shelf-card): Home Assistant card: browse playlists or albums of a media player as a cover grid, pick the speaker, tap to play (HACS custom repository; default listing pending)
- [lovelace-light-popup-sheet-card](https://github.com/JUDESTRAHM/lovelace-light-popup-sheet-card): Home Assistant light tile that opens a full-screen sheet with a big brightness slider and action buttons. Replaces the unmaintained light-popup-card (HACS custom repository; default listing pending)
- [Card Gate](https://github.com/JUDESTRAHM/lovelace-card-gate): put any card behind a password or confirm tap.
- [Radio Picker Card](https://github.com/JUDESTRAHM/lovelace-radio-picker-card): radio station picker.

## Development

```
npm install
npm test        # jsdom tests against a mocked hass
npm run screenshot
```

MIT licensed. This is an independent implementation; it contains no code from other cards.
