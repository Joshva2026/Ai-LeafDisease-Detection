// Turns a model class such as "Tomato___Early_blight" into readable parts.
export function parseClass(raw = "") {
  const [plantRaw = "Plant", conditionRaw = ""] = raw.split("___");
  const plant = plantRaw.replace(/_/g, " ").replace(/\s+/g, " ").trim();
  const condition = conditionRaw.replace(/_/g, " ").replace(/\s+/g, " ").trim();
  const healthy = /healthy/i.test(condition);
  return {
    plant,
    condition: healthy ? "Healthy" : condition,
    healthy,
    label: healthy ? `${plant} (healthy)` : `${plant} — ${condition}`,
  };
}
