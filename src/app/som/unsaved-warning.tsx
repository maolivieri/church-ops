"use client";

import { useEffect, useRef } from "react";

/** Put inside a form: the browser asks before leaving with unsaved typing. */
export function UnsavedWarning() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    let dirty = false;
    const typed = () => { dirty = true; };
    const submitted = () => { dirty = false; };
    const leaving = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    form.addEventListener("input", typed);
    form.addEventListener("submit", submitted);
    window.addEventListener("beforeunload", leaving);
    return () => {
      form.removeEventListener("input", typed);
      form.removeEventListener("submit", submitted);
      window.removeEventListener("beforeunload", leaving);
    };
  }, []);
  return <span ref={ref} hidden />;
}
