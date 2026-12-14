import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Megaphone,
  Network,
  Pin,
  User as UserIcon,
  X,
  Users,
  Layers,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Announcement } from '../types/genealogy';
import { resolveAssetUrl } from '../utils/apiClient';

export const HomeAnnouncements: React.FC = () => {
  const { activeFamily, setActiveTab } = useApp();
  const [slideIndex, setSlideIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<Announcement | null>(null);

  const sortedAnnouncements = useMemo(() => {
    if (!activeFamily) return [];
    return [...activeFamily.announcements].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return (b.date || '').localeCompare(a.date || '');
    });
  }, [activeFamily]);

  useEffect(() => {
    setSlideIndex(0);
    setSelectedAnnouncement(null);
  }, [activeFamily?.id]);

  useEffect(() => {
    if (paused || sortedAnnouncements.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % sortedAnnouncements.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [paused, sortedAnnouncements.length]);

  if (!activeFamily) {
    return (
      <div className="max-w-5xl mx-auto py-16 text-center text-[#7b6a5b]">
        暂无可展示的家族数据，请联系管理员创建家族档案。
      </div>
    );
  }

  const maxGen =
    activeFamily.members.length > 0
      ? Math.max(...activeFamily.members.map((m) => m.generation))
      : 0;

  const currentSlide = sortedAnnouncements[slideIndex] || null;

  const goPrev = () => {
    if (sortedAnnouncements.length === 0) return;
    setSlideIndex((prev) => (prev - 1 + sortedAnnouncements.length) % sortedAnnouncements.length);
  };

  const goNext = () => {
    if (sortedAnnouncements.length === 0) return;
    setSlideIndex((prev) => (prev + 1) % sortedAnnouncements.length);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-8">
      {/* Family Heritage Intro Banner */}
      <section className="rounded-2xl bg-gradient-to-r from-[#fffdf9] via-[#fcf6ea] to-[#f7ecda] border border-[#e5d4bc] p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-bold text-[#6f221b] font-heritage">
                {activeFamily.name}
              </h1>
              {activeFamily.ancestralHall && (
                <span className="px-3 py-0.5 rounded-full text-xs font-medium bg-[#7c2d23] text-[#fff9ed]">
                  堂号：{activeFamily.ancestralHall}
                </span>
              )}
            </div>
            {activeFamily.motto && (
              <p className="text-sm sm:text-base font-medium text-[#8a572a] font-heritage">
                家训：「{activeFamily.motto}」
              </p>
            )}
            <p className="text-sm text-[#564638] leading-relaxed">{activeFamily.intro}</p>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 shrink-0">
            <div className="px-4 py-3 rounded-xl bg-white/85 border border-[#e6d5be] text-center min-w-[92px]">
              <div className="flex items-center justify-center gap-1 text-xs text-[#85705c]">
                <Users className="w-3.5 h-3.5" />
                <span>入谱成员</span>
              </div>
              <div className="text-xl font-bold text-[#6f221b] mt-0.5">
                {activeFamily.members.length}
              </div>
            </div>
            <div className="px-4 py-3 rounded-xl bg-white/85 border border-[#e6d5be] text-center min-w-[92px]">
              <div className="flex items-center justify-center gap-1 text-xs text-[#85705c]">
                <Layers className="w-3.5 h-3.5" />
                <span>绵延世系</span>
              </div>
              <div className="text-xl font-bold text-[#6f221b] mt-0.5">{maxGen} 世</div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('tree')}
              className="flex items-center gap-2 px-5 py-3.5 rounded-xl bg-[#7c2d23] hover:bg-[#66221a] text-white text-sm font-medium shadow-sm transition cursor-pointer"
            >
              <Network className="w-4 h-4" />
              <span>查看家谱关系图</span>
            </button>
          </div>
        </div>
      </section>

      {/* Announcement Carousel */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-[#7c2d23]" />
            <h2 className="text-lg sm:text-xl font-bold text-[#2c221b] font-heritage">
              家族公告轮播
            </h2>
          </div>
          <span className="text-xs text-[#85705c]">
            共 {sortedAnnouncements.length} 条家族公告 · 数据源：data/families/{activeFamily.id}.md
          </span>
        </div>

        {sortedAnnouncements.length === 0 ? (
          <div className="rounded-2xl bg-[#fffdf9] border border-[#e5d7c3] p-12 text-center text-[#7b6a5b]">
            当前家族暂无公告内容。
          </div>
        ) : (
          <div
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            className="relative rounded-2xl overflow-hidden border border-[#e2d1b9] bg-[#2a1d17] shadow-md group"
          >
            {/* Visual slide area */}
            <div className="relative h-72 sm:h-88 w-full overflow-hidden">
              {currentSlide?.image ? (
                <img
                  src={resolveAssetUrl(currentSlide.image)}
                  alt={currentSlide.title}
                  className="w-full h-full object-cover opacity-90 transition-transform duration-700 group-hover:scale-[1.02]"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#6f221b] to-[#a84432]" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/15" />

              {/* Overlay Text */}
              {currentSlide && (
                <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8 text-white">
                  <div className="flex flex-wrap items-center gap-2 mb-2.5">
                    {currentSlide.pinned && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#c98836] text-white">
                        <Pin className="w-3 h-3" />
                        置顶公告
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs bg-white/15 backdrop-blur-xs">
                      <Calendar className="w-3 h-3" />
                      {currentSlide.date || '近期'}
                    </span>
                    {currentSlide.author && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs bg-white/15 backdrop-blur-xs">
                        <UserIcon className="w-3 h-3" />
                        发布：{currentSlide.author}
                      </span>
                    )}
                  </div>

                  <h3 className="text-xl sm:text-2xl font-bold tracking-wide font-heritage">
                    {currentSlide.title}
                  </h3>
                  <p className="mt-2 text-sm text-white/85 line-clamp-2 max-w-3xl">
                    {currentSlide.content}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelectedAnnouncement(currentSlide)}
                    className="mt-4 inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-white/95 hover:bg-white text-[#6f221b] text-xs font-semibold transition cursor-pointer"
                  >
                    阅读全文
                  </button>
                </div>
              )}

              {/* Carousel Navigation Arrows */}
              {sortedAnnouncements.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="上一条公告"
                    onClick={goPrev}
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/40 hover:bg-black/65 text-white flex items-center justify-center transition cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="下一条公告"
                    onClick={goNext}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/40 hover:bg-black/65 text-white flex items-center justify-center transition cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            {/* Dots indicator */}
            {sortedAnnouncements.length > 1 && (
              <div className="absolute bottom-4 right-6 flex items-center gap-2">
                {sortedAnnouncements.map((ann, idx) => (
                  <button
                    key={ann.id}
                    type="button"
                    aria-label={`切换到第 ${idx + 1} 条公告`}
                    onClick={() => setSlideIndex(idx)}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === slideIndex ? 'w-6 bg-[#f6dec5]' : 'w-2 bg-white/45 hover:bg-white/75'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Announcement List */}
      {sortedAnnouncements.length > 0 && (
        <section className="space-y-4">
          <h3 className="text-base font-bold text-[#3c2d22]">全部公告列表</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {sortedAnnouncements.map((ann, idx) => (
              <article
                key={ann.id}
                onClick={() => {
                  setSlideIndex(idx);
                  setSelectedAnnouncement(ann);
                }}
                className={`rounded-xl bg-[#fffdf9] border p-4 hover:shadow-md transition cursor-pointer flex flex-col justify-between ${
                  idx === slideIndex
                    ? 'border-[#7c2d23] ring-1 ring-[#7c2d23]/20'
                    : 'border-[#e6d8c4]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#85705c] mb-2">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {ann.date || '未标注日期'}
                    </span>
                    {ann.pinned && (
                      <span className="px-2 py-0.5 rounded-full bg-[#fdf1e0] text-[#9b5b15] font-medium">
                        置顶
                      </span>
                    )}
                  </div>
                  <h4 className="font-bold text-[#2c221b] line-clamp-1 mb-1.5">{ann.title}</h4>
                  <p className="text-xs text-[#645345] line-clamp-3 leading-relaxed">
                    {ann.content}
                  </p>
                </div>
                <div className="mt-3 pt-2.5 border-t border-[#f2e8da] flex items-center justify-between text-xs text-[#7c2d23] font-medium">
                  <span>发布人：{ann.author || '宗族理事会'}</span>
                  <span>查看详情 →</span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Announcement Detail Modal */}
      {selectedAnnouncement && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedAnnouncement(null)}
        >
          <div
            className="w-full max-w-2xl bg-[#fffdf9] border border-[#e3d3bc] rounded-2xl shadow-2xl overflow-hidden max-h-[88vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {selectedAnnouncement.image && (
              <div className="h-52 w-full bg-[#2a1d17] overflow-hidden shrink-0">
                <img
                  src={resolveAssetUrl(selectedAnnouncement.image)}
                  alt={selectedAnnouncement.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="p-6 overflow-y-auto space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#85705c] mb-1">
                    <span>{selectedAnnouncement.date}</span>
                    {selectedAnnouncement.author && <span>· 发布：{selectedAnnouncement.author}</span>}
                  </div>
                  <h3 className="text-xl font-bold text-[#2c221b] font-heritage">
                    {selectedAnnouncement.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedAnnouncement(null)}
                  className="p-1.5 rounded-lg text-[#7b6a5b] hover:bg-[#f3eadc] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="text-sm text-[#413328] leading-7 whitespace-pre-wrap border-t border-[#f0e5d5] pt-4">
                {selectedAnnouncement.content}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
