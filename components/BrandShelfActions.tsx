'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { useShelf } from '@/components/useShelf';
import { formatInt, formatWon } from '@/lib/format';
import { kstTodayIso } from '@/lib/dates';
import { buildReplacementIcs, downloadIcs } from '@/lib/ics';
import { eulReulFor } from '@/lib/josa';
import { getPurchaseLink } from '@/lib/purchase-links';
import { computeShelfStatus, resolveCategoryModel, shelfItemId } from '@/lib/shelf';
import type { UsagePeriod } from '@/lib/types';

export interface BrandShelfActionsProps {
  categoryKey: string;
  modelId: string;
  modelName: string;
  usage: number;
  period: UsagePeriod;
  categoryLabel: string;
  usageLabel: string;
  unit: string;
}

/** One-click shelf save + .ics reminder + official-mall link on the brand receipt page. */
export function BrandShelfActions({
  categoryKey,
  modelId,
  modelName,
  usage,
  period,
  categoryLabel,
  usageLabel,
  unit,
}: BrandShelfActionsProps) {
  const shelf = useShelf();
  const [todayIso, setTodayIso] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setTodayIso(kstTodayIso());
  }, []);

  const id = shelfItemId({ categoryKey, modelId });
  const entry = shelf.items ? (shelf.items.find((i) => shelfItemId(i) === id) ?? null) : null;
  const status = entry && todayIso ? computeShelfStatus(entry, todayIso) : null;
  const link = getPurchaseLink(modelId);
  const resolved = resolveCategoryModel(categoryKey, modelId);

  const handleSave = () => {
    const ok = shelf.save({
      categoryKey,
      modelId,
      usage,
      purchaseDate: entry?.purchaseDate ?? todayIso ?? kstTodayIso(),
    });
    setNotice(
      ok
        ? entry
          ? `「${modelName}」${eulReulFor(modelName)} 선반에 다시 저장했습니다.`
          : `「${modelName}」${eulReulFor(modelName)} 내 선반에 담았습니다.`
        : '브라우저 저장 공간을 쓸 수 없어 선반에 저장하지 못했습니다.',
    );
  };

  const handleIcs = () => {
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
    setNotice(`교체 알림(.ics)을 내려받았습니다 — 첫 교체 ${reminder.firstReplacementDate} · ${reminder.intervalDays}일마다 반복`);
  };

  return (
    <div className="brand-shelf-actions">
      <div className="receipt-action-row">
        <button type="button" className={`btn-shelf ${entry ? 'is-saved' : ''}`} onClick={handleSave} aria-pressed={Boolean(entry)}>
          {entry ? '내 선반에 저장됨 ✓' : '내 선반에 저장'}
        </button>
        <button type="button" className="btn-paper btn-sm" onClick={handleIcs}>
          교체 알림 .ics
        </button>
        {link ? (
          <a className="btn-paper btn-sm btn-official" href={link.url} target="_blank" rel="noopener noreferrer">
            {link.linkLabel} <span aria-hidden="true">↗</span>
          </a>
        ) : null}
      </div>
      {entry ? (
        <div className="shelf-mini" role="status">
          <label className="shelf-mini-date">
            구매일
            <input
              type="date"
              value={entry.purchaseDate}
              max={todayIso ?? undefined}
              onChange={(event) => shelf.update(id, { purchaseDate: event.target.value })}
              aria-label="선반 구매일 변경"
            />
          </label>
          {status ? (
            <span className="shelf-mini-stats">
              오늘 누적 {formatWon(status.spentToDate)} · 다음 교체 D-{formatInt(status.nextReplacementInDays)} · 3년 만료 잔여{' '}
              {formatInt(status.daysLeftIn3y)}일
            </span>
          ) : null}
          <Link href="/#shelf" className="shelf-mini-link">
            내 선반에서 보기 →
          </Link>
        </div>
      ) : null}
      {notice ? (
        <p className="notice-line" role="status">
          {notice}
        </p>
      ) : null}
    </div>
  );
}
