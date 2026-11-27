export function mockHass(over = {}) {
  const st = (state, attributes = {}) => ({ state, attributes });
  const states = {
    "camera.front": st("idle", { friendly_name: "Front porch", entity_picture: "/api/camera_proxy/camera.front?token=aaa" }),
    "camera.back": st("idle", { friendly_name: "Back yard", entity_picture: "/api/camera_proxy/camera.back?token=bbb" }),
    "camera.garage": st("idle", { friendly_name: "Garage <b>1</b>", entity_picture: "/api/camera_proxy/camera.garage?token=ccc" }),
    "binary_sensor.front_motion": st("off", { friendly_name: "Front motion" }),
    "binary_sensor.back_motion": st("off", { friendly_name: "Back motion" }),
    "binary_sensor.back_gate": st("off", { friendly_name: "Back gate" }),
  };
  return { states, hassUrl: (p) => "http://ha.local:8123" + p, ...over };
}
