import { useEffect, useState } from "react";
import { apiRequest } from "@/shared/api";

export function useResource(path) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    apiRequest
      .get(path, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((err) => {
        if (!controller.signal.aborted)
          setError(
            err.response?.data?.message ||
              "Could not load this page. Please try again.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [path, version]);
  return { data, loading, error, reload: () => setVersion((v) => v + 1) };
}

export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (task) => {
    if (busy) return null;
    setBusy(true);
    setError("");
    try {
      return await task();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not save your change. Please try again.",
      );
      return null;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}
