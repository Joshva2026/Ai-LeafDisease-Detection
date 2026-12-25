import { useEffect, useState } from "react";
import api from "../api/api";

// Loads the backend class registry. Returns null when the server is unreachable,
// so the UI can still render from the local data.
export function useRegistry() {
  const [registry, setRegistry] = useState(null);

  useEffect(() => {
    let cancelled = false;
    api.get("/api/v1/classes", { timeout: 8000 })
      .then(({ data }) => {
        if (!cancelled && data?.success) setRegistry({ version: data.registry_version, count: data.count });
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  return registry;
}
