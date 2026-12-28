'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { useShelf } from '@/components/useShelf';
import { formatInt, formatWon } from '@/lib/format';
import { formatKstTime, isValidIsoDate, kstTodayIso, shortDate } from '@/lib/dates';
import { buildReplacementIcs, downloadIcs } from '@/lib/ics';
import { eulReulFor } from '@/lib/josa';
import { getPurchaseLink } from '@/lib/purchase-links';
import {
  computeShelfStatus,
  decodeShelf,
  encodeShelf,
  resolveCategoryModel,
  SHELF_PRESETS,
  shelfItemId,
  type ShelfItem,
  type ShelfStatus,
} from '@/lib/shelf';
import { periodLabel, quoteModel } from '@/lib/calc';
import { HORIZON_YEARS } from '@/lib/consumables';
import { findRankingForModel } from '@/lib/match';
import { computeReversal, reversalText } from '@/lib/reversal';
import { movementLabel, type WeeklyRankRow } from '@/lib/weekly';

async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', 'true');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

interface EditState {
  id: string;
  usage: string;
  purchaseDate: string;
}

/** v7 — server-provided weekly rank source per category (real API previous_rank, or snapshot baseline). */
export interface ShelfWeeklyCategory {
  weekLabel: string;
  weekStart: string;
  previousWeekLabel: string | null;
  nextWeekStart: string | null;
  source: 'api' | 'snapshot';
  rankings: WeeklyRankRow[];
}

export function ShelfSection({ weekly }: { weekly?: Record<string, ShelfWeeklyCategory> } = {}) {
  const shelf = useShelf();
  const [today, setToday] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState<EditState | null>(null);
  const [imported, setImported] = useState<{ count: number } | null>(null);

  // Today's KST date is resolved on the client only (no SSR hydration mismatch).
  useEffect(() => {
    setToday(kstTodayIso());
  }, []);

  // `?shelf=` shared token restore: merge into the local shelf, then clean the URL.
  useEffect(() => {
    if (!shelf.ready) return;
    let token: string | null = null;
    try {
      token = new URLSearchParams(window.location.search).get('shelf');
    } catch {
      token = null;
    }
    if (!token) return;
    const incoming = decodeShelf(token);
    const result = shelf.merge(incoming);
    if (incoming.length > 0) {
      setImported({ count: result.added });
      setNotice(
        result.added > 0
          ? `공유 링크에서 선반 ${result.added}개를 불러왔습니다.`
          : '공유 링크의 모델이 이미 내 선반에 모두 있습니다.',
      );
    } else {
      setNotice('공유 링크의 선반 정보를 읽지 못했습니다. 링크가 잘렸는지 확인해 주세요.');
    }
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('shelf');
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // ignore
    }
    // Run once when the shelf first becomes ready.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shelf.ready]);

  const items = shelf.items ?? [];
  const nextWeekStart = useMemo(() => {
    for (const cat of Object.values(weekly ?? {})) {
      if (cat?.nextWeekStart) return cat.nextWeekStart;
    }
    return null;
  }, [weekly]);
  const statuses = useMemo(() => {
    if (!today) return [] as { item: ShelfItem; status: ShelfStatus | null }[];
    return items.map((item) => ({ item, status: computeShelfStatus(item, today) }));
  }, [items, today]);

  const addPreset = useCallback(
    (presetIndex: number) => {
      const preset = SHELF_PRESETS[presetIndex];
      if (!preset) return;
      const ok = shelf.save({
        categoryKey: preset.categoryKey,
        modelId: preset.modelId,
        usage: preset.usage,
        purchaseDate: kstTodayIso(),
      });
      setNotice(ok ? `「${preset.label}」${eulReulFor(preset.label)} 내 선반에 담았습니다.` : '저장 공간을 사용할 수 없어 담지 못했습니다.');
    },
    [shelf],
  );

  const downloadIcsFor = useCallback(
    (item: ShelfItem) => {
      const resolved = resolveCategoryModel(item.categoryKey, item.modelId);
      if (!resolved) return;
      const reminder = buildReplacementIcs({
        model: resolved.model,
        usage: item.usage,
        period: resolved.period,
        purchaseDate: item.purchaseDate,
        categoryKey: item.categoryKey,
        categoryLabel: resolved.category.label,
        usageLabel: resolved.category.usageLabel,
        unit: resolved.unit,
        origin: window.location.origin,
      });
      if (!reminder) {
        setNotice('이 모델은 소모품 가격·수명이 확인되지 않아 교체 알림을 만들 수 없습니다.');
        return;
      }
      downloadIcs(reminder);
      setNotice(
        `${resolved.model.name} 교체 알림(.ics)을 내려받았습니다 — 첫 교체 ${reminder.firstReplacementDate}, ${reminder.intervalDays}일마다 반복 · 3년 내 ${reminder.count}회`,
      );
    },
    [],
  );

  const startEdit = useCallback((item: ShelfItem) => {
    setEditing({ id: shelfItemId(item), usage: String(item.usage), purchaseDate: item.purchaseDate });
  }, []);

  const applyEdit = useCallback(() => {
    if (!editing) return;
    const usageNum = Number(editing.usage);
    if (!Number.isFinite(usageNum) || usageNum <= 0) {
      setNotice('사용량은 0보다 큰 숫자로 입력해 주세요.');
      return;
    }
    const ok = shelf.update(editing.id, {
      usage: usageNum,
      purchaseDate: isValidIsoDate(editing.purchaseDate) ? editing.purchaseDate : kstTodayIso(),
    });
    setNotice(ok ? '선반 항목을 수정했습니다.' : '수정 내용을 저장하지 못했습니다.');
    setEditing(null);
  }, [editing, shelf]);

  const removeItem = useCallback(
    (item: ShelfItem) => {
      const resolved = resolveCategoryModel(item.categoryKey, item.modelId);
      const ok = shelf.remove(shelfItemId(item));
      setNotice(
        ok ? `「${resolved?.model.name ?? '항목'}」${eulReulFor(resolved?.model.name ?? '항목')} 선반에서 뺐습니다.` : '삭제하지 못했습니다.',
      );
      if (editing && editing.id === shelfItemId(item)) setEditing(null);
    },
    [shelf, editing],
  );

  const shareShelf = useCallback(async () => {
    const token = encodeShelf(items);
    const url = `${window.location.origin}/?shelf=${token}#shelf`;
    const ok = await copyText(url);
    setCopied(ok);
    setNotice(
      ok
        ? '선반 공유 링크를 복사했습니다. 다른 브라우저에서 열면 이 선반이 그대로 복원됩니다.'
        : '링크를 복사하지 못했습니다. 브라우저 주소 표시줄 권한을 확인해 주세요.',
    );
    window.setTimeout(() => setCopied(false), 2200);
  }, [items]);

  return (
    <section className="section shelf-section" id="shelf" aria-labelledby="shelf-title">
      <div className="section-head">
        <h2 className="section-title" id="shelf-title">
          내 선반 <span className="shelf-count" aria-label={`저장한 가전 ${items.length}개`}>{shelf.ready ? items.length : '·'}</span>
        </h2>
        <p className="section-lede">
          저장한 가전의 <strong>오늘 기준 누적 소모품비</strong>, <strong>다음 교체일 D-day</strong>,{' '}
          <strong>3년 만료 잔여일</strong>을 한 화면에서 봅니다. 구매일과 사용량을 바꾸면 즉시 다시 계산합니다. 저장은 이
          브라우저(localStorage)에만 남고, 서버로 보내지 않습니다.
        </p>
        {nextWeekStart ? (
          <p className="shelf-weekly-note">
            GenRank 주간 순위는 매주 일요일 새 측정 주가 열릴 때 갱신됩니다 — 다음 측정 {shortDate(nextWeekStart)}. 순위가 바뀌면
            아래 각 모델의 ‘GenRank 주간’ 줄과 역전 시점이 새 순위로 다시 표시됩니다.
          </p>
        ) : null}
      </div>

      {shelf.storageError ? (
        <p className="notice-line shelf-notice" role="status">
          브라우저 저장 공간을 쓸 수 없어 선반을 저장하지 못했습니다(시크릿 모드·저장 공간 부족 등).
        </p>
      ) : null}
      {notice ? (
        <p className="notice-line shelf-notice" role="status">
          {notice}
        </p>
      ) : null}

      {!shelf.ready ? (
        <p className="shelf-loading" aria-live="polite">
          내 선반을 불러오는 중…
        </p>
      ) : items.length === 0 ? (
        <div className="shelf-empty">
          <p className="shelf-empty-title">아직 담은 가전이 없습니다.</p>
          <p className="shelf-empty-desc">
            위 영수증의 <strong>내 선반에 담기</strong>를 누르면 지금 계산 중인 모델·사용량·구매일(오늘)이 여기에 담깁니다.
            또는 예시 프리셋으로 바로 시작해 보세요.
          </p>
          <div className="shelf-presets" role="group" aria-label="예시 프리셋으로 선반 시작">
            {SHELF_PRESETS.map((preset, i) => (
              <button
                key={`${preset.categoryKey}-${preset.modelId}`}
                type="button"
                className="shelf-preset"
                onClick={() => addPreset(i)}
              >
                <span className="shelf-preset-plus" aria-hidden="true">
                  +
                </span>
                <span>{preset.label}</span>
              </button>
            ))}
          </div>
          <p className="shelf-empty-hint">예시 프리셋은 각 카테고리 기본 사용량으로 담깁니다 — 담은 뒤 사용량·구매일을 고칠 수 있습니다.</p>
        </div>
      ) : (
        <>
          <div className="shelf-toolbar">
            <button type="button" className="btn-outline btn-sm" onClick={shareShelf}>
              {copied ? '공유 링크 복사됨 ✓' : '선반 공유 링크 복사'}
            </button>
            <span className="shelf-toolbar-hint">링크를 카카오톡·슬랙에 붙여 다른 기기에서도 같은 선반을 복원합니다.</span>
          </div>
          <ul className="shelf-list">
            {statuses.map(({ item, status }) => {
              const resolved = resolveCategoryModel(item.categoryKey, item.modelId);
              const link = getPurchaseLink(item.modelId);
              const id = shelfItemId(item);
              const isEditing = editing?.id === id;
              const weeklyCat = weekly?.[item.categoryKey] ?? null;
              const weeklyRow = weeklyCat && resolved ? findRankingForModel(resolved.model, weeklyCat.rankings) : null;
              const weeklyText = weeklyCat
                ? weeklyRow
                  ? `GenRank 주간 ${weeklyCat.weekLabel} · ${weeklyRow.rank}위 — ${movementLabel(weeklyRow.previousRank, weeklyRow.rank)}`
                  : weeklyCat.rankings.length > 0
                    ? `GenRank 주간 ${weeklyCat.weekLabel} · 종합 30위 밖(매칭 없음)`
                    : null
                : null;
              const revMoment = resolved
                ? computeReversal(
                    resolved.category.models.map((m) => quoteModel(m, item.usage, resolved.period, HORIZON_YEARS)),
                    item.modelId,
                    item.usage,
                    resolved.period,
                    HORIZON_YEARS,
                  )
                : null;
              const revLine = revMoment ? reversalText(revMoment).line : null;
              return (
                <li key={id} className="shelf-item">
                  <div className="shelf-item-head">
                    <div className="shelf-item-title">
                      <span className="shelf-cat-chip">{status?.tabLabel ?? resolved?.category.label ?? '가전'}</span>
                      <h3>{status?.modelName ?? resolved?.model.name ?? item.modelId}</h3>
                    </div>
                    <div className="shelf-item-links">
                      <Link href={`/?cat=${item.categoryKey}&model=${item.modelId}&usage=${item.usage}#top`} className="shelf-link">
                        영수증 보기 →
                      </Link>
                    </div>
                  </div>

                  <dl className="shelf-stats">
                    <div>
                      <dt>오늘 기준 누적 소모품비</dt>
                      <dd className="shelf-stat-strong">{status ? formatWon(status.spentToDate) : '—'}</dd>
                      <dd className="shelf-stat-sub">
                        {status && status.valid
                          ? `${status.completedPurchases}회 교체 · 구매 후 ${formatInt(status.daysElapsed)}일`
                          : (status?.reason ?? '계산 대기')}
                      </dd>
                    </div>
                    <div>
                      <dt>다음 교체일</dt>
                      <dd className="shelf-stat-strong">
                        {status && status.valid ? `D-${formatInt(status.nextReplacementInDays)}` : '—'}
                      </dd>
                      <dd className="shelf-stat-sub">
                        {status && status.valid
                          ? `${shortDate(status.nextReplacementDate)} · ${status.model.consumableName ?? '소모품'}`
                          : '—'}
                      </dd>
                    </div>
                    <div>
                      <dt>3년 만료 잔여일</dt>
                      <dd className="shelf-stat-strong">
                        {status ? (status.expired ? '만료' : `${formatInt(status.daysLeftIn3y)}일`) : '—'}
                      </dd>
                      <dd className="shelf-stat-sub">
                        {status ? `${shortDate(status.expiryDate)}까지 · 3년 내 교체 ${formatInt(status.replacementsIn3y)}회` : '—'}
                      </dd>
                    </div>
                  </dl>

                  {status ? (
                    <p className="shelf-formula">
                      {status.usageLabel} {formatInt(status.usage)}
                      {status.unit} ({periodLabel(status.period)}) · 구매일 {shortDate(item.purchaseDate)} · 교체 주기 약{' '}
                      {formatInt(Math.round(status.cycleDays))}일 · 1회 분량 {formatInt(status.model.consumableYield ?? 0)}
                      {status.model.consumableUnit ?? status.unit}
                    </p>
                  ) : null}

                  {weeklyText || revLine ? (
                    <p className="shelf-weekly">
                      {weeklyText ? <span>{weeklyText}</span> : null}
                      {weeklyText && revLine ? <span className="shelf-weekly-sep"> · </span> : null}
                      {revLine ? <span>역전 시점 — {revLine}</span> : null}
                    </p>
                  ) : null}

                  {isEditing ? (
                    <div className="shelf-edit">
                      <label>
                        <span>구매일</span>
                        <input
                          type="date"
                          value={editing.purchaseDate}
                          max={today ?? undefined}
                          onChange={(e) => setEditing({ ...editing, purchaseDate: e.target.value })}
                        />
                      </label>
                      <label>
                        <span>
                          {status?.usageLabel ?? '사용량'} ({status?.unit ?? ''} / {periodLabel(status?.period ?? 'month')})
                        </span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={resolved?.category.usageMin ?? 1}
                          max={resolved?.category.usageMax ?? 999}
                          step={resolved?.category.usageStep ?? 1}
                          value={editing.usage}
                          onChange={(e) => setEditing({ ...editing, usage: e.target.value })}
                        />
                      </label>
                      <div className="shelf-edit-actions">
                        <button type="button" className="btn-ink btn-sm" onClick={applyEdit}>
                          저장
                        </button>
                        <button type="button" className="btn-outline btn-sm" onClick={() => setEditing(null)}>
                          취소
                        </button>
                      </div>
                    </div>
                  ) : null}

                  <div className="shelf-actions">
                    <button type="button" className="btn-outline btn-sm" onClick={() => downloadIcsFor(item)}>
                      교체 알림 .ics
                    </button>
                    {link ? (
                      <a className="btn-outline btn-sm" href={link.url} target="_blank" rel="noopener noreferrer">
                        {link.linkLabel} <span aria-hidden="true">↗</span>
                      </a>
                    ) : (
                      <span className="shelf-no-link">공식몰 URL 확인 중</span>
                    )}
                    {!isEditing ? (
                      <button type="button" className="btn-linklike" onClick={() => startEdit(item)}>
                        수정
                      </button>
                    ) : null}
                    <button type="button" className="btn-linklike btn-danger" onClick={() => removeItem(item)}>
                      삭제
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          {imported ? (
            <p className="shelf-imported-note">
              가져온 선반 항목은 공유 시각 기준입니다 · 불러온 시각 {formatKstTime(new Date().toISOString())} KST
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
