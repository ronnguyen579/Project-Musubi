import React, { useEffect, useState } from 'react';
import { GitFork, Mic, ShieldCheck, Users } from 'lucide-react';
import { InlineConceptProgress } from './ConceptProgressBar';
import { trackApiCall } from '../lib/apiProgress';
import { useLanguage } from '../lib/i18n';

export interface MediaCharacterItem {
  id: number;
  name: string;
  nativeName: string;
  role: 'MAIN' | 'SUPPORTING';
  imageUrl: string;
  voiceActor: string | null;
  earlyBio: string;
}

export interface EarlyCharacterRelation {
  fromId: number;
  fromName: string;
  toId: number;
  toName: string;
  label: string;
  labelVi: string;
}

interface MediaCharactersPayload {
  mediaType: 'anime' | 'manga';
  externalId: number;
  source: string;
  characters: MediaCharacterItem[];
  relationships: EarlyCharacterRelation[];
}

export function MediaCharactersSection({
  mediaType,
  externalId,
  synopsis,
  compactHeading = false,
}: {
  mediaType: 'anime' | 'manga';
  externalId: number;
  synopsis?: string;
  compactHeading?: boolean;
}) {
  const lang = useLanguage();
  const [data, setData] = useState<MediaCharactersPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    setData(null);
    setLoading(true);
    const url =
      mediaType === 'anime'
        ? `/api/anime/${externalId}/characters`
        : `/api/musubi/yomi/${externalId}/characters${synopsis ? `?synopsis=${encodeURIComponent(synopsis.slice(0, 700))}` : ''}`;

    trackApiCall(url, () => fetch(url).then((r) => (r.ok ? r.json() : null)))
      .then((d) => {
        if (live && d) setData(d as MediaCharactersPayload);
      })
      .catch(() => {})
      .finally(() => {
        if (live) setLoading(false);
      });

    return () => {
      live = false;
    };
  }, [mediaType, externalId, synopsis]);

  const HeadingTag = compactHeading ? 'h3' : 'h2';

  return (
    <div className="chars-section">
      <div className="chars-head-row">
        <HeadingTag className="chars-heading">
          <Users size={compactHeading ? 16 : 17} strokeWidth={1.5} /> Nhân vật &amp; Mối quan hệ đầu truyện
        </HeadingTag>
        <span className="chars-spoiler-pill">
          <ShieldCheck size={11} strokeWidth={1.7} /> Không spoiler
        </span>
      </div>

      {loading && (
        <div style={{ marginTop: 10 }}>
          <InlineConceptProgress
            gerund="Tracing"
            caption="Đang tải danh sách nhân vật & mối quan hệ đầu truyện (không spoiler)…"
            compact
          />
        </div>
      )}

      {!loading && (!data || data.characters.length === 0) && (
        <p className="chars-empty">Chưa có dữ liệu nhân vật cho tác phẩm này trên AniList.</p>
      )}

      {!loading && data && data.relationships.length > 0 && (
        <div className="chars-rel-block">
          <span className="chars-rel-kicker">
            <GitFork size={12} strokeWidth={1.6} /> Mối quan hệ cơ bản (Giai đoạn mở đầu)
          </span>
          <div className="chars-rel-grid">
            {data.relationships.map((rel, idx) => (
              <div key={`${rel.fromId}-${rel.toId}-${idx}`} className="chars-rel-chip">
                <strong data-no-auto-translate="true">{rel.fromName}</strong>
                <span className="chars-rel-arrow">↔</span>
                <strong data-no-auto-translate="true">{rel.toName}</strong>
                <em className="chars-rel-badge">{lang === 'en' ? rel.label : rel.labelVi}</em>
              </div>
            ))}
          </div>
        </div>
      )}

      {!loading && data && data.characters.length > 0 && (
        <div className="chars-grid">
          {data.characters.map((c) => (
            <article key={c.id} className="char-card">
              <div className="char-portrait">
                {c.imageUrl ? (
                  <img src={c.imageUrl} alt={c.name} loading="lazy" />
                ) : (
                  <div className="char-portrait-fallback">{c.name.slice(0, 1).toUpperCase()}</div>
                )}
                <span className={'char-role-tag ' + (c.role === 'MAIN' ? 'is-main' : 'is-sup')}>
                  {c.role === 'MAIN' ? 'MAIN' : 'SUPPORT'}
                </span>
              </div>
              <div className="char-copy">
                <strong className="char-name" data-no-auto-translate="true">
                  {c.name}
                </strong>
                {c.voiceActor && (
                  <span className="char-va" data-no-auto-translate="true">
                    <Mic size={10} strokeWidth={1.6} /> {c.voiceActor}
                  </span>
                )}
                {c.earlyBio && (
                  <p className="char-bio" data-no-auto-translate="true">
                    {c.earlyBio}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
