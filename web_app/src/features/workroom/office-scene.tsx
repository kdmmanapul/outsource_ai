"use client";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { ZoomIn, ZoomOut, RotateCcw, Move } from "lucide-react";
import type { Desk, DeskId } from "./model";
import {
  project,
  unproject,
  officeRoles,
  ROOM,
  walkingPath,
  type Point,
} from "./office-map";
import {
  Box,
  Chair,
  Desk as DeskSprite,
  Plant,
  Avatar,
  points,
} from "./office-sprites";
const initialVisitor = { x: 10.5, y: 8 };
export function VirtualOffice({
  desks,
  selected,
  onSelect,
  running,
}: {
  desks: Desk[];
  selected: DeskId;
  onSelect: (id: DeskId) => void;
  running: number;
}) {
  const [zoom, setZoom] = useState(1);
  const [exploring, setExploring] = useState(false);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [visitor, setVisitor] = useState<Point>(initialVisitor);
  const visitorRef = useRef<Point>(initialVisitor);
  const [route, setRoute] = useState<Point[]>([]);
  const [hint, setHint] = useState(
    "Click a role avatar · click an open tile to move your visitor",
  );
  const drag = useRef<{ start: Point; pan: Point; moved: boolean } | null>(
    null,
  );
  const svgRef = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (!route.length) return;
    let frame = 0,
      index = 0,
      last = performance.now();
    let position = { ...visitorRef.current };
    function move(time: number) {
      let distance = Math.min(time - last, 50) * 0.004;
      last = time;
      while (index < route.length && distance > 0) {
        const target = route[index],
          dx = target.x - position.x,
          dy = target.y - position.y,
          d = Math.hypot(dx, dy);
        if (d <= distance) {
          position = { ...target };
          index++;
          distance -= d;
        } else {
          position = {
            x: position.x + (dx / d) * distance,
            y: position.y + (dy / d) * distance,
          };
          distance = 0;
        }
      }
      visitorRef.current = position;
      setVisitor(position);
      if (index < route.length) frame = requestAnimationFrame(move);
      else setRoute([]);
    }
    frame = requestAnimationFrame(move);
    return () => cancelAnimationFrame(frame);
  }, [route]);
  function walk(destination: Point) {
    const path = walkingPath(visitorRef.current, destination);
    if (!path.length) {
      setHint("Choose an open floor tile; desks and walls block the visitor.");
      return;
    }
    setHint("Visitor movement is local scene navigation, not agent work.");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const last = path[path.length - 1];
      visitorRef.current = last;
      setVisitor(last);
      setRoute([]);
    } else setRoute(path.slice(1));
  }
  function pointAt(event: PointerEvent<SVGSVGElement>) {
    const svg = svgRef.current;
    if (!svg) return null;
    const matrix = svg.getScreenCTM();
    if (!matrix) return null;
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(
      matrix.inverse(),
    );
  }
  function down(event: PointerEvent<SVGSVGElement>) {
    if (!exploring) return;
    if ((event.target as Element).closest("[data-office-role]")) return;
    const p = pointAt(event);
    if (!p) return;
    drag.current = { start: { x: p.x, y: p.y }, pan, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event: PointerEvent<SVGSVGElement>) {
    const gesture = drag.current,
      p = pointAt(event);
    if (!gesture || !p) return;
    const dx = p.x - gesture.start.x,
      dy = p.y - gesture.start.y;
    if (Math.hypot(dx, dy) > 5) gesture.moved = true;
    if (gesture.moved)
      setPan({
        x: Math.max(-450, Math.min(450, gesture.pan.x + dx)),
        y: Math.max(-300, Math.min(300, gesture.pan.y + dy)),
      });
  }
  function up(event: PointerEvent<SVGSVGElement>) {
    const gesture = drag.current;
    drag.current = null;
    if (!gesture) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    if (gesture.moved) return;
    const p = pointAt(event);
    if (p)
      walk(
        unproject({
          x: (p.x - pan.x - 600) / zoom + 600,
          y: (p.y - pan.y - 380) / zoom + 380,
        }),
      );
  }
  const floor = [
    project({ x: 0, y: 0 }),
    project({ x: ROOM.width, y: 0 }),
    project({ x: ROOM.width, y: ROOM.depth }),
    project({ x: 0, y: ROOM.depth }),
  ];
  const furnishings = officeRoles.flatMap((role) => {
    const desk = desks.find((d) => d.id === role.id)!;
    const pose = { x: role.position.x, y: role.position.y + 1.05 };
    const active = role.id === "runner" && running > 0;
    return [
      {
        key: `desk-${role.id}`,
        depth: role.position.x + role.position.y,
        node: <DeskSprite {...role.position} active={active} />,
      },
      {
        key: `chair-${role.id}`,
        depth: pose.x + pose.y - 0.05,
        node: <Chair {...pose} color={role.color} />,
      },
      {
        key: `avatar-${role.id}`,
        depth: pose.x + pose.y + 0.05,
        node: (
          <g
            data-office-role={role.id}
            role="button"
            tabIndex={0}
            aria-label={`Avatar ${role.name}: ${desk.state}`}
            aria-pressed={selected === role.id}
            onClick={() => onSelect(role.id)}
            onKeyDown={(event) => {
              if (["Enter", " "].includes(event.key)) {
                event.preventDefault();
                onSelect(role.id);
              }
            }}
            className="office-role-hit"
          >
            <Avatar
              position={pose}
              color={role.color}
              robot={role.id === "runner"}
            >
              <rect
                x="-29"
                y="-84"
                width="58"
                height="21"
                rx="4"
                fill={selected === role.id ? "#536d63" : "#293543"}
                stroke={selected === role.id ? "#a3d4ad" : "#52606c"}
                strokeWidth="1.5"
              />
              <circle
                cx="-21"
                cy="-73"
                r="3"
                fill={
                  desk.tone === "active"
                    ? "#8ad1a3"
                    : desk.tone === "attention"
                      ? "#e4a387"
                      : desk.tone === "waiting"
                        ? "#d3b575"
                        : "#899997"
                }
                className={active ? "office-working-light" : ""}
              />
              <text
                x="3"
                y="-70"
                textAnchor="middle"
                fontSize="9"
                fontFamily="monospace"
                fill="#f1f1e9"
              >
                {role.name}
              </text>
              {selected === role.id && (
                <ellipse
                  cy="4"
                  rx="20"
                  ry="8"
                  fill="none"
                  stroke="#a2d7b3"
                  strokeWidth="2"
                />
              )}
            </Avatar>
          </g>
        ),
      },
    ];
  });
  furnishings.push({
    key: "meeting",
    depth: 11.5,
    node: (
      <g>
        <Chair x={9.7} y={1.3} color="#8595a8" />
        <Chair x={10.8} y={1.3} color="#8595a8" />
        <Box
          x={9.3}
          y={0.8}
          width={1.8}
          depth={1.4}
          height={7}
          z={23}
          top="#b6ad93"
          left="#91866f"
          right="#a1967d"
        />
        <Box
          x={9.55}
          y={1}
          width={0.12}
          depth={0.12}
          height={23}
          top="#6c737b"
        />
        <Box
          x={10.8}
          y={1.9}
          width={0.12}
          depth={0.12}
          height={23}
          top="#6c737b"
        />
        <Chair x={9.7} y={2.6} color="#8595a8" />
        <Chair x={10.8} y={2.6} color="#8595a8" />
        <text
          x={project({ x: 10.3, y: 1 }).x}
          y={project({ x: 10.3, y: 1 }).y - 65}
          textAnchor="middle"
          fill="#657179"
          fontSize="8"
          fontFamily="monospace"
        >
          MEETING NOOK · NO SESSION
        </text>
      </g>
    ),
  });
  furnishings.push({
    key: "lounge",
    depth: 9.3,
    node: (
      <g>
        <Box
          x={0.8}
          y={7.1}
          width={1.9}
          depth={0.9}
          height={14}
          z={4}
          top="#a49bb6"
          left="#837b98"
          right="#9289a8"
        />
        <Box
          x={0.8}
          y={7.75}
          width={1.9}
          depth={0.25}
          height={25}
          z={4}
          top="#aaa2bb"
          left="#817891"
          right="#948aa6"
        />
        <Box
          x={0.7}
          y={7.1}
          width={0.25}
          depth={0.9}
          height={21}
          z={4}
          top="#b0a7bf"
          left="#877e9b"
        />
        <Box
          x={2.5}
          y={7.1}
          width={0.25}
          depth={0.9}
          height={21}
          z={4}
          top="#b0a7bf"
        />
        <Box x={1} y={6.25} width={1.1} depth={0.5} height={13} top="#bba384" />
        <Plant x={0.6} y={8.4} />
      </g>
    ),
  });
  for (const [i, p] of [
    { x: 0.7, y: 0.7 },
    { x: 0.4, y: 4.8 },
    { x: 11.5, y: 7.7 },
  ].entries())
    furnishings.push({
      key: `plant-${i}`,
      depth: p.x + p.y,
      node: <Plant {...p} large />,
    });
  furnishings.push({
    key: "visitor",
    depth: visitor.x + visitor.y + 0.1,
    node: (
      <g
        data-office-visitor="true"
        data-grid-x={visitor.x.toFixed(2)}
        data-grid-y={visitor.y.toFixed(2)}
      >
        <Avatar position={visitor} color="#d8b269" walking={route.length > 0}>
          <rect x="-21" y="-77" width="42" height="17" rx="4" fill="#6e5d3f" />
          <text
            x="0"
            y="-65"
            textAnchor="middle"
            fill="#fff4da"
            fontSize="9"
            fontFamily="monospace"
          >
            You
          </text>
        </Avatar>
      </g>
    ),
  });
  return (
    <div className="virtual-office">
      <div className="virtual-office-toolbar">
        <div>
          <span className="virtual-office-indicator" />
          <b>KODASTRA HQ</b>
          <span>
            {running ? `${running} practice tasks running` : "No tasks running"}
          </span>
        </div>
        <div className="office-view-controls">
          <button
            className="office-explore"
            aria-pressed={exploring}
            onClick={() => {
              setExploring(!exploring);
              if (exploring) {
                setRoute([]);
                drag.current = null;
              }
            }}
          >
            Explore office
          </button>
          {exploring && (
            <div className="office-camera">
              <button
                aria-label="Zoom out"
                title="Zoom out"
                disabled={zoom <= 0.75}
                onClick={() => setZoom((z) => Math.max(0.75, z - 0.25))}
              >
                <ZoomOut size={15} />
              </button>
              <output aria-label="Office zoom">
                {Math.round(zoom * 100)}%
              </output>
              <button
                aria-label="Zoom in"
                title="Zoom in"
                disabled={zoom >= 2}
                onClick={() => setZoom((z) => Math.min(2, z + 0.25))}
              >
                <ZoomIn size={15} />
              </button>
              <button
                aria-label="Reset office view"
                title="Fit the office on screen"
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
              >
                <RotateCcw size={14} />
              </button>
            </div>
          )}
        </div>
      </div>
      <div
        className={`virtual-office-stage ${exploring ? "is-exploring" : ""}`}
      >
        <svg
          ref={svgRef}
          viewBox="0 0 1200 760"
          role="group"
          aria-label="Isometric virtual office"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={() => {
            drag.current = null;
          }}
        >
          <rect width="1200" height="760" fill="#1d2633" />
          <g
            transform={`translate(${pan.x} ${pan.y}) translate(600 380) scale(${zoom}) translate(-600 -380)`}
          >
            <ellipse
              cx="600"
              cy="500"
              rx="480"
              ry="200"
              fill="#101923"
              opacity=".65"
            />
            <polygon
              points={points([
                floor[1],
                floor[2],
                { x: floor[2].x, y: floor[2].y + 17 },
                { x: floor[1].x, y: floor[1].y + 17 },
              ])}
              fill="#697481"
            />
            <polygon
              points={points([
                floor[3],
                floor[2],
                { x: floor[2].x, y: floor[2].y + 17 },
                { x: floor[3].x, y: floor[3].y + 17 },
              ])}
              fill="#7e8992"
            />
            <polygon points={points(floor)} fill="#dcd9cb" />
            {Array.from({ length: 11 }, (_, i) => (
              <path
                key={`grid-x-${i}`}
                d={`M${project({ x: i + 1, y: 0 }).x} ${project({ x: i + 1, y: 0 }).y}L${project({ x: i + 1, y: 9 }).x} ${project({ x: i + 1, y: 9 }).y}`}
                stroke="#c8c7b9"
                strokeWidth=".7"
              />
            ))}
            {Array.from({ length: 8 }, (_, i) => (
              <path
                key={`grid-y-${i}`}
                d={`M${project({ x: 0, y: i + 1 }).x} ${project({ x: 0, y: i + 1 }).y}L${project({ x: 12, y: i + 1 }).x} ${project({ x: 12, y: i + 1 }).y}`}
                stroke="#c8c7b9"
                strokeWidth=".7"
              />
            ))}
            <polygon
              points={points([
                project({ x: 0, y: 0 }),
                project({ x: 0, y: 9 }),
                project({ x: 0, y: 9 }, 88),
                project({ x: 0, y: 0 }, 88),
              ])}
              fill="#b5bdc9"
              stroke="#7a8798"
              strokeWidth="3"
            />
            <polygon
              points={points([
                project({ x: 0, y: 0 }),
                project({ x: 12, y: 0 }),
                project({ x: 12, y: 0 }, 88),
                project({ x: 0, y: 0 }, 88),
              ])}
              fill="#c7cdd5"
              stroke="#7a8798"
              strokeWidth="3"
            />
            <path
              d={`M${project({ x: 0, y: 9 }, 91).x} ${project({ x: 0, y: 9 }, 91).y}L${project({ x: 0, y: 0 }, 91).x} ${project({ x: 0, y: 0 }, 91).y}L${project({ x: 12, y: 0 }, 91).x} ${project({ x: 12, y: 0 }, 91).y}`}
              fill="none"
              stroke="#e1e5e8"
              strokeWidth="5"
            />
            {[2.2, 5.5, 8.8].map((x) => (
              <g key={x}>
                <polygon
                  points={points([
                    project({ x, y: 0 }, 30),
                    project({ x: x + 1.8, y: 0 }, 30),
                    project({ x: x + 1.8, y: 0 }, 69),
                    project({ x, y: 0 }, 69),
                  ])}
                  fill="#87a6af"
                  stroke="#e2e7e7"
                  strokeWidth="4"
                />
                <path
                  d={`M${project({ x: x + 0.9, y: 0 }, 30).x} ${project({ x: x + 0.9, y: 0 }, 30).y}L${project({ x: x + 0.9, y: 0 }, 69).x} ${project({ x: x + 0.9, y: 0 }, 69).y}`}
                  stroke="#d9e3e7"
                  strokeWidth="3"
                />
              </g>
            ))}
            <polygon
              points={points([
                project({ x: 0, y: 1.2 }, 28),
                project({ x: 0, y: 3.1 }, 28),
                project({ x: 0, y: 3.1 }, 64),
                project({ x: 0, y: 1.2 }, 64),
              ])}
              fill="#e8e8dc"
              stroke="#788b91"
              strokeWidth="3"
            />
            <text
              x="389"
              y="157"
              fill="#5a727b"
              fontSize="9"
              fontFamily="monospace"
              transform="rotate(-26 389 157)"
            >
              ACQUISITION BOARD
            </text>
            <polygon
              points={points([
                project({ x: 9, y: 0.5 }),
                project({ x: 11.6, y: 0.5 }),
                project({ x: 11.6, y: 2.8 }),
                project({ x: 9, y: 2.8 }),
              ])}
              fill="#b3bac3"
              opacity=".6"
            />
            {route.length > 0 && (
              <polyline
                points={points([visitor, ...route].map((p) => project(p)))}
                fill="none"
                stroke="#aa9973"
                strokeWidth="3"
                strokeDasharray="4 8"
                opacity=".65"
              />
            )}
            {furnishings
              .sort((a, b) => a.depth - b.depth)
              .map((item) => (
                <g key={item.key}>{item.node}</g>
              ))}
          </g>
        </svg>
        <div className="virtual-office-hint">
          <Move size={12} />
          <span>
            {exploring
              ? `${hint} · drag to pan`
              : "Select a role avatar to see its work."}
          </span>
        </div>
      </div>
      <div className="virtual-office-roster" aria-label="Office roles">
        {officeRoles.map((role) => {
          const desk = desks.find((d) => d.id === role.id)!;
          return (
            <button
              key={role.id}
              aria-label={desk.label}
              aria-pressed={selected === role.id}
              onClick={() => onSelect(role.id)}
              className={selected === role.id ? "selected" : ""}
            >
              <span style={{ background: role.color }} />
              {role.name}
              <small>{desk.count}</small>
            </button>
          );
        })}
      </div>
      <p className="virtual-office-footnote">
        Avatars are visual representations of workflow roles. Visitor movement
        is cosmetic. No autonomous meetings or agent sessions are simulated.
      </p>
    </div>
  );
}
