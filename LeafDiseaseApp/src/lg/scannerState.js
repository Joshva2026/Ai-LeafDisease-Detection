// Shared reducer: render and tests use the same explicit transition table.
export const INITIAL_SCAN = Object.freeze({ phase: "idle", file: null, result: null, error: null });
export function scanReducer(state, action) {
  switch (action.type) {
    case "capture": return action.file ? { phase: "captured", file: action.file, result: null, error: null } : state;
    case "check": return state.file && ["captured","error","result"].includes(state.phase) ? { ...state, phase: "checking", error: null, result: null } : state;
    case "analyse": return state.phase === "checking" ? { ...state, phase: "analysing" } : state;
    case "result": return state.phase === "analysing" ? { ...state, phase: "result", result: action.result, error: null } : state;
    case "error": return ["checking","analysing"].includes(state.phase) ? { ...state, phase: "error", error: action.error, result: null } : state;
    case "reset": return INITIAL_SCAN;
    default: return state;
  }
}
export function scanErrorKey(err, decoding = false) {
  if (decoding) return "predict_decode";
  const status = err?.response?.status;
  if (status === 400 && err?.response?.data?.reason === "crop_disagreement") return "predict_crop_disagreement";
  if (status === 400 && err?.response?.data?.reason === "unsupported_crop") return "predict_crop_unsupported";
  if (status === 400) return "predict_400";
  if (status === 429) return "predict_rate_limit";
  if (status === 502 || status === 503) return "predict_503";
  if (status === 504 || err?.code === "ECONNABORTED" || err?.code === "ETIMEDOUT") return "predict_504";
  return err?.response ? "predict_unknown" : "predict_network";
}
export function confidenceTier(result) {
  if (["High","Medium","Low"].includes(result?.confidence_level)) return result.confidence_level;
  return Number(result?.confidence) >= 85 ? "High" : Number(result?.confidence) >= 65 ? "Medium" : "Low";
}
