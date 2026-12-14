import React, { useMemo, useRef, useState } from 'react';
import { Download, X, ZoomIn, ZoomOut, User, Heart, GitBranch } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { resolveAssetUrl } from '../utils/apiClient';
import { downloadSvgAsPng } from '../utils/exportImage';
import { buildLocalLineageLayout, NODE_HEIGHT, NODE_WIDTH } from '../utils/lineageGraph';

interface PersonDetailModalProps {
  memberId: string;
  onSelectMember: (id: string) => void;
  onClose: () => void;
}

export const PersonDetailModal: React.FC<PersonDetailModalProps> = ({
  memberId,
  onSelectMember,
  onClose,
}) => {
  const { activeFamily, pushToast } = useApp();
  const subSvgRef = useRef<SVGSVGElement | null>(null);
  const [subZoom, setSubZoom] = useState(0.88);
  const [downloading, setDownloading] = useState(false);

  const memberMap = useMemo(
    () => new Map((activeFamily?.members || []).map((m) => [m.id, m])),
    [activeFamily?.members]
  );

  const member = memberMap.get(memberId);

  const localLayout = useMemo(
    () => buildLocalLineageLayout(activeFamily?.members || [], memberId, 3, 3),
    [activeFamily?.members, memberId]
  );

  if (!activeFamily || !member) return null;

  const father = member.fatherId ? memberMap.get(member.fatherId) : undefined;
  const mother = member.motherId ? memberMap.get(member.motherId) : undefined;
  const spouses = member.spouseIds.map((id) => memberMap.get(id)).filter(Boolean);
  const children = activeFamily.members.filter(
    (m) => m.fatherId === member.id || m.motherId === member.id
  );

  const handleDownloadSubgraph = async () => {
    if (!subSvgRef.current) return;
    setDownloading(true);
    try {
      await downloadSvgAsPng(
        subSvgRef.current,
        `${member.name}-上3辈下3辈关系图.png`,
        localLayout.width,
        localLayout.height,
        `${activeFamily.name} · ${member.name}（上3辈 / 下3辈关系图）`
      );
      pushToast('success', `已下载「${member.name}」的上下3辈关系图`);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : '导出关系图失败');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl bg-[#fffdf9] border border-[#decbb2] rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#6f221b] to-[#8f3327] text-[#fff9ed] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <User className="w-5 h-5" />
            <div>
              <h3 className="text-lg font-bold font-heritage">
                {member.name} · 个人档案与上3辈 / 下3辈关系图
              </h3>
              <p className="text-xs text-[#f4dac0]">
                {activeFamily.name} · {member.generationName || `第${member.generation}世`}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="关闭详情弹窗"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/15 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body split: Left Profile + Right 7-Generation Lineage */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Personal Info */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#eadcc8] p-6 space-y-5 bg-[#fcf8f0]">
            <div className="flex items-center gap-4">
              {member.avatar ? (
                <img
                  src={resolveAssetUrl(member.avatar)}
                  alt={member.name}
                  className="w-20 h-20 rounded-2xl object-cover border-2 border-[#decbb2] shadow-xs"
                />
              ) : (
                <div className="w-20 h-20 rounded-2xl bg-[#efe3cf] flex items-center justify-center text-[#7c2d23] font-bold text-xl">
                  {member.name.slice(0, 1)}
                </div>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-xl font-bold text-[#2c221b] font-heritage">{member.name}</h4>
                  <span className="px-2 py-0.5 text-xs rounded-full bg-[#f3e5d2] text-[#7c2d23]">
                    {member.gender === 'male' ? '男' : '女'}
                  </span>
                </div>
                <p className="text-xs text-[#7c2d23] font-medium mt-1">
                  {member.generationName || `第 ${member.generation} 世`}
                </p>
                <p className="text-xs text-[#7b6a5b] mt-1">
                  {member.birthDate || '生年不详'}
                  {member.deathDate ? ` 至 ${member.deathDate}` : ' · 健在'}
                </p>
              </div>
            </div>

            {member.summary && (
              <div className="p-3 rounded-xl bg-white border border-[#e7d9c5] text-xs text-[#57473a] leading-relaxed">
                {member.summary}
              </div>
            )}

            {/* Relatives quick jump */}
            <div className="space-y-2.5 text-xs">
              <div className="font-semibold text-[#3c2d22] flex items-center gap-1.5">
                <GitBranch className="w-3.5 h-3.5 text-[#7c2d23]" />
                <span>直系亲属（点击切换查看）</span>
              </div>

              <div className="flex flex-wrap gap-1.5 items-center">
                <span className="text-[#85705c]">父亲：</span>
                {father ? (
                  <button
                    type="button"
                    onClick={() => onSelectMember(father.id)}
                    className="px-2 py-0.5 rounded-md bg-white border border-[#decbb2] hover:border-[#7c2d23] text-[#7c2d23] cursor-pointer"
                  >
                    {father.name}
                  </button>
                ) : (
                  <span className="text-[#9e8d7b]">暂无记录</span>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5 items-center">
                <span className="text-[#85705c]">母亲：</span>
                {mother ? (
                  <button
                    type="button"
                    onClick={() => onSelectMember(mother.id)}
                    className="px-2 py-0.5 rounded-md bg-white border border-[#decbb2] hover:border-[#7c2d23] text-[#7c2d23] cursor-pointer"
                  >
                    {mother.name}
                  </button>
                ) : (
                  <span className="text-[#9e8d7b]">暂无记录</span>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5 items-center">
                <span className="text-[#85705c] flex items-center gap-0.5">
                  <Heart className="w-3 h-3 text-[#b07d2b]" /> 配偶：
                </span>
                {spouses.length > 0 ? (
                  spouses.map((sp) => (
                    <button
                      key={sp!.id}
                      type="button"
                      onClick={() => onSelectMember(sp!.id)}
                      className="px-2 py-0.5 rounded-md bg-white border border-[#decbb2] hover:border-[#7c2d23] text-[#7c2d23] cursor-pointer"
                    >
                      {sp!.name}
                    </button>
                  ))
                ) : (
                  <span className="text-[#9e8d7b]">暂无</span>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5 items-center">
                <span className="text-[#85705c]">子女：</span>
                {children.length > 0 ? (
                  children.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => onSelectMember(ch.id)}
                      className="px-2 py-0.5 rounded-md bg-white border border-[#decbb2] hover:border-[#7c2d23] text-[#7c2d23] cursor-pointer"
                    >
                      {ch.name}
                    </button>
                  ))
                ) : (
                  <span className="text-[#9e8d7b]">暂无记录</span>
                )}
              </div>
            </div>

            <div className="space-y-1.5 pt-2 border-t border-[#eadcc8]">
              <h5 className="text-xs font-semibold text-[#3c2d22]">生平事迹</h5>
              <p className="text-xs text-[#544437] leading-6 whitespace-pre-wrap">
                {member.bio || '暂无详细生平事迹记录。'}
              </p>
            </div>
          </div>

          {/* Right: Up-3 & Down-3 Relationship Diagram */}
          <div className="lg:col-span-8 p-5 flex flex-col bg-[#faf6ef]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h4 className="text-sm font-bold text-[#2c221b]">
                  上 3 辈与下 3 辈直系世系图（共 {localLayout.nodes.length} 位相关成员）
                </h4>
                <p className="text-xs text-[#7b6a5b]">
                  包含父母/祖辈/曾祖辈（上3辈）、本人与配偶，以及子女/孙辈/曾孙辈（下3辈）
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 bg-white border border-[#dfd0ba] rounded-lg p-1">
                  <button
                    type="button"
                    title="缩小关系图"
                    onClick={() => setSubZoom((z) => Math.max(0.4, Number((z - 0.1).toFixed(2))))}
                    className="p-1 rounded hover:bg-[#f3eadc] cursor-pointer"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-xs px-1.5 min-w-[42px] text-center">
                    {Math.round(subZoom * 100)}%
                  </span>
                  <button
                    type="button"
                    title="放大关系图"
                    onClick={() => setSubZoom((z) => Math.min(1.6, Number((z + 0.1).toFixed(2))))}
                    className="p-1 rounded hover:bg-[#f3eadc] cursor-pointer"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={downloading}
                  onClick={handleDownloadSubgraph}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#7c2d23] hover:bg-[#66221a] disabled:opacity-60 text-white text-xs font-medium shadow-xs cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{downloading ? '导出中...' : '下载关系图'}</span>
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-[380px] rounded-xl border border-[#e3d3bc] bg-[#fffdf9] overflow-auto p-4">
              <div
                style={{
                  width: localLayout.width * subZoom,
                  height: localLayout.height * subZoom,
                }}
              >
                <svg
                  ref={subSvgRef}
                  width={localLayout.width}
                  height={localLayout.height}
                  viewBox={`0 0 ${localLayout.width} ${localLayout.height}`}
                  style={{
                    transform: `scale(${subZoom})`,
                    transformOrigin: '0 0',
                  }}
                >
                  <defs>
                    <clipPath id="sub-avatar-clip" clipPathUnits="objectBoundingBox">
                      <rect width="1" height="1" rx="0.2" ry="0.2" />
                    </clipPath>
                  </defs>

                  {localLayout.levels.map((lvl) => (
                    <g key={lvl.levelKey}>
                      <line
                        x1={16}
                        y1={lvl.y + NODE_HEIGHT / 2}
                        x2={localLayout.width - 20}
                        y2={lvl.y + NODE_HEIGHT / 2}
                        stroke="#eee4d4"
                        strokeDasharray="4 4"
                      />
                      <rect
                        x={10}
                        y={lvl.y + 18}
                        width={118}
                        height={32}
                        rx={8}
                        fill={lvl.levelKey === 0 ? '#7c2d23' : '#f3eadc'}
                        stroke={lvl.levelKey === 0 ? '#7c2d23' : '#decbb2'}
                      />
                      <text
                        x={69}
                        y={lvl.y + 39}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="bold"
                        fill={lvl.levelKey === 0 ? '#fff9ed' : '#6f221b'}
                      >
                        {lvl.label}
                      </text>
                    </g>
                  ))}

                  {localLayout.edges.map((edge) => (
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

                  {localLayout.nodes.map((node) => {
                    const m = node.member;
                    const isCenter = Boolean(node.isCenter);
                    const isMale = m.gender === 'male';
                    return (
                      <g
                        key={m.id}
                        transform={`translate(${node.x}, ${node.y})`}
                        onClick={() => onSelectMember(m.id)}
                        className="cursor-pointer"
                      >
                        <rect
                          width={NODE_WIDTH}
                          height={NODE_HEIGHT}
                          rx={12}
                          fill={isCenter ? '#fff4dc' : '#fffdf9'}
                          stroke={isCenter ? '#b07d2b' : isMale ? '#7c2d23' : '#a45a68'}
                          strokeWidth={isCenter ? 2.8 : 1.5}
                        />
                        <rect
                          x={0}
                          y={10}
                          width={4}
                          height={NODE_HEIGHT - 20}
                          rx={2}
                          fill={isCenter ? '#b07d2b' : isMale ? '#7c2d23' : '#b25b6e'}
                        />
                        {m.avatar ? (
                          <image
                            href={resolveAssetUrl(m.avatar)}
                            x={12}
                            y={12}
                            width={46}
                            height={46}
                            preserveAspectRatio="xMidYMid slice"
                            clipPath="url(#sub-avatar-clip)"
                          />
                        ) : (
                          <rect x={12} y={12} width={46} height={46} rx={10} fill="#efe3cf" />
                        )}
                        <text x={66} y={28} fontSize="14" fontWeight="bold" fill="#2c221b">
                          {m.name}
                        </text>
                        <text x={66} y={45} fontSize="10.5" fill="#7c2d23">
                          {m.generationName || `第${m.generation}世`}
                        </text>
                        <text x={66} y={60} fontSize="10" fill="#85705c">
                          {isCenter ? '当前查看中心' : '点击切换查看'}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
