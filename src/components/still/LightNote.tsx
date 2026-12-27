/**
 * Tells a visitor why they see pictures and not the 3D (V102), and offers both ways on: the 3D anyway, where
 * the browser has WebGL 2 at all, and his earlier portfolio. Without JavaScript only the plain line shows.
 */
import { useEffect, useState } from "react";
import { EARLIER_SITE } from "@/lib/still";

export function LightNote() {
  const [why, setWhy] = useState<"" | "motion" | "device">("");
  const [can, setCan] = useState(false);
  useEffect(() => {
    let gl: WebGL2RenderingContext | null = null;
    try {
      gl = document.createElement("canvas").getContext("webgl2");
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      // (No WebGL here: only the pictures.)
    }
    setCan(!!gl);
    setWhy(matchMedia("(prefers-reduced-motion: reduce)").matches ? "motion" : "device");
  }, []);
  return (
    <p className="light-note">
      {why === "motion"
        ? "Your device asks for less motion, so this is the light version: pictures from the 3D world."
        : why === "device"
          ? "This is the light version, picked for your device: pictures from the 3D world."
          : "This is the light version: pictures from the 3D world."}{" "}
      {can && (
        <>
          <a href="?tier=lite">Try the 3D anyway</a>, or see{" "}
        </>
      )}
      {!can && "You can also see "}
      <a href={EARLIER_SITE}>his earlier portfolio</a>.
    </p>
  );
}
