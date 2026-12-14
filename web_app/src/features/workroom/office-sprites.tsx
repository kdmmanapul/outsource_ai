import type { ReactNode } from "react";
import { project, type Point } from "./office-map";
export function points(values: Point[]) {
  return values.map((p) => `${p.x},${p.y}`).join(" ");
}
export function Box({
  x,
  y,
  width,
  depth,
  height,
  z = 0,
  top = "#bc9e79",
  left = "#947a60",
  right = "#a68b6c",
}: {
  x: number;
  y: number;
  width: number;
  depth: number;
  height: number;
  z?: number;
  top?: string;
  left?: string;
  right?: string;
}) {
  const a = project({ x, y }, z + height),
    b = project({ x: x + width, y }, z + height),
    c = project({ x: x + width, y: y + depth }, z + height),
    d = project({ x, y: y + depth }, z + height);
  const bottomC = project({ x: x + width, y: y + depth }, z),
    bottomB = project({ x: x + width, y }, z),
    bottomD = project({ x, y: y + depth }, z);
  return (
    <g>
      <polygon points={points([b, c, bottomC, bottomB])} fill={right} />
      <polygon points={points([d, c, bottomC, bottomD])} fill={left} />
      <polygon points={points([a, b, c, d])} fill={top} />
    </g>
  );
}
export function Chair({ x, y, color = "#748494" }: Point & { color?: string }) {
  return (
    <g>
      <Box
        x={x - 0.3}
        y={y - 0.3}
        width={0.6}
        depth={0.6}
        height={5}
        z={9}
        top={color}
        left="#485868"
        right="#596c7d"
      />
      <Box
        x={x - 0.3}
        y={y + 0.23}
        width={0.6}
        depth={0.09}
        height={20}
        z={10}
        top="#9aabba"
        left={color}
        right="#536879"
      />
      <Box
        x={x - 0.04}
        y={y - 0.04}
        width={0.08}
        depth={0.08}
        height={9}
        top="#657586"
        left="#42505d"
        right="#4b5c6b"
      />
    </g>
  );
}
export function Desk({ x, y, active }: Point & { active: boolean }) {
  const monitor = project({ x: x + 0.35, y: y - 0.1 }, 62),
    keyboard = project({ x: x + 0.3, y: y + 0.4 }, 37),
    paper = project({ x: x - 0.5, y: y + 0.2 }, 37);
  return (
    <g>
      <ellipse
        cx={project({ x, y }).x}
        cy={project({ x, y }).y + 9}
        rx="65"
        ry="19"
        fill="#57626a"
        opacity=".13"
      />
      {[
        [-0.85, -0.4],
        [0.75, -0.4],
        [-0.85, 0.45],
        [0.75, 0.45],
      ].map(([dx, dy], i) => (
        <Box
          key={i}
          x={x + dx}
          y={y + dy}
          width={0.1}
          depth={0.1}
          height={29}
          top="#7d8490"
          left="#697581"
          right="#596572"
        />
      ))}
      <Box
        x={x - 0.95}
        y={y - 0.5}
        width={1.9}
        depth={1.1}
        height={6}
        z={29}
        top="#cbb494"
        left="#aa9173"
        right="#b29a7b"
      />
      <g transform={`translate(${monitor.x} ${monitor.y})`}>
        <path d="M-22 0 12 10v25l-34-10Z" fill="#42525f" />
        <path d="M-18 5 8 13v15l-26-8Z" fill={active ? "#a6d6c0" : "#aebfc5"} />
        <path
          d="m-14 11 16 5m-16 0 12 4"
          stroke={active ? "#417d66" : "#6c929b"}
          strokeWidth="2"
        />
        <path d="m-4 29 1 7-9 2 16 5 8-3-11-4v-5" fill="#536672" />
      </g>
      <g transform={`translate(${keyboard.x} ${keyboard.y})`}>
        <path d="m-18-3 28 8-8 4-28-8Z" fill="#d6dddb" />
        <path d="m-16-1 22 7m-18-4 10 3" stroke="#a1afaf" strokeWidth="1" />
      </g>
      <g transform={`translate(${paper.x} ${paper.y})`}>
        <path d="m-9-5 17 5-10 5-17-5Z" fill="#f0e9da" />
        <path d="m-11-2 13 4" stroke="#b7b6aa" />
      </g>
    </g>
  );
}
export function Plant({ x, y, large = false }: Point & { large?: boolean }) {
  const p = project({ x, y });
  return (
    <g transform={`translate(${p.x} ${p.y}) scale(${large ? 1.25 : 1})`}>
      <ellipse cy="2" rx="14" ry="6" fill="#43525a" opacity=".15" />
      <path d="m-12-15 24 0-4 20h-16Z" fill="#a78d73" />
      <ellipse cy="-15" rx="12" ry="5" fill="#c5aa8c" />
      <path d="M0-15v-33" stroke="#617e5e" strokeWidth="3" />
      <path
        d="M0-28q-31-18-20-27 22 1 20 27M0-30q26-30 28-14-9 16-28 14M0-20q-24-1-20-13 16-4 20 13M0-21q22-19 24-8-4 13-24 8"
        fill="#7f9d71"
      />
      <path d="M0-30q-8-29 3-31 14 10-3 31" fill="#9ab58a" />
    </g>
  );
}
export function Avatar({
  position,
  color = "#77a4b5",
  robot = false,
  walking = false,
  children,
}: {
  position: Point;
  color?: string;
  robot?: boolean;
  walking?: boolean;
  children?: ReactNode;
}) {
  const p = project(position);
  return (
    <g
      transform={`translate(${p.x} ${p.y})`}
      className={walking ? "office-avatar-walking" : ""}
    >
      <ellipse cy="2" rx="14" ry="5" fill="#40505d" opacity=".22" />
      <g className="office-avatar-body">
        <path
          className="office-avatar-leg-left"
          d="M-8-15h7v14h-10v-4h3Z"
          fill="#415267"
        />
        <path
          className="office-avatar-leg-right"
          d="M2-15h7v10h3v4H2Z"
          fill="#34465a"
        />
        <path d="M-10-32h19v19h-19Z" fill={color} />
        <path d="M-14-29h5v15h-5Zm23 1h5v14h-5Z" fill={color} />
        <path
          d="M-14-17h5v5h-5Zm23 0h5v5h-5Z"
          fill={robot ? "#a9bec9" : "#dcb796"}
        />
        {robot ? (
          <g>
            <rect
              x="-11"
              y="-52"
              width="23"
              height="19"
              rx="3"
              fill="#b7cbd5"
            />
            <path d="M0-53v-6" stroke="#708e9d" strokeWidth="3" />
            <circle cx="0" cy="-61" r="3" fill="#8dabb6" />
            <path d="M-6-44h4v4h-4Zm11 0h4v4H5Z" fill="#395966" />
            <path d="M-5-36h12" stroke="#708e9d" strokeWidth="2" />
          </g>
        ) : (
          <g>
            <path d="M-9-49h19v17H-9Z" fill="#dfb99b" />
            <path d="M-10-52H9v5H-5v7h-5Z" fill="#4d494b" />
            <path d="M-7-54H6v4H-7Z" fill="#4d494b" />
            <path d="M1-42h3v3H1Zm7 0h3v3H8Z" fill="#57535a" />
            <path d="M5-34h6v-3H5Z" fill="#bb927d" />
          </g>
        )}
      </g>
      {children}
    </g>
  );
}
