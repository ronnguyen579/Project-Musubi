import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  BookOpen,
  Calendar,
  Compass,
  Disc3,
  ExternalLink,
  FileText,
  MapPin,
  Music,
  Sparkles,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import type { OtoTrack, TabiSpot } from '@animatch/shared';
import { InlineConceptProgress } from './ConceptProgressBar';
import { MediaCharactersSection } from './MediaCharactersSection';
import { MediaStoryArcsSection } from './MediaStoryArcsSection';

type YomiDetailItem = {
  id: number;
  idMal?: number | null;
  title: string;
  titleNative?: string;
  format: string;
  status?: string;
  chapters?: number | null;
  volumes?: number | null;
  year?: number | null;
  score?: number | null;
  genres: string[];
  themes: string[];
  synopsis?: string;
  imageUrl?: string;
  bannerUrl?: string;
  siteUrl?: string;
};

type OtoLyricsPayload = {
  id: string;
  title: string;
  artist: string;
  isInstrumental: boolean;
  lyrics: string | null;
  lyricsSource: string | null;
  songMeaning: string | null;
};

interface LibraryItemDetailModalProps {
  domain: 'yomi' | 'oto' | 'tabi';
  itemId: string;
  fallbackTitle?: string;
  fallbackImage?: string;
  fallbackSubtitle?: string;
  apiFetch: <T>(path: string, opt?: RequestInit) => Promise<T>;
  onClose: () => void;
  onOpenDomainApp?: () => void;
}

export function LibraryItemDetailModal({
  domain,
  itemId,
  fallbackTitle,
  fallbackImage,
  fallbackSubtitle,
  apiFetch,
  onClose,
  onOpenDomainApp,
}: LibraryItemDetailModalProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [yomiItem, setYomiItem] = useState<YomiDetailItem | null>(null);
  const [otoItem, setOtoItem] = useState<OtoTrack | null>(null);
  const [tabiItem, setTabiItem] = useState<TabiSpot | null>(null);
  const [tabiViewMode, setTabiViewMode] = useState<'street' | 'map'>('street');
  const [lyrics, setLyrics] = useState<OtoLyricsPayload | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setYomiItem(null);
    setOtoItem(null);
    setTabiItem(null);
    setLyrics(null);

    apiFetch<{ domain: string; item: any }>(`/api/library/item/${domain}/${encodeURIComponent(itemId)}`)
      .then((res) => {
        if (!active) return;
        if (domain === 'yomi') setYomiItem(res.item as YomiDetailItem);
        else if (domain === 'oto') setOtoItem(res.item as OtoTrack);
        else setTabiItem(res.item as TabiSpot);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [apiFetch, domain, itemId]);

  const loadLyrics = async () => {
    if (!otoItem || lyricsLoading || lyrics) return;
    setLyricsLoading(true);
    try {
      const res = await apiFetch<OtoLyricsPayload>(`/api/musubi/oto/${encodeURIComponent(otoItem.id)}/lyrics`);
      setLyrics(res);
    } catch {
      setLyrics({
        id: otoItem.id,
        title: otoItem.title,
        artist: otoItem.artist,
        isInstrumental: Boolean(otoItem.isInstrumental),
        lyrics: null,
        lyricsSource: null,
        songMeaning: otoItem.songMeaning ?? null,
      });
    } finally {
      setLyricsLoading(false);
    }
  };

  const domainKicker =
    domain === 'yomi'
      ? 'YOMIMATCH · MANGA & LIGHT NOVEL DOSSIER'
      : domain === 'oto'
      ? 'OTOMATCH · JAPANESE MUSIC DOSSIER'
      : 'TABIMATCH · SEICHI JUNREI DOSSIER';

  const audioSrc = otoItem?.streamUrl || otoItem?.previewUrl || null;

  return (
    <motion.div
      className="anime-detail-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={fallbackTitle || 'Item Details'}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onClick={onClose}
    >
      <motion.section
        className="anime-detail-screen"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 12 }}
        transition={{ duration: 0.2 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="anime-detail-topbar">
          <span className="mono">{domainKicker}</span>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {onOpenDomainApp && (
              <button
                type="button"
                className="quiet"
                onClick={() => {
                  onClose();
                  onOpenDomainApp();
                }}
              >
                <Compass size={13} strokeWidth={1.6} /> Mở phân hệ
              </button>
            )}
            <button type="button" className="quiet" onClick={onClose}>
              <X size={15} strokeWidth={1.6} /> Đóng
            </button>
          </div>
        </div>

        {loading ? (
          <div className="anime-detail-sections">
            <div className="anime-detail-hero">
              <div className="anime-detail-poster">
                {fallbackImage ? (
                  <img src={fallbackImage} alt={fallbackTitle || ''} />
                ) : (
                  <div className="no-poster">
                    {domain === 'yomi' ? <BookOpen size={28} /> : domain === 'oto' ? <Music size={28} /> : <MapPin size={28} />}
                  </div>
                )}
              </div>
              <div className="anime-detail-summary">
                <h1>{fallbackTitle || 'Đang tải thông tin…'}</h1>
                {fallbackSubtitle && <p className="muted">{fallbackSubtitle}</p>}
                <InlineConceptProgress gerund="Loading" caption="Đang tải hồ sơ chi tiết từ Project Musubi…" compact />
              </div>
            </div>
          </div>
        ) : error ? (
          <div className="anime-detail-sections">
            <div className="empty">{error}</div>
          </div>
        ) : domain === 'yomi' && yomiItem ? (
          <>
            <div className="anime-detail-hero">
              <div className="anime-detail-poster">
                {yomiItem.imageUrl ? (
                  <img src={yomiItem.imageUrl} alt={yomiItem.title} />
                ) : (
                  <div className="no-poster">読</div>
                )}
              </div>
              <div className="anime-detail-summary">
                <h1>{yomiItem.title}</h1>
                {yomiItem.titleNative && yomiItem.titleNative !== yomiItem.title && <p>{yomiItem.titleNative}</p>}
                <div className="anime-detail-facts">
                  {yomiItem.score ? (
                    <span className="fact-score">
                      <Star size={12} fill="currentColor" strokeWidth={1.5} /> {yomiItem.score.toFixed(2)}
                    </span>
                  ) : null}
                  <span>{yomiItem.format === 'NOVEL' ? 'Light Novel' : yomiItem.format}</span>
                  {yomiItem.year && <span>{yomiItem.year}</span>}
                  {yomiItem.chapters ? <span>{yomiItem.chapters} chương</span> : null}
                  {yomiItem.volumes ? <span>{yomiItem.volumes} tập</span> : null}
                  {yomiItem.status && <span>{yomiItem.status}</span>}
                </div>
                <div className="genres">
                  {yomiItem.genres.map((g) => (
                    <span className="tag" key={g}>
                      {g}
                    </span>
                  ))}
                  {yomiItem.themes.slice(0, 6).map((t) => (
                    <span className="tag tag-theme" key={t}>
                      {t}
                    </span>
                  ))}
                </div>
                {yomiItem.siteUrl && (
                  <a className="primary" href={yomiItem.siteUrl} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
                    Xem trên AniList <ExternalLink size={14} strokeWidth={1.6} />
                  </a>
                )}
              </div>
            </div>
            <div className="anime-detail-sections">
              <section>
                <h2>Nội dung (Synopsis)</h2>
                <p className="full-synopsis">{yomiItem.synopsis?.trim() || 'Chưa có mô tả chi tiết cho tác phẩm này trên AniList.'}</p>
              </section>
              <section>
                <MediaCharactersSection mediaType="manga" externalId={yomiItem.id} synopsis={yomiItem.synopsis || ''} />
              </section>
              <section>
                <MediaStoryArcsSection
                  mediaType="manga"
                  externalId={yomiItem.id}
                  title={yomiItem.title}
                  imageUrl={yomiItem.imageUrl || ''}
                  totalUnits={yomiItem.chapters ?? null}
                />
              </section>
            </div>
          </>
        ) : domain === 'oto' && otoItem ? (
          <>
            <div className="anime-detail-hero">
              <div className="anime-detail-poster lib-detail-square">
                {otoItem.artworkUrl ? (
                  <img src={otoItem.artworkUrl} alt={otoItem.title} />
                ) : (
                  <div className="no-poster">
                    <Disc3 size={34} />
                  </div>
                )}
              </div>
              <div className="anime-detail-summary">
                <h1>{otoItem.title}</h1>
                <p>
                  {otoItem.artist}
                  {otoItem.album ? ` · ${otoItem.album}` : ''}
                </p>
                <div className="anime-detail-facts">
                  <span>{otoItem.year}</span>
                  {otoItem.era && <span>{otoItem.era}</span>}
                  <span>{otoItem.bpm} BPM</span>
                  {otoItem.camelotKey && <span>Key {otoItem.camelotKey}</span>}
                  {typeof otoItem.energy === 'number' && <span>Energy {Math.round(otoItem.energy * 100)}%</span>}
                </div>
                <div className="genres">
                  {otoItem.musicGenres.map((g) => (
                    <span className="tag" key={g}>
                      {g}
                    </span>
                  ))}
                  {otoItem.moods.map((m) => (
                    <span className="tag tag-theme" key={m}>
                      {m}
                    </span>
                  ))}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
                  {otoItem.appleMusicUrl && (
                    <a className="primary" href={otoItem.appleMusicUrl} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
                      Apple Music <ExternalLink size={13} strokeWidth={1.6} />
                    </a>
                  )}
                  <a className="quiet" href={otoItem.youtubeMusicUrl} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
                    YouTube Music <ExternalLink size={13} strokeWidth={1.6} />
                  </a>
                  <a className="quiet" href={otoItem.spotifySearchUrl} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
                    Spotify <ExternalLink size={13} strokeWidth={1.6} />
                  </a>
                </div>
              </div>
            </div>
            <div className="anime-detail-sections">
              {audioSrc && (
                <section>
                  <h2>
                    <Volume2 size={16} strokeWidth={1.6} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                    Nghe thử 30 giây
                  </h2>
                  <audio controls preload="none" src={audioSrc} style={{ width: '100%' }} />
                </section>
              )}
              {(otoItem.culturalStory || otoItem.songMeaning) && (
                <section>
                  <h2>Câu chuyện văn hóa &amp; Ý nghĩa</h2>
                  {otoItem.culturalStory && <p className="full-synopsis">{otoItem.culturalStory}</p>}
                  {otoItem.songMeaning && (
                    <p className="muted" style={{ marginTop: 10 }}>
                      <Sparkles size={13} strokeWidth={1.6} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                      {otoItem.songMeaning}
                    </p>
                  )}
                </section>
              )}
              <section>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 10 }}>
                  <h2 style={{ margin: 0 }}>Lời bài hát (Lyrics)</h2>
                  {!lyrics && (
                    <button type="button" className="quiet" disabled={lyricsLoading} onClick={() => void loadLyrics()}>
                      <FileText size={13} strokeWidth={1.6} /> {lyricsLoading ? 'Đang tìm lời…' : 'Tải lời bài hát'}
                    </button>
                  )}
                </div>
                {lyricsLoading && <InlineConceptProgress gerund="Fetching" caption="Đang tra cứu lời bài hát từ LRCLIB…" compact />}
                {lyrics && (
                  lyrics.isInstrumental ? (
                    <p className="muted">Đây là tác phẩm nhạc hòa tấu (Instrumental).</p>
                  ) : lyrics.lyrics ? (
                    <pre className="lib-detail-lyrics" data-no-auto-translate="true">
                      {lyrics.lyrics}
                    </pre>
                  ) : (
                    <p className="muted">Chưa tìm thấy lời bài hát công khai trên LRCLIB cho ca khúc này.</p>
                  )
                )}
              </section>
            </div>
          </>
        ) : domain === 'tabi' && tabiItem ? (
          <>
            <div className="anime-detail-hero">
              <div className="anime-detail-poster lib-detail-landscape">
                {tabiItem.imageUrl ? (
                  <img src={tabiItem.imageUrl} alt={tabiItem.name} />
                ) : (
                  <div className="no-poster">
                    <MapPin size={32} />
                  </div>
                )}
              </div>
              <div className="anime-detail-summary">
                <h1>{tabiItem.name}</h1>
                {tabiItem.nameJa && <p>{tabiItem.nameJa}</p>}
                <div className="anime-detail-facts">
                  <span>
                    <MapPin size={12} strokeWidth={1.6} /> {tabiItem.prefecture}
                  </span>
                  <span>{tabiItem.region}</span>
                  <span>
                    <Calendar size={12} strokeWidth={1.6} /> {tabiItem.bestSeason}
                  </span>
                </div>
                <div className="genres">
                  {tabiItem.atmosphere.map((a) => (
                    <span className="tag" key={a}>
                      {a}
                    </span>
                  ))}
                  {tabiItem.culturalTags.map((t) => (
                    <span className="tag tag-theme" key={t}>
                      {t}
                    </span>
                  ))}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
                  <a className="primary" href={tabiItem.mapsUrl} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
                    Mở Google Maps <ExternalLink size={13} strokeWidth={1.6} />
                  </a>
                  {tabiItem.streetViewUrl && (
                    <a className="quiet" href={tabiItem.streetViewUrl} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
                      Google Street View <ExternalLink size={13} strokeWidth={1.6} />
                    </a>
                  )}
                </div>
              </div>
            </div>
            <div className="anime-detail-sections">
              {tabiItem.sceneConnection?.animeTitle && (
                <section>
                  <h2>Kết nối cảnh phim Anime (Seichi Junrei)</h2>
                  <p style={{ fontWeight: 600, marginBottom: 6 }}>{tabiItem.sceneConnection.animeTitle}</p>
                  <p className="full-synopsis">{tabiItem.sceneConnection.sceneDescription}</p>
                  {tabiItem.sceneConnection.realLifeNote && (
                    <p className="muted" style={{ marginTop: 8 }}>
                      Ngoài đời thật: {tabiItem.sceneConnection.realLifeNote}
                    </p>
                  )}
                </section>
              )}
              <section>
                <h2>Câu chuyện địa điểm &amp; Mẹo di chuyển</h2>
                <p className="full-synopsis">{tabiItem.hook}</p>
                {tabiItem.culturalStory && (
                  <p className="full-synopsis" style={{ marginTop: 10 }}>
                    {tabiItem.culturalStory}
                  </p>
                )}
                {tabiItem.travelTip && (
                  <p className="muted" style={{ marginTop: 10 }}>
                    <strong>Mẹo đi lại:</strong> {tabiItem.travelTip}
                  </p>
                )}
              </section>
              {tabiItem.animeParallels.length > 0 && (
                <section>
                  <h2>Anime cùng bối cảnh / không khí</h2>
                  <div className="genres">
                    {tabiItem.animeParallels.map((title) => (
                      <span className="tag tag-visual" key={title}>
                        {title}
                      </span>
                    ))}
                  </div>
                </section>
              )}
              {(tabiItem.streetViewEmbedUrl || tabiItem.mapEmbedUrl) && (
                <section>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 10 }}>
                    <h2 style={{ margin: 0 }}>Bản đồ &amp; Street View trực tiếp</h2>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {tabiItem.streetViewEmbedUrl && (
                        <button
                          type="button"
                          className={'chip mini ' + (tabiViewMode === 'street' ? 'picked' : '')}
                          onClick={() => setTabiViewMode('street')}
                        >
                          Street View 360°
                        </button>
                      )}
                      {tabiItem.mapEmbedUrl && (
                        <button
                          type="button"
                          className={'chip mini ' + (tabiViewMode === 'map' ? 'picked' : '')}
                          onClick={() => setTabiViewMode('map')}
                        >
                          Bản đồ
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="trailer-frame">
                    <iframe
                      title={`${tabiItem.name} map`}
                      loading="lazy"
                      src={
                        tabiViewMode === 'street' && tabiItem.streetViewEmbedUrl
                          ? tabiItem.streetViewEmbedUrl
                          : tabiItem.mapEmbedUrl || tabiItem.streetViewEmbedUrl
                      }
                      referrerPolicy="no-referrer-when-downgrade"
                      allowFullScreen
                    />
                  </div>
                </section>
              )}
            </div>
          </>
        ) : null}
      </motion.section>
    </motion.div>
  );
}
