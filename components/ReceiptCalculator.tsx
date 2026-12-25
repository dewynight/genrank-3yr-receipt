'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';

import { BepPanel } from '@/components/BepPanel';
import { CategoryIcon } from '@/components/CategoryIcon';
import { FlipCard } from '@/components/FlipCard';
import { LinkifiedText } from '@/components/LinkifiedText';
import { ReceiptPaper } from '@/components/ReceiptPaper';
import { ShareModal } from '@/components/ShareModal';
import { useShelf } from '@/components/useShelf';
import { periodLabel } from '@/lib/calc';
import { quoteCategory } from '@/lib/calc';
import type { CategoryConfig } from '@/lib/categories';
import { PRICE_BASIS_LABEL } from '@/lib/copy';
import type { CategoryView } from '@/lib/data';
import { formatKstDateTime, formatKstTime, kstTodayIso } from '@/lib/dates';
import { formatInt, formatScore, formatWon } from '@/lib/format';
import { computeGapForCategory, formatGapSigned, receiptGapMetricsFor } from '@/lib/gapIndex';
import { buildReplacementIcs, downloadIcs } from '@/lib/ics';
import { normalizeName, rankEntityNote } from '@/lib/match';
import { getPurchaseLink } from '@/lib/purchase-links';
import { computeShelfStatus, shelfItemId } from '@/lib/shelf';
import { buildReceiptSummary } from '@/lib/receipt-text';
import type { ConsumablesCategory } from '@/lib/types';
import {
  buildOgReceiptUrl,
  buildReceiptQuery,
  resolveModelId,
  resolveUsage,
  usagePresets,
} from '@/lib/ui-state';

/** Model ids behind the two sides of the GenRank cross-check card (curated matches, including unquoted or invalid ones). */
function flipSideModelIds(
  view: CategoryView | null,
  category: ConsumablesCategory,
  matches: Record<string, string>,
): Set<string> {
  const ids = new Set<string>();
  if (!view) return ids;
  if (view.overallQuote) ids.add(view.overallQuote.modelId);
  if (view.valueQuote) ids.add(view.valueQuote.modelId);
  for (const side of [view.overallTop, view.valueTop]) {
    if (!side) continue;
    const model =
      category.models.find((m) => matches[m.id] === side.slug) ??
      category.models.find((m) => Boolean(m.note && side.name && m.note.includes(side.name)));
    if (model) ids.add(model.id);
  }
  return ids;
}

export interface CategoryBundle {
  config: CategoryConfig;
  consumables: ConsumablesCategory;
  view: CategoryView | null;
  matches: Record<string, string>;
}

export interface ReceiptCalculatorProps {
  tabs: { key: string; tabLabel: string }[];
  bundles: Record<string, CategoryBundle>;
  initialCategoryKey: string;
  initialModelId: string | null;
  initialUsage: number | null;
  horizonYears: number;
  datasetPlaceholder: boolean;
  issuedOn: string;
  mode: 'home' | 'category';
}

export function ReceiptCalculator({
  tabs,
  bundles,
  initialCategoryKey,
  initialModelId,
  initialUsage,
  horizonYears,
  datasetPlaceholder,
  issuedOn,
  mode,
}: ReceiptCalculatorProps) {
  const [catKey, setCatKey] = useState(initialCategoryKey);
  const [viewMap, setViewMap] = useState<Record<string, CategoryView | null>>(() => {
    const map: Record<string, CategoryView | null> = {};
    for (const [key, bundle] of Object.entries(bundles)) {
      if (bundle.view) map[key] = bundle.view;
    }
    return map;
  });
  // Home reads ?cat&model&usage on the server, so its initial values are pinned right away.
  // Category pages are static (ISR), so the deep-link query is read once on mount below instead.
  const [modelChoice, setModelChoice] = useState<Record<string, string>>(() =>
    mode === 'home' && initialModelId ? { [initialCategoryKey]: initialModelId } : {},
  );
  const [usageChoice, setUsageChoice] = useState<Record<string, number>>(() =>
    mode === 'home' && initialUsage !== null && initialUsage !== undefined
      ? { [initialCategoryKey]: initialUsage }
      : {},
  );
  const [loadingCat, setLoadingCat] = useState<string | null>(null);
  const [slowCat, setSlowCat] = useState<string | null>(null);
  const [docOnlyMap, setDocOnlyMap] = useState<Record<string, boolean>>({});
  const [shareOpen, setShareOpen] = useState(false);
  const [shareData, setShareData] = useState<{ url: string; summary: string; ogUrl: string } | null>(null);
  const [deepLinkReady, setDeepLinkReady] = useState(mode !== 'category');
  const shelf = useShelf();
  const [todayIso, setTodayIso] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<Record<string, string>>({});
  const [receiptNotice, setReceiptNotice] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  // Today's KST date is resolved on the client after mount (keeps SSR output stable).
  useEffect(() => {
    setTodayIso(kstTodayIso());
  }, []);

  const bundle = bundles[catKey] ?? bundles[initialCategoryKey];
  const { config, consumables: category, matches } = bundle;
  const view = viewMap[catKey] ?? null;
  const period = category.usagePeriod ?? config.period;

  const usage = usageChoice[catKey] ?? resolveUsage(category, null);
  const modelId = resolveModelId(category, view, matches, modelChoice[catKey] ?? null);

  const quotesInfo = useMemo(
    () => quoteCategory(category, usage, period, horizonYears),
    [category, usage, period, horizonYears],
  );
  const docOnlyAvailable =
    Boolean(config.docOnlyLabel) && quotesInfo.quotes.some((q) => q.model.type === '포토프린터');
  const docOnlyActive = docOnlyAvailable && Boolean(docOnlyMap[catKey]);
  const visibleQuotes = useMemo(
    () => (docOnlyActive ? quotesInfo.quotes.filter((q) => q.model.type !== '포토프린터') : quotesInfo.quotes),
    [quotesInfo.quotes, docOnlyActive],
  );
  const visibleValid = useMemo(
    () =>
      visibleQuotes
        .filter((q) => q.valid && Number.isFinite(q.total))
        .slice()
        .sort((a, b) => a.total - b.total),
    [visibleQuotes],
  );
  const searchTerm = (searchQuery[catKey] ?? '').trim();
  const listedQuotes = useMemo(() => {
    if (!searchTerm) return visibleQuotes;
    const term = normalizeName(searchTerm);
    const raw = searchTerm.toLowerCase();
    return visibleQuotes.filter(
      (q) =>
        normalizeName(q.model.name).includes(term) ||
        q.model.brand.toLowerCase().includes(raw) ||
        (q.model.type ?? '').toLowerCase().includes(raw),
    );
  }, [visibleQuotes, searchTerm]);
  const visibleCheapest = visibleValid[0] ?? null;
  const selectedQuote =
    visibleQuotes.find((q) => q.model.id === modelId) ??
    visibleCheapest ??
    visibleQuotes[0] ??
    quotesInfo.quotes[0] ??
    null;

  const rankBySlug = useMemo(() => {
    const map = new Map<string, NonNullable<CategoryView['rankings']>[number]>();
    if (view) for (const row of view.rankings) map.set(row.slug, row);
    return map;
  }, [view]);

  // Lazily load another category's GenRank view when switching tabs on the home page.
  // Slow response → skeleton after 3.5s, hard timeout after 8s → fallback error card with retry
  // (the price / 3-year receipt side keeps working with local data).
  useEffect(() => {
    if (viewMap[catKey] !== undefined) return;
    let cancelled = false;
    setLoadingCat(catKey);
    setSlowCat(null);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8000);
    const slowId = window.setTimeout(() => {
      if (!cancelled) setSlowCat(catKey);
    }, 3500);
    fetch(`/api/category/${encodeURIComponent(catKey)}`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { view?: CategoryView } | null) => {
        if (cancelled) return;
        setViewMap((prev) => ({ ...prev, [catKey]: data?.view ?? null }));
      })
      .catch(() => {
        if (!cancelled) setViewMap((prev) => ({ ...prev, [catKey]: null }));
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
        window.clearTimeout(slowId);
        if (!cancelled) {
          setLoadingCat(null);
          setSlowCat(null);
        }
      });
    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
      window.clearTimeout(slowId);
      controller.abort();
    };
  }, [catKey, viewMap, reloadToken]);

  const retryView = useCallback(() => {
    setViewMap((prev) => {
      if (prev[catKey] !== null) return prev;
      const next = { ...prev };
      delete next[catKey];
      return next;
    });
    setReloadToken((t) => t + 1);
  }, [catKey]);

  // Static category pages read ?model=…&usage=… on the client so deep links keep working with ISR.
  useEffect(() => {
    if (mode !== 'category') return;
    const params = new URLSearchParams(window.location.search);
    const requestedModel = params.get('model');
    const requestedUsage = params.get('usage');
    if (requestedModel) {
      setModelChoice((prev) => (prev[initialCategoryKey] ? prev : { ...prev, [initialCategoryKey]: requestedModel }));
    }
    if (requestedUsage) {
      const category = bundles[initialCategoryKey]?.consumables;
      if (category) {
        setUsageChoice((prev) =>
          prev[initialCategoryKey] !== undefined
            ? prev
            : { ...prev, [initialCategoryKey]: resolveUsage(category, requestedUsage) },
        );
      }
    }
    setDeepLinkReady(true);
    // Only on mount: deep-link params are read once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Keep the reproduction URL in sync without a navigation. Other params (e.g. `shelf`) are kept.
  useEffect(() => {
    if (!deepLinkReady || !modelId) return;
    const params = new URLSearchParams(window.location.search);
    params.delete('cat');
    params.delete('model');
    params.delete('usage');
    const query = new URLSearchParams(buildReceiptQuery(catKey, modelId, usage, mode === 'home'));
    for (const [k, v] of query.entries()) params.set(k, v);
    const qs = params.toString();
    const next = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
    window.history.replaceState(null, '', next);
  }, [catKey, modelId, usage, mode, deepLinkReady]);

  // AI-Cost Gap rows for the currently visible (doc-only filtered) models at the current usage.
  const gapSummary = useMemo(() => {
    if (!view) return null;
    return computeGapForCategory({
      config,
      category: { ...category, models: visibleQuotes.map((q) => q.model) },
      rankings: view.rankings,
      usage,
      period,
      years: horizonYears,
      meta: {
        weekLabel: view.weekLabel,
        weekStart: view.weekStart,
        source: view.rankingsSource,
        partialDegraded: view.partialDegraded,
        fetchedAt: view.fetchedAt,
        nextRefreshAt: view.nextRefreshAt,
      },
    });
  }, [view, config, category, visibleQuotes, usage, period, horizonYears]);
  const gapByModel = useMemo(() => {
    const map = new Map<string, NonNullable<typeof gapSummary>['rows'][number]>();
    if (gapSummary) for (const row of gapSummary.rows) map.set(row.modelId, row);
    return map;
  }, [gapSummary]);

  // v5 primary metrics printed on the receipt itself (AI 착각 지수 · 점수당 비용 · 절감액).
  const receiptGapMetrics = useMemo(
    () => (gapSummary ? receiptGapMetricsFor(gapSummary, selectedQuote?.model.id ?? '') : null),
    [gapSummary, selectedQuote?.model.id],
  );

  const setModel = useCallback(
    (id: string) => {
      setModelChoice((prev) => ({ ...prev, [catKey]: id }));
    },
    [catKey],
  );

  const setUsage = useCallback(
    (value: number) => {
      setUsageChoice((prev) => ({ ...prev, [catKey]: value }));
    },
    [catKey],
  );

  const toggleDocOnly = useCallback(() => {
    const next = !docOnlyMap[catKey];
    setDocOnlyMap((prev) => ({ ...prev, [catKey]: next }));
    if (next && selectedQuote && selectedQuote.model.type === '포토프린터') {
      const docModels = quotesInfo.quotes
        .filter((q) => q.model.type !== '포토프린터' && q.valid && Number.isFinite(q.total))
        .slice()
        .sort((a, b) => a.total - b.total);
      if (docModels[0]) setModel(docModels[0].model.id);
    }
  }, [docOnlyMap, catKey, selectedQuote, quotesInfo.quotes, setModel]);

  const switchCategory = useCallback((key: string) => {
    setCatKey(key);
    setReceiptNotice(null);
  }, []);

  const openShare = useCallback(() => {
    if (!selectedQuote) return;
    const query = buildReceiptQuery(catKey, selectedQuote.model.id, usage, mode === 'home');
    const url = `${window.location.origin}${window.location.pathname}?${query}`;
    const summary = buildReceiptSummary({ config, category, quote: selectedQuote, usage, view });
    const ogUrl = buildOgReceiptUrl(catKey, selectedQuote.model.id, usage);
    setShareData({ url, summary, ogUrl });
    setShareOpen(true);
  }, [catKey, selectedQuote, usage, mode, config, category, view]);

  const closeShare = useCallback(() => setShareOpen(false), []);

  if (!selectedQuote) {
    return (
      <div className="empty-state workspace-empty">
        <p>
          <strong>이 카테고리의 가격 데이터가 아직 준비되지 않았습니다.</strong>
        </p>
        <p>다른 카테고리 탭을 선택하거나 잠시 후 다시 확인해 주세요.</p>
      </div>
    );
  }

  const unit = category.usageUnit ?? '';
  const viewLoadFailed = viewMap[catKey] === null && loadingCat !== catKey;
  const shelfKey = shelfItemId({ categoryKey: catKey, modelId: selectedQuote.model.id });
  const shelfEntry = shelf.items ? (shelf.items.find((i) => shelfItemId(i) === shelfKey) ?? null) : null;
  const shelfStatus = shelfEntry && todayIso ? computeShelfStatus(shelfEntry, todayIso) : null;
  const purchaseLink = getPurchaseLink(selectedQuote.model.id);
  const localToday = todayIso ?? kstTodayIso();

  const handleSaveShelf = () => {
    const purchaseDate = shelfEntry?.purchaseDate ?? localToday;
    const wasSaved = Boolean(shelfEntry);
    const ok = shelf.save({
      categoryKey: catKey,
      modelId: selectedQuote.model.id,
      usage,
      purchaseDate,
    });
    setReceiptNotice(
      ok
        ? wasSaved
          ? `「${selectedQuote.model.name}」의 사용량·구매일을 선반에 반영했습니다.`
          : `「${selectedQuote.model.name}」을(를) 내 선반에 담았습니다. 구매일 ${purchaseDate}.`
        : '브라우저 저장 공간을 쓸 수 없어 선반에 저장하지 못했습니다.',
    );
  };

  const handleIcs = () => {
    const reminder = buildReplacementIcs({
      model: selectedQuote.model,
      usage,
      period,
      purchaseDate: shelfEntry?.purchaseDate ?? localToday,
      categoryKey: catKey,
      categoryLabel: category.label,
      usageLabel: category.usageLabel,
      unit,
      origin: window.location.origin,
    });
    if (!reminder) {
      setReceiptNotice('이 모델은 소모품 가격·수명이 확인되지 않아 교체 알림(.ics)을 만들 수 없습니다.');
      return;
    }
    downloadIcs(reminder);
    setReceiptNotice(
      `교체 알림(.ics)을 내려받았습니다 — 첫 교체 ${reminder.firstReplacementDate} · ${reminder.intervalDays}일마다 반복 · 3년 내 ${reminder.count}회`,
    );
  };

  const updateShelfPurchaseDate = (value: string) => {
    if (!shelfEntry) return;
    shelf.update(shelfKey, { purchaseDate: value });
  };
  const presets = usagePresets(category);
  const step = category.usageStep ?? 1;
  const cheapest = visibleCheapest;
  const selectedRankRow = matches[selectedQuote.model.id]
    ? rankBySlug.get(matches[selectedQuote.model.id])
    : undefined;
  const selectedRankNote = selectedRankRow
    ? rankEntityNote(selectedRankRow.name, selectedQuote.model.genrankName ?? selectedQuote.model.name)
    : null;
  const selectedRankLabel = selectedRankRow
    ? `종합 ${selectedRankRow.rank}위 · ${formatScore(selectedRankRow.score)}점${selectedRankNote ? ` (${selectedRankNote})` : ''}`
    : matches[selectedQuote.model.id] && view
      ? '종합 30위 밖'
      : null;
  const validCount = visibleValid.length;
  const positionRank = selectedQuote.valid
    ? visibleValid.findIndex((q) => q.model.id === selectedQuote.model.id) + 1
    : 0;
  const receiptPosition =
    selectedQuote.valid && positionRank > 0 && validCount > 0
      ? { rank: positionRank, total: validCount }
      : null;
  const flipSides = flipSideModelIds(view, category, matches);
  const emphasizesDefaultNote = Boolean(view?.flipped) && !flipSides.has(selectedQuote.model.id);
  const docOnlyQuotes = quotesInfo.quotes.filter((q) => q.model.type !== '포토프린터');
  const docOnlyValid = docOnlyQuotes
    .filter((q) => q.valid && Number.isFinite(q.total))
    .slice()
    .sort((a, b) => a.total - b.total);
  const docOnlyCheapest = docOnlyValid[0] ?? null;
  const usageBasisBadge = config.fairnessNote && selectedQuote.model.type
    ? selectedQuote.model.type === '포토프린터'
      ? '엽서 1장=용지+잉크 기준'
      : '문서 1장=잉크/토너만(종이값 제외) 기준'
    : null;
  const flipBasisLabel = `${periodLabel(period)} ${formatInt(category.defaultUsage)}${unit} 기준`;

  return (
    <>
      <div className="workspace">
        <div className="ws-tabs cat-tabs" role="tablist" aria-label="카테고리 선택">
          {tabs.map((tab) => {
            const active = tab.key === catKey;
            const iconGlyph = (bundles[tab.key] ?? bundle).config.glyph;
            return mode === 'home' ? (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                className={`cat-tab ${active ? 'active' : ''}`}
                onClick={() => switchCategory(tab.key)}
              >
                <CategoryIcon glyph={iconGlyph} size={18} />
                <span>{tab.tabLabel}</span>
              </button>
            ) : (
              <Link
                key={tab.key}
                role="tab"
                aria-selected={active}
                className={`cat-tab ${active ? 'active' : ''}`}
                href={`/c/${tab.key}`}
              >
                <CategoryIcon glyph={iconGlyph} size={18} />
                <span>{tab.tabLabel}</span>
              </Link>
            );
          })}
        </div>

        <div className="ws-flip">
          <FlipCard config={config} view={view} loading={loadingCat === catKey} basisLabel={flipBasisLabel} />
          {view?.notice ? (
            <p className="notice-line" role="status">
              {view.notice}
            </p>
          ) : null}
          {viewLoadFailed ? (
            <div className="empty-state" role="alert">
              <p>
                <strong>GenRank 순위 데이터를 불러오지 못했습니다.</strong>
              </p>
              <p>
                응답이 없거나 8초 안에 오지 않아 GenRank 부분만 표시하지 못했습니다. 가격·소모품 3년 계산과 영수증은 그대로
                사용할 수 있습니다. 잠시 후 다시 시도해 보세요.
              </p>
              <button type="button" className="btn-paper btn-sm" onClick={retryView}>
                다시 시도
              </button>
            </div>
          ) : loadingCat === catKey ? (
            <div className="notice-line" role="status" aria-live="polite" aria-busy="true">
              <span>GenRank 순위를 불러오는 중… (보통 1~2초, 최대 8초 후 스냅샷·오류 안내로 전환)</span>
              <div className="gap-skeleton" aria-hidden="true">
                <span />
                <span />
                <span />
              </div>
              {slowCat === catKey ? (
                <p className="slow-hint">
                  응답이 평소보다 느립니다. 8초가 지나면 가격·영수증은 그대로 두고 GenRank 부분만 다시 시도 안내로 바뀝니다.
                </p>
              ) : null}
            </div>
          ) : null}
          {view ? (
            <p className="freshness-line" role="note">
              <span className={`fresh-dot ${view.rankingsSource === 'api' ? 'is-api' : 'is-snap'}`} aria-hidden="true" />
              {view.rankingsSource === 'api' ? 'GenRank API v2 응답' : 'GenRank 공개 페이지 스냅샷'} · 측정 주 {view.weekLabel} · v
              {view.methodologyVersion}
              {view.fetchedAt ? ` · API 캐시 갱신 ${formatKstDateTime(view.fetchedAt)}` : ` · 스냅샷 확인 ${view.capturedAt}`}
              {view.nextRefreshAt ? ` · 다음 갱신 예정 ${formatKstTime(view.nextRefreshAt)} KST` : ''} · 1시간(3600초) 캐시 후
              자동 갱신
            </p>
          ) : null}
        </div>

        <div className="ws-controls">
          <section className="panel usage-panel" aria-labelledby="usage-title">
            <div className="panel-head">
              <h2 className="panel-title" id="usage-title">
                사용량 가정
              </h2>
              <span className="panel-tag">
                {category.usageLabel} · {horizonYears}년 기준
              </span>
            </div>

            <div className="usage-readout">
              <span className="usage-value">
                {formatInt(usage)}
                <small>{unit}</small>
              </span>
              <span className="usage-per">
                {/(하루|월|년|연간|매일|일평균)/.test(category.usageLabel)
                  ? category.usageLabel
                  : `${periodLabel(period)} ${category.usageLabel}`}
              </span>
              {usageBasisBadge ? <span className="usage-basis-badge">{usageBasisBadge}</span> : null}
            </div>

            <input
              type="range"
              className="slider"
              min={category.usageMin}
              max={category.usageMax}
              step={step}
              value={usage}
              style={{ '--fill': `${((usage - category.usageMin) / Math.max(1, category.usageMax - category.usageMin)) * 100}%` } as CSSProperties}
              aria-label={`${category.usageLabel} (${unit})`}
              onChange={(event) => setUsage(Number(event.target.value))}
            />
            <div className="slider-ends" aria-hidden="true">
              <span>
                {formatInt(category.usageMin)}
                {unit}
              </span>
              <span>
                {formatInt(category.usageMax)}
                {unit}
              </span>
            </div>

            <div className="presets" role="group" aria-label="사용량 빠른 선택">
              {presets.map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`preset ${value === usage ? 'active' : ''}`}
                  aria-pressed={value === usage}
                  onClick={() => setUsage(value)}
                >
                  {formatInt(value)}
                  {unit}
                </button>
              ))}
            </div>

            {category.note ? <p className="panel-note">{category.note}</p> : null}

            {config.fairnessNote ? <p className="fairness-note">{config.fairnessNote}</p> : null}

            {docOnlyAvailable && config.docOnlyLabel ? (
              <div className="doc-only-row">
                <button
                  type="button"
                  className={`doc-only-toggle ${docOnlyActive ? 'active' : ''}`}
                  aria-pressed={docOnlyActive}
                  onClick={toggleDocOnly}
                >
                  {config.docOnlyLabel}
                </button>
                <span className="doc-only-hint">
                  {docOnlyActive
                    ? `포토프린터 제외 · ${docOnlyValid.length}종 비교 중${docOnlyCheapest ? ` · 최저 ${formatWon(docOnlyCheapest.total)} (${docOnlyCheapest.model.name})` : ''}`
                    : `포토프린터 제외 · ${docOnlyValid.length}종만 비교`}
                </span>
              </div>
            ) : null}
          </section>

          <section className="panel model-panel" aria-labelledby="model-title">
            <div className="panel-head">
              <h2 className="panel-title" id="model-title">
                비교할 모델
              </h2>
              <span className="panel-tag">
                {docOnlyActive ? '문서용 ' : ''}
                {validCount}개 계산 가능 · {formatInt(usage)}
                {unit} 가정
              </span>
            </div>

            <div className="model-search">
              <input
                type="search"
                className="model-search-input"
                value={searchQuery[catKey] ?? ''}
                onChange={(event) => setSearchQuery((prev) => ({ ...prev, [catKey]: event.target.value }))}
                placeholder="모델 이름·브랜드 검색 (예: 엡손, 캡슐)"
                aria-label="모델 검색"
              />
              {searchTerm ? (
                <button
                  type="button"
                  className="btn-linklike"
                  onClick={() => setSearchQuery((prev) => ({ ...prev, [catKey]: '' }))}
                >
                  검색 지우기
                </button>
              ) : null}
            </div>

            {listedQuotes.length === 0 ? (
              <div className="empty-state model-empty" role="status">
                <p>
                  <strong>‘{searchTerm}’와(과) 일치하는 모델이 없습니다.</strong>
                </p>
                <p>
                  {docOnlyActive
                    ? '문서용 잉크탱크·레이저만 보기 필터가 켜져 있습니다. 필터를 끄거나 다른 검색어를 입력해 보세요.'
                    : '다른 검색어를 입력하거나 검색을 지워 보세요.'}
                </p>
                <button
                  type="button"
                  className="btn-paper btn-sm"
                  onClick={() => setSearchQuery((prev) => ({ ...prev, [catKey]: '' }))}
                >
                  검색 지우기
                </button>
              </div>
            ) : null}

            <div className="model-list" role="radiogroup" aria-labelledby="model-title" hidden={listedQuotes.length === 0}>
              {listedQuotes.map((q) => {
                const selected = q.model.id === selectedQuote.model.id;
                const matchedSlug = matches[q.model.id];
                const rankRow = matchedSlug ? rankBySlug.get(matchedSlug) : undefined;
                const rankNote = rankRow ? rankEntityNote(rankRow.name, q.model.genrankName ?? q.model.name) : null;
                const delta = cheapest && q.valid ? q.total - cheapest.total : null;
                const isCheapest = Boolean(q.valid && cheapest && q.model.id === cheapest.model.id);
                const gapRow = gapByModel.get(q.model.id);
                return (
                  <button
                    key={q.model.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`model-row ${selected ? 'selected' : ''}`}
                    onClick={() => setModel(q.model.id)}
                    disabled={!q.valid}
                  >
                    <span className="model-radio" aria-hidden="true" />
                    <span className="model-main">
                      <span className="model-name">
                        {q.model.name}
                        {q.model.verified === false ? <em className="tag-demo">가격 미확인</em> : null}
                      </span>
                      <span className="model-meta">
                        {q.model.type ?? q.model.brand}
                        {' · '}
                        본체 {formatWon(q.bodyPrice)}
                        {view
                          ? rankRow
                            ? ` · GenRank ${rankRow.rank}위${rankNote ? `(${rankNote})` : ''}`
                            : matchedSlug
                              ? ' · GenRank 30위 밖'
                              : ''
                          : ''}
                        {gapRow && gapRow.matched
                          ? ` · 유지비 ${gapRow.costRank}위 · 괴리 ${formatGapSigned(gapRow.gap)}`
                          : gapRow
                            ? ` · 유지비 ${gapRow.costRank}위`
                            : ''}
                      </span>
                    </span>
                    <span className="model-figures">
                      <span className="model-total">{q.valid ? formatWon(q.total) : (q.invalidReason ?? '가격 확인 필요')}</span>
                      <span className="model-ratio">
                        {q.valid ? `본체의 ${q.ratio.toFixed(1)}배` : '3년 총액 계산에서 제외'}
                        {q.valid && delta !== null
                          ? isCheapest
                            ? ' · 3년 총액 최저'
                            : ` · 최저 +${formatInt(delta)}원`
                          : ''}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            {selectedQuote.model.note ? (
              <div className="model-current-note">
                <strong>안내</strong>
                <div>
                  <LinkifiedText text={selectedQuote.model.note} />
                  {selectedQuote.model.collectionNote ? (
                    <details className="inline-collection">
                      <summary>수집 기준 상세</summary>
                      <span>{selectedQuote.model.collectionNote}</span>
                    </details>
                  ) : null}
                </div>
              </div>
            ) : null}
            <p className="panel-note">
              모든 모델을 같은 사용량 가정으로 계산합니다. 가정을 바꾸면 3년 총액 순위가 바뀔 수 있습니다.
            </p>
          </section>

          <BepPanel
            config={config}
            category={category}
            usage={usage}
            period={period}
            quotes={visibleQuotes}
            horizonYears={horizonYears}
            todayIso={todayIso}
            docOnlyActive={docOnlyActive}
          />
        </div>

        <aside className="ws-receipt" id="receipt" aria-label="3년 영수증">
          <div className="receipt-stage">
            <ReceiptPaper
              config={config}
              category={category}
              quote={selectedQuote}
              usage={usage}
              issuedOn={issuedOn}
              placeholder={datasetPlaceholder}
              genrank={selectedRankLabel ? { label: selectedRankLabel } : null}
              position={receiptPosition}
              gapMetrics={receiptGapMetrics}
            />
          </div>

          <div className="receipt-actions">
            <button type="button" className="btn-share" onClick={openShare}>
              이 영수증 공유하기
            </button>
            <div className="receipt-action-row">
              <button
                type="button"
                className={`btn-shelf ${shelfEntry ? 'is-saved' : ''}`}
                onClick={handleSaveShelf}
                aria-pressed={Boolean(shelfEntry)}
              >
                {shelfEntry ? '내 선반에 저장됨 ✓' : '내 선반에 저장'}
              </button>
              <button type="button" className="btn-paper btn-sm" onClick={handleIcs}>
                교체 알림 .ics
              </button>
              {purchaseLink ? (
                <a className="btn-paper btn-sm btn-official" href={purchaseLink.url} target="_blank" rel="noopener noreferrer">
                  {purchaseLink.linkLabel} <span aria-hidden="true">↗</span>
                </a>
              ) : null}
            </div>
            {shelfEntry ? (
              <div className="shelf-mini" role="status">
                <label className="shelf-mini-date">
                  구매일
                  <input
                    type="date"
                    value={shelfEntry.purchaseDate}
                    max={localToday}
                    onChange={(event) => updateShelfPurchaseDate(event.target.value)}
                    aria-label="선반 구매일 변경"
                  />
                </label>
                {shelfStatus ? (
                  <span className="shelf-mini-stats">
                    오늘 누적 {formatWon(shelfStatus.spentToDate)} · 다음 교체 D-{formatInt(shelfStatus.nextReplacementInDays)} (
                    {shelfStatus.nextReplacementDate})
                  </span>
                ) : null}
                <Link href="/#shelf" className="shelf-mini-link">
                  내 선반에서 보기 →
                </Link>
              </div>
            ) : null}
            {receiptNotice ? (
              <p className="notice-line" role="status">
                {receiptNotice}
              </p>
            ) : null}
            {mode === 'home' ? (
              <Link className="btn-link" href={`/c/${catKey}`}>
                카테고리 상세 · 전체 모델 비교 →
              </Link>
            ) : (
              <a className="btn-link" href="#genrank">
                GenRank 순위·질문 자세히 ↓
              </a>
            )}
          </div>
          <p className="receipt-caption">
            {datasetPlaceholder
              ? '현재 가격은 예시(검증 대기) 값입니다. 공식 판매처 실측 데이터가 반영되면 자동으로 바뀝니다.'
              : `가격 수집일 ${issuedOn} · ${PRICE_BASIS_LABEL}, 쿠폰·할인 제외.`}
          </p>
          <p className={`receipt-default-note${emphasizesDefaultNote ? ' is-emphasis' : ''}`}>
            {emphasizesDefaultNote ? <span className="receipt-default-flag">역전 카드 좌/우 모델과 다름</span> : null}
            영수증 기본 선택은 본체 대비 3년 총액 배수가 가장 큰 모델입니다.
          </p>
        </aside>

        <div className="ws-sources">
          <details className="sources-panel">
            <summary>
              <span>가격 출처 · 계산 가정 자세히 보기</span>
              <span className="sources-count">{quotesInfo.quotes.length}개 모델</span>
            </summary>
            <ul className="source-list">
              {quotesInfo.quotes.map((q) => {
                const m = q.model;
                return (
                  <li key={m.id} className="source-item">
                    <div className="source-model">
                      {m.name}
                      {m.verified === false ? <em className="tag-demo">가격 미확인</em> : null}
                    </div>
                    <ul className="source-lines">
                      <li>
                        <strong>본체</strong> {formatWon(m.unitPrice)} · {m.priceBasis ?? PRICE_BASIS_LABEL} ·{' '}
                        {m.unitPriceSourceUrl ? (
                          <a href={m.unitPriceSourceUrl} target="_blank" rel="noopener noreferrer">
                            출처 원문 ↗
                          </a>
                        ) : (
                          '출처 URL 검증 대기'
                        )}{' '}
                        · 수집일 {m.checkedAt ?? issuedOn}
                      </li>
                      <li>
                        <strong>소모품</strong> {m.consumableName ?? '—'} {formatWon(m.consumablePrice)} /{' '}
                        {m.consumableYield ? `${formatInt(m.consumableYield)}${m.consumableUnit ?? unit}` : '—'} ·{' '}
                        {m.consumableSourceUrl ? (
                          <a href={m.consumableSourceUrl} target="_blank" rel="noopener noreferrer">
                            출처 원문 ↗
                          </a>
                        ) : (
                          '출처 URL 검증 대기'
                        )}{' '}
                        · 수집일 {m.checkedAt ?? issuedOn}
                      </li>
                      <li>
                        <strong>가정</strong> {m.assumption ?? '표준 사용량 가정'}
                      </li>
                      {m.note ? (
                        <li>
                          <strong>안내</strong> <LinkifiedText text={m.note} />
                        </li>
                      ) : null}
                      {m.collectionNote ? (
                        <li>
                          <strong>수집 기준</strong>{' '}
                          <details className="source-collection">
                            <summary>상세 보기</summary>
                            <span>{m.collectionNote}</span>
                          </details>
                        </li>
                      ) : null}
                      {m.verified === false ? (
                        <li>
                          <strong>제외</strong> {q.invalidReason ?? '가격 미확인'} — 3년 총액 계산에서 제외했습니다.
                        </li>
                      ) : null}
                    </ul>
                  </li>
                );
              })}
            </ul>
            <div className="source-formula">
              <p>
                <strong>계산식</strong> · 연 사용량 = {periodLabel(period)} {formatInt(usage)}
                {unit} × {period === 'day' ? '365일' : period === 'month' ? '12개월' : '1년'} × {horizonYears}년 · 3년 소모품
                구매 횟수 = ⌈연 사용량 × {horizonYears} ÷ 소모품 1회 분량⌉ · 3년 총액 = 본체 + 소모품 단가 × 구매 횟수
              </p>
              <p>
                연차별 금액은 누적 반올림으로 나눕니다(예: 1년차 ⌈1년분⌉, 2년차 ⌈2년분⌉−⌈1년분⌉). 모든 가격은{' '}
                {PRICE_BASIS_LABEL}이며 쿠폰·카드 할인·배송비는 제외했습니다. 실제 구매가와 사용 습관에 따라 달라집니다.
              </p>
            </div>
          </details>
        </div>

        <div className="mobile-bar" role="region" aria-label="빠른 실행">
          <div className="mobile-bar-figures">
            <span className="mobile-bar-label">3년 총액</span>
            <span className="mobile-bar-total">{selectedQuote.valid ? formatWon(selectedQuote.total) : '—'}</span>
            <span className="mobile-bar-ratio">
              {selectedQuote.valid ? `본체의 ${selectedQuote.ratio.toFixed(1)}배` : ''}
            </span>
            {shelfEntry && shelfStatus ? (
              <span className="mobile-bar-shelf">
                선반 · 누적 {formatWon(shelfStatus.spentToDate)} · D-{formatInt(shelfStatus.nextReplacementInDays)}
              </span>
            ) : null}
          </div>
          <div className="mobile-bar-actions">
            <button type="button" className={`mobile-bar-btn ${shelfEntry ? 'is-saved' : ''}`} onClick={handleSaveShelf}>
              {shelfEntry ? '선반 저장됨 ✓' : '선반 저장'}
            </button>
            <button type="button" className="mobile-bar-btn" onClick={handleIcs}>
              교체 알림 .ics
            </button>
            <button type="button" className="mobile-bar-share" onClick={openShare}>
              공유
            </button>
          </div>
        </div>
      </div>

      <ShareModal
        open={shareOpen}
        onClose={closeShare}
        url={shareData?.url ?? ''}
        summary={shareData?.summary ?? ''}
        ogUrl={shareData?.ogUrl ?? ''}
      />
    </>
  );
}
