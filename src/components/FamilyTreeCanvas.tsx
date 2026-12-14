import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Maximize2,
  RotateCcw,
  Search,
  ZoomIn,
  ZoomOut,
  Move,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Member, PositionedNode } from '../types/genealogy';
import { resolveAssetUrl } from '../utils/apiClient';
import { downloadSvgAsPng } from '../utils/exportImage';
import { buildFullTreeLayout, NODE_HEIGHT, NODE_WIDTH } from '../utils/lineageGraph';
import { PersonDetailModal } from './PersonDetailModal';

interface HoverState {
  member: Member;
  clientX: number;
  clientY: number;
}

export const FamilyTreeCanvas: React.FC = () => {
  const { activeFamily, pushToast } = useApp();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [zoom, setZoom] = useState(0.95);
  const [pan, setPan] = useState({ x: 32, y: 24 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number; moved: boolean }>({
    x: 0,
    y: 0,
    panX: 0,
    panY: 0,
    moved: false,
  });

  const [searchText, setSearchText] = useState('');
  const [highlightedId, setHighlightedId] = useState('');
  const [hoverInfo, setHoverInfo] = useState<HoverState | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const layout = useMemo(
    () => buildFullTreeLayout(activeFamily?.members || []),
    [activeFamily?.members]
  );

  const memberMap = useMemo(
    () => new Map((activeFamily?.members || []).map((m) => [m.id, m])),
    [activeFamily?.members]
  );

  const fitToContainer = useCallback(() => {
    const el = containerRef.current;
    if (!el || layout.width === 0 || layout.height === 0) return;
    const rect = el.getBoundingClientRect();
    const scaleX = (rect.width - 40) / layout.width;
    const scaleY = (rect.height - 40) / layout.height;
    const nextZoom = Math.max(0.3, Math.min(1.15, Math.min(scaleX, scaleY)));
    const offsetX = Math.max(16, (rect.width - layout.width * nextZoom) / 2);
    const offsetY = Math.max(16, (rect.height - layout.height * nextZoom) / 2);
    setZoom(Number(nextZoom.toFixed(2)));
    setPan({ x: offsetX, y: offsetY });
  }, [layout.height, layout.width]);

  useEffect(() => {
    fitToContainer();
  }, [activeFamily?.id, fitToContainer]);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pointerX = e.clientX - rect.left;
    const pointerY = e.clientY - rect.top;

    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const nextZoom = Math.max(0.25, Math.min(2.4, zoom * factor));
    const scaleRatio = nextZoom / zoom;

    setPan({
      x: pointerX - (pointerX - pan.x) * scaleRatio,
      y: pointerY - (pointerY - pan.y) * scaleRatio,
    });
    setZoom(Number(nextZoom.toFixed(2)));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    // Do not start canvas drag if clicking directly on a member card button
    if ((e.target as HTMLElement).closest('[data-member-node="true"]')) return;
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      dragStartRef.current.moved = true;
    }
    setPan({
      x: dragStartRef.current.panX + dx,
      y: dragStartRef.current.panY + dy,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
  };

  const handleSearchLocate = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchText.trim().toLowerCase();
    if (!q) {
      setHighlightedId('');
      return;
    }
    const foundNode = layout.nodes.find(
      (n) =>
        n.member.name.toLowerCase().includes(q) ||
        n.member.generationName.toLowerCase().includes(q)
    );
    if (!foundNode) {
      pushToast('info', `未找到匹配「${searchText}」的家族成员`);
      return;
    }
    setHighlightedId(foundNode.member.id);
    const el = containerRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      const targetZoom = Math.max(zoom, 1);
      setZoom(targetZoom);
      setPan({
        x: rect.width / 2 - (foundNode.x + NODE_WIDTH / 2) * targetZoom,
        y: rect.height / 2 - (foundNode.y + NODE_HEIGHT / 2) * targetZoom,
      });
    }
  };

  const handleDownloadFullPng = async () => {
    if (!svgRef.current || !activeFamily) return;
    setDownloading(true);
    try {
      await downloadSvgAsPng(
        svgRef.current,
        `${activeFamily.name}-全家谱关系图.png`,
        layout.width,
        layout.height,
        `${activeFamily.name} · 全族世系关系图`
      );
      pushToast('success', '完整家谱关系图已导出为 PNG');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : '导出图片失败');
    } finally {
      setDownloading(false);
    }
  };

  if (!activeFamily) return null;

  const renderNodeCard = (node: PositionedNode) => {
    const { member, x, y } = node;
    const isMale = member.gender === 'male';
    const isHighlighted = highlightedId === member.id;
    const lifeSpan = member.birthDate
      ? `${member.birthDate.slice(0, 4)}${member.deathDate ? `–${member.deathDate.slice(0, 4)}` : '–今'}`
      : '生平待补';

    return (
      <g
        key={member.id}
        data-member-node="true"
        transform={`translate(${x}, ${y})`}
        onClick={() => {
          setHoverInfo(null);
          setSelectedMemberId(member.id);
        }}
        onMouseEnter={(e) =>
          setHoverInfo({
            member,
            clientX: e.clientX,
            clientY: e.clientY,
          })
        }
        onMouseMove={(e) =>
          setHoverInfo((prev) =>
            prev?.member.id === member.id
              ? { member, clientX: e.clientX, clientY: e.clientY }
              : prev
          )
        }
        onMouseLeave={() => setHoverInfo(null)}
        className="cursor-pointer group"
      >
        {/* Card body */}
        <rect
          width={NODE_WIDTH}
          height={NODE_HEIGHT}
          rx={12}
          fill={isHighlighted ? '#fff6e3' : '#fffdf9'}
          stroke={isHighlighted ? '#b07d2b' : isMale ? '#7c2d23' : '#a45a68'}
          strokeWidth={isHighlighted ? 2.8 : 1.5}
        />
        {/* Gender accent bar */}
        <rect
          x={0}
          y={10}
          width={4}
          height={NODE_HEIGHT - 20}
          rx={2}
          fill={isMale ? '#7c2d23' : '#b25b6e'}
        />

        {/* Avatar */}
        {member.avatar ? (
          <image
            href={resolveAssetUrl(member.avatar)}
            x={12}
            y={12}
            width={46}
            height={46}
            preserveAspectRatio="xMidYMid slice"
            clipPath="url(#tree-avatar-clip)"
          />
        ) : (
          <rect x={12} y={12} width={46} height={46} rx={10} fill="#efe3cf" />
        )}

        {/* Texts */}
        <text
          x={66}
          y={28}
          fontSize="14"
          fontWeight="bold"
          fill="#2c221b"
        >
          {member.name}
        </text>
        <text x={66} y={45} fontSize="10.5" fill="#7c2d23">
          {member.generationName || `第${member.generation}世`}
        </text>
        <text x={66} y={60} fontSize="10" fill="#85705c">
          {lifeSpan}
        </text>
      </g>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-4">
      {/* Control Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#fffdf9] border border-[#e5d7c3] rounded-2xl px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#2c221b] font-heritage">
              {activeFamily.name} · 世系关系图
            </h2>
            <p className="text-xs text-[#7b6a5b] flex items-center gap-1.5">
              <Move className="w-3.5 h-3.5" />
              <span>拖拽画布移动 · 滚轮缩放 · 悬浮查看简略 · 点击查看上3辈/下3辈关系</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search member */}
          <form onSubmit={handleSearchLocate} className="flex items-center gap-1">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#8c7763] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="搜索姓名定位..."
                className="pl-8 pr-3 py-1.5 w-40 sm:w-48 rounded-lg border border-[#dfd0ba] bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#7c2d23]/25"
              />
            </div>
            <button
              type="submit"
              className="px-2.5 py-1.5 rounded-lg bg-[#f3eadc] hover:bg-[#e8dac5] text-xs font-medium text-[#4a3b2f] cursor-pointer"
            >
              定位
            </button>
          </form>

          {/* Download Full Tree PNG */}
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadFullPng}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#7c2d23] hover:bg-[#66221a] disabled:opacity-60 text-white text-xs font-medium shadow-xs transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{downloading ? '导出中...' : '下载家谱关系图'}</span>
          </button>
        </div>
      </div>

      {/* Interactive Pan/Zoom Canvas */}
      <div
        ref={containerRef}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative h-[68vh] min-h-[480px] rounded-2xl border border-[#e2d1b9] bg-[#faf6ef] overflow-hidden select-none shadow-inner ${
          dragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        style={{
          backgroundImage:
            'radial-gradient(circle, rgba(140, 119, 99, 0.16) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      >
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: '0 0',
            width: layout.width,
            height: layout.height,
          }}
        >
          <svg
            ref={svgRef}
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            className="overflow-visible"
          >
            <defs>
              <clipPath id="tree-avatar-clip" clipPathUnits="objectBoundingBox">
                <rect width="1" height="1" rx="0.2" ry="0.2" />
              </clipPath>
            </defs>

            {/* Generation band labels */}
            {layout.levels.map((lvl) => (
              <g key={lvl.levelKey}>
                <line
                  x1={16}
                  y1={lvl.y + NODE_HEIGHT / 2}
                  x2={layout.width - 24}
                  y2={lvl.y + NODE_HEIGHT / 2}
                  stroke="#eadfce"
                  strokeDasharray="4 4"
                  strokeWidth={1}
                />
                <rect
                  x={14}
                  y={lvl.y + 18}
                  width={92}
                  height={32}
                  rx={8}
                  fill="#f3eadc"
                  stroke="#decbb2"
                />
                <text
                  x={60}
                  y={lvl.y + 39}
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight="bold"
                  fill="#6f221b"
                >
                  {lvl.label}
                </text>
              </g>
            ))}

            {/* Edges */}
            {layout.edges.map((edge) => (
              <path
                key={edge.id}
                d={edge.path}
                fill="none"
                stroke={edge.type === 'marriage' ? '#b07d2b' : '#9c8570'}
                strokeWidth={edge.type === 'marriage' ? 2.4 : 1.7}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}

            {/* Nodes */}
            {layout.nodes.map(renderNodeCard)}
          </svg>
        </div>

        {/* Bottom-right Zoom Controls */}
        <div className="absolute bottom-4 right-4 flex items-center gap-1 bg-[#fffdf9]/95 backdrop-blur border border-[#dfd0ba] rounded-xl p-1.5 shadow-md">
          <button
            type="button"
            title="缩小"
            onClick={() => setZoom((z) => Math.max(0.25, Number((z - 0.15).toFixed(2))))}
            className="p-1.5 rounded-lg hover:bg-[#f3eadc] text-[#4a3b2f] cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="px-2 text-xs font-medium text-[#4a3b2f] min-w-[46px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            title="放大"
            onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.15).toFixed(2))))}
            className="p-1.5 rounded-lg hover:bg-[#f3eadc] text-[#4a3b2f] cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <div className="w-px h-4 bg-[#e4d5c0] mx-0.5" />
          <button
            type="button"
            title="适应画布"
            onClick={fitToContainer}
            className="p-1.5 rounded-lg hover:bg-[#f3eadc] text-[#4a3b2f] cursor-pointer"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="重置缩放 100%"
            onClick={() => {
              setZoom(1);
              setPan({ x: 24, y: 24 });
            }}
            className="p-1.5 rounded-lg hover:bg-[#f3eadc] text-[#4a3b2f] cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        {/* Hover Summary Tooltip */}
        {hoverInfo && (
          <div
            className="fixed z-40 pointer-events-none w-72 bg-[#fffdf9] border border-[#decbb2] rounded-xl shadow-xl p-3.5 space-y-2"
            style={{
              left: Math.min(window.innerWidth - 300, hoverInfo.clientX + 16),
              top: Math.min(window.innerHeight - 180, hoverInfo.clientY + 14),
            }}
          >
            <div className="flex items-center gap-3">
              {hoverInfo.member.avatar && (
                <img
                  src={resolveAssetUrl(hoverInfo.member.avatar)}
                  alt={hoverInfo.member.name}
                  className="w-11 h-11 rounded-lg object-cover border border-[#e6d7c3]"
                />
              )}
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-sm text-[#2c221b]">{hoverInfo.member.name}</span>
                  <span className="text-[11px] px-1.5 py-0.5 rounded bg-[#f5eadc] text-[#7c2d23]">
                    {hoverInfo.member.gender === 'male' ? '男' : '女'}
                  </span>
                </div>
                <div className="text-xs text-[#7c2d23]">
                  {hoverInfo.member.generationName || `第${hoverInfo.member.generation}世`}
                </div>
              </div>
            </div>
            <div className="text-xs text-[#645345] space-y-1 border-t border-[#f0e5d5] pt-2">
              <div>
                生卒：{hoverInfo.member.birthDate || '不详'}
                {hoverInfo.member.deathDate ? ` ~ ${hoverInfo.member.deathDate}` : ' ~ 健在'}
              </div>
              {hoverInfo.member.spouseIds.length > 0 && (
                <div>
                  配偶：
                  {hoverInfo.member.spouseIds
                    .map((sid) => memberMap.get(sid)?.name || sid)
                    .join('、')}
                </div>
              )}
              {hoverInfo.member.summary && (
                <p className="text-[#4a3b2f] line-clamp-2 pt-0.5">{hoverInfo.member.summary}</p>
              )}
              <p className="text-[11px] text-[#9b5b15] pt-0.5">点击查看完整档案与上3辈/下3辈图 →</p>
            </div>
          </div>
        )}
      </div>

      {/* Person Detail & Up-3 / Down-3 Modal */}
      {selectedMemberId && (
        <PersonDetailModal
          memberId={selectedMemberId}
          onSelectMember={(id) => setSelectedMemberId(id)}
          onClose={() => setSelectedMemberId(null)}
        />
      )}
    </div>
  );
};
