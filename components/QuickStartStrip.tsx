'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { useShelf } from '@/components/useShelf';
import { formatInt } from '@/lib/format';
import { kstTodayIso, shortDate } from '@/lib/dates';
import { buildReplacementIcs, downloadIcs } from '@/lib/ics';
import { resolveCategoryModel, shelfItemId } from '@/lib/shelf';
import type { UsagePeriod } from '@/lib/types';

export interface QuickStartStripProps {
  categoryKey: string;
  modelId: string;
  modelName: string;
  categoryLabel: string;
  usageLabel: string;
  usage: number;
  unit: string;
  period: UsagePeriod;
}

/**
 * First-screen shortcuts placed right under the hero (inside the mobile fold):
 * 「내 선반에 담기」 and 「교체 주기 .ics 알림 받기」 for the receipt currently shown on the home page.
 * No header/tab hunting required.
 */
export function QuickStartStrip({
  categoryKey,
  modelId,
  modelName,
  categoryLabel,
  usageLabel,
  usage,
  unit,
  period,
}: QuickStartStripProps) {
  const shelf = useShelf();
  const [todayIso, setTodayIso] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [icsDone, setIcsDone] = useState(false);

  useEffect(() => {
    setTodayIso(kstTodayIso());
  }, []);

  const id = shelfItemId({ categoryKey, modelId });
  const entry = shelf.items ? (shelf.items.find((i) => shelfItemId(i) === id) ?? null) : null;
  const resolved = useMemo(() => resolveCategoryModel(categoryKey, modelId), [categoryKey, modelId]);

  const preview = useMemo(() => {
    if (!resolved || !todayIso) return null;
    return buildReplacementIcs({
      model: resolved.model,
      usage,
      period,
      purchaseDate: entry?.purchaseDate ?? todayIso,
      categoryKey,
      categoryLabel,
      usageLabel,
      unit,
    });
  }, [resolved, todayIso, entry?.purchaseDate, usage, period, categoryKey, categoryLabel, usageLabel, unit]);

  const handleSave = useCallback(() => {
    const purchaseDate = entry?.purchaseDate ?? todayIso ?? kstTodayIso();
    const wasSaved = Boolean(entry);
    const ok = shelf.save({ categoryKey, modelId, usage, purchaseDate });
    setNotice(
      ok
        ? wasSaved
          ? `「${modelName}」의 사용량·구매일을 선반에 반영했습니다.`
          : `「${modelName}」을(를) 내 선반에 담았습니다. 구매일 ${purchaseDate}.`
        : '브라우저 저장 공간을 쓸 수 없어 선반에 저장하지 못했습니다.',
    );
  }, [entry, todayIso, shelf, categoryKey, modelId, usage, modelName]);

  const handleIcs = useCallback(() => {
    if (!resolved) return;
    const reminder = buildReplacementIcs({
      model: resolved.model,
      usage,
      period,
      purchaseDate: entry?.purchaseDate ?? todayIso ?? kstTodayIso(),
      categoryKey,
      categoryLabel,
      usageLabel,
      unit,
      origin: window.location.origin,
    });
    if (!reminder) {
      setNotice('이 모델은 소모품 가격·수명이 확인되지 않아 교체 알림(.ics)을 만들 수 없습니다.');
      return;
    }
    downloadIcs(reminder);
    setIcsDone(true);
    setNotice(
      `교체 알림(.ics)을 내려받았습니다 — 첫 교체 ${reminder.firstReplacementDate} · ${reminder.intervalDays}일마다 반복 · 3년 내 ${reminder.count}회`,
    );
  }, [resolved, usage, period, entry?.purchaseDate, todayIso, categoryKey, categoryLabel, usageLabel, unit]);

  return (
    <section className="quick-strip" id="quick-start" aria-label="첫 화면 바로가기 — 내 선반 담기와 교체 주기 알림">
      <div className={`quick-card ${entry ? 'is-saved' : ''}`}>
        <span className="quick-card-num" aria-hidden="true">
          1
        </span>
        <div className="quick-card-body">
          <p className="quick-card-title">내 선반에 담기</p>
          <p className="quick-card-desc">
            {modelName} · {categoryLabel} · {usageLabel} {formatInt(usage)}
            {unit}
            {entry ? ` · 구매일 ${shortDate(entry.purchaseDate)} 저장됨` : ' · 구매일 오늘로 저장'}
          </p>
        </div>
        <div className="quick-card-act">
          <button
            type="button"
            className={`quick-btn quick-btn-shelf ${entry ? 'is-saved' : ''}`}
            onClick={handleSave}
            aria-pressed={Boolean(entry)}
          >
            {entry ? '선반에 담김 ✓' : '선반에 담기'}
          </button>
          {entry ? (
            <Link href="/#shelf" className="quick-card-link">
              내 선반 보기 →
            </Link>
          ) : null}
        </div>
      </div>

      <div className="quick-card quick-card-ics">
        <span className="quick-card-num" aria-hidden="true">
          2
        </span>
        <div className="quick-card-body">
          <p className="quick-card-title">교체 주기 .ics 알림 받기</p>
          <p className="quick-card-desc">
            {preview
              ? `첫 교체 ${preview.firstReplacementDate} · ${formatInt(preview.intervalDays)}일마다 반복 · 3년 내 ${formatInt(preview.count)}회`
              : '캘린더에 넣으면 소모품 교체일을 미리 알려 드립니다'}
          </p>
        </div>
        <div className="quick-card-act">
          <button type="button" className="quick-btn quick-btn-ics" onClick={handleIcs} disabled={!todayIso || !resolved}>
            {icsDone ? '.ics 받음 ✓' : '.ics 알림 받기'}
          </button>
        </div>
      </div>

      {notice ? (
        <p className="notice-line quick-strip-notice" role="status">
          {notice}
        </p>
      ) : null}
    </section>
  );
}
