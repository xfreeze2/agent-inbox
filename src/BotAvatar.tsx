import { MANAGER_NAME } from "../convex/router";

const robots: Record<string, [string, string, string, string]> = {
  "Finance Bot": [
    "#d8f7e9",
    "#09986d",
    "M4 6h2V4h6v2h2v7H4zM7 2h4v1H7z",
    "M6 8h2v2H6zm4 0h2v2h-2zM8 11h2v1H8z",
  ],
  "Research Bot": [
    "#e7e1ff",
    "#7953db",
    "M3 5h2V3h8v2h2v7h-2v2H5v-2H3zM1 8h2v3H1zm14 0h2v3h-2z",
    "M5 7h3v3H5zm5 0h3v3h-3z",
  ],
  "Design Bot": [
    "#ffe1ee",
    "#e2488b",
    "M3 3h2v2h8V3h2v10H3zM6 13h6v2H6z",
    "M5 7h2v3H5zm6 0h2v3h-2zM8 10h2v1H8z",
  ],
  "Coding Bot": [
    "#daeaff",
    "#3473e6",
    "M3 5h12v9H3zM8 2h2v3H8zM1 7h2v5H1zm14 0h2v5h-2z",
    "M5 7h2v1H5zm2 1h1v2H7zm-2 2h2v1H5zm5 0h3v1h-3z",
  ],
  "Email Bot": [
    "#fff0cf",
    "#d98611",
    "M2 6h14v6H2zM4 4h10v2H4zm1 8h3v2H5zm5 0h3v2h-3z",
    "M5 7h2v3H5zm6 0h2v3h-2z",
  ],
  "Social Media Bot": [
    "#ffe3d7",
    "#e76536",
    "M3 7h2V5h8v2h2v6H3zM5 3h2v2H5zm6 0h2v2h-2zM1 11h2v3H1zm14 0h2v3h-2z",
    "M5 8h2v2H5zm6 0h2v2h-2z",
  ],
  [MANAGER_NAME]: [
    "#daeef5",
    "#197f9c",
    "M4 4h10v10H4zM7 2h4v2H7zM2 6h2v5H2zm12 0h2v5h-2z",
    "M6 7h6v3H6z",
  ],
};

export default function BotAvatar({ name }: { name: string }) {
  const [background, color, shape, eyes] = robots[name] ?? robots[MANAGER_NAME];
  return (
    <span className="avatar" style={{ background, color }} aria-hidden="true">
      <svg viewBox="0 0 18 18" shapeRendering="crispEdges">
        <path fill="currentColor" d={shape} />
        <path fill="white" d={eyes} />
      </svg>
    </span>
  );
}
