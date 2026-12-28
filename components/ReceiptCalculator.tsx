'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';

import { BepPanel } from '@/components/BepPanel';
import { CategoryIcon } from '@/components/CategoryIcon';
import { FlipCard } from '@/components/FlipCard';
import { LinkifiedText } from '@/components/LinkifiedText';
import { PassbookExperience } from '@/components/PassbookExperience';
import { ReceiptPaper } from '@/components/ReceiptPaper';
import { ShareModal } from '@/components/ShareModal';
import { useShelf } from '@/components/useShelf';
import { periodLabel, quoteCategory } from '@/lib/calc';
import type { CategoryConfig } from '@/lib/categories';
import { PRICE_BASIS_LABEL } from '@/lib/copy';
import type { CategoryView } from '@/lib/data';
import { editionWeekLabel, formatKstDateTime, formatKstTime, kstTodayIso } from '@/lib/dates';
import { formatInt, formatScore, formatWon } from '@/lib/format';
import { computeGapForCategory, receiptGapMetricsFor } from '@/lib/gapIndex';
import { buildReplacementIcs, downloadIcs } from '@/lib/ics';
import { eulReulFor, gwaWaFor } from '@/lib/josa';
import { normalizeName, rankEntityNote } from '@/lib/match';
import { getPurchaseLink } from '@/lib/purchase-links';
import { computeReversal } from '@/lib/reversal';
import { computeShelfStatus, shelfItemId } from '@/lib/shelf';
import { buildReceiptSummary } from '@/lib/receipt-text';
import type { ResultsFactBundle } from '@/lib/resultsFacts';
import type { ConsumablesCategory } from '@/lib/types';
import { genrankEntityUrl } from '@/lib/urls';
import { summarizeWeekly } from '@/lib/weekly';
import {
  buildOgReceiptUrl,
  buildReceiptQuery,
  resolveModelId,
  resolveUsage,
} from '@/lib/ui-state';

async function copyLinkText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the legacy path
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
  /** v8 — honest counts from the 5th GenRank API endpoint `/questions/results` (home only). */
  facts?: ResultsFactBundle | null;
  /** Server-rendered blocks placed between the first screen and the model list (home: AI 1위 역전 목록). */
  children?: ReactNode;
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
  facts = null,
  children,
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
  const [icsDone, setIcsDone] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  // Today's KST date is resolved on the client after mount (keeps SSR output stable).
  useEffect(() => {
    setTodayIso(kstTodayIso());
  }, []);

  // Server-driven ?cat= navigation (e.g. clicking a model in the AI 1위 역전 목록) sends a new
  // initialCategoryKey prop without remounting this client component — follow it.
  useEffect(() => {
    setCatKey(initialCategoryKey);
    setReceiptNotice(null);
    setIcsDone(false);
  }, [initialCategoryKey]);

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
  // Simple ranked list: 3년 총액 오름차순, 계산 불가 모델은 맨 뒤.
  const orderedQuotes = useMemo(
    () => [...visibleValid, ...visibleQuotes.filter((q) => !(q.valid && Number.isFinite(q.total)))],
    [visibleValid, visibleQuotes],
  );
  const searchTerm = (searchQuery[catKey] ?? '').trim();
  const listedQuotes = useMemo(() => {
    if (!searchTerm) return orderedQuotes;
    const term = normalizeName(searchTerm);
    const raw = searchTerm.toLowerCase();
    return orderedQuotes.filter(
      (q) =>
        normalizeName(q.model.name).includes(term) ||
        q.model.brand.toLowerCase().includes(raw) ||
        (q.model.type ?? '').toLowerCase().includes(raw),
    );
  }, [orderedQuotes, searchTerm]);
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
  // Slow response → quiet hint after 3.5s, hard timeout after 8s → fallback error with retry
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
      const cat = bundles[initialCategoryKey]?.consumables;
      if (cat) {
        setUsageChoice((prev) =>
          prev[initialCategoryKey] !== undefined
            ? prev
            : { ...prev, [initialCategoryKey]: resolveUsage(cat, requestedUsage) },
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

  // v5 primary metrics printed on the receipt itself (AI 착각 지수 · 점수당 비용).
  const receiptGapMetrics = useMemo(
    () => (gapSummary ? receiptGapMetricsFor(gapSummary, selectedQuote?.model.id ?? '') : null),
    [gapSummary, selectedQuote?.model.id],
  );

  // v7 역전 시점 — 본체값 회수 · 실측 최선 대안과의 총액 역전 (continuous usage basis, live with the slider).
  const reversal = useMemo(
    () => computeReversal(visibleQuotes, selectedQuote?.model.id ?? null, usage, period, horizonYears),
    [visibleQuotes, selectedQuote?.model.id, usage, period, horizonYears],
  );

  // v7 주간 순위 변동 — only real rankings[].previous_rank / previous_week from the API (or honest baseline).
  const weekly = useMemo(() => {
    if (!view) return null;
    const matchedSlugs = gapSummary
      ? gapSummary.rows.map((r) => r.genrankSlug).filter((v): v is string => Boolean(v))
      : [];
    return summarizeWeekly({
      rankings: view.rankings.map((r) => ({ slug: r.slug, name: r.name, rank: r.rank, previousRank: r.previousRank })),
      weekLabel: view.weekLabel,
      weekStart: view.weekStart,
      previousWeekLabel: editionWeekLabel(view.previousWeek),
      source: view.rankingsSource,
      matchedSlugs,
    });
  }, [view, gapSummary]);

  const setModel = useCallback(
    (id: string) => {
      setModelChoice((prev) => ({ ...prev, [catKey]: id }));
      setIcsDone(false);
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
    setIcsDone(false);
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

  // v7 quiet share button — copies the current receipt URL (category · model · usage).
  const copyReceiptLink = useCallback(async () => {
    if (!selectedQuote) return;
    const query = buildReceiptQuery(catKey, selectedQuote.model.id, usage, mode === 'home');
    const url = `${window.location.origin}${window.location.pathname}?${query}`;
    const ok = await copyLinkText(url);
    if (ok) {
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2200);
    } else {
      setReceiptNotice('링크를 복사하지 못했습니다. 주소 표시줄의 URL을 복사해 주세요.');
    }
  }, [catKey, selectedQuote, usage, mode]);

  if (!selectedQuote) {
    return (
      <div className="empty-state">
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
          : `「${selectedQuote.model.name}」${eulReulFor(selectedQuote.model.name)} 내 선반에 담았습니다. 구매일 ${purchaseDate}.`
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
    setIcsDone(true);
    setReceiptNotice(
      `교체 알림(.ics)을 내려받았습니다 — 첫 교체 ${reminder.firstReplacementDate} · ${reminder.intervalDays}일마다 반복 · 3년 내 ${reminder.count}회`,
    );
  };

  const updateShelfPurchaseDate = (value: string) => {
    if (!shelfEntry) return;
    shelf.update(shelfKey, { purchaseDate: value });
  };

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
    selectedQuote.valid && positionRank > 0 && validCount > 0 ? { rank: positionRank, total: validCount } : null;

  // Hero big-number caption: AI rank → 3-year total rank (from the GenRank view when available).
  const heroGapRow = gapByModel.get(selectedQuote.model.id) ?? null;
  const heroRankNote =
    heroGapRow && heroGapRow.matched
      ? `AI ${heroGapRow.genrankRank}위 → 총액 ${heroGapRow.costRank}위`
      : receiptPosition
        ? `카테고리 3년 총액 ${receiptPosition.rank}위 (${receiptPosition.total}개 중)`
        : null;

  const usageLabelFull = /(하루|월|년|연간|매일|일평균)/.test(category.usageLabel)
    ? category.usageLabel
    : `${periodLabel(period)} ${category.usageLabel}`;

  return (
    <>
      {mode === 'home' ? (
        <PassbookExperience
          tabs={tabs}
          glyphs={Object.fromEntries(Object.entries(bundles).map(([k, b]) => [k, b.config.glyph]))}
          catKey={catKey}
          onSelectCategory={switchCategory}
          config={config}
          category={category}
          quote={selectedQuote}
          visibleQuotes={visibleQuotes}
          usage={usage}
          period={period}
          horizonYears={horizonYears}
          reversal={reversal}
          weekly={weekly}
          view={view}
          matches={matches}
          facts={facts}
          purchaseDate={shelfEntry?.purchaseDate ?? localToday}
        />
      ) : null}

      <section
        className={`hero studio-hero ${mode === 'category' ? 'is-category' : 'is-calc'}`}
        id={mode === 'home' ? 'calc' : 'top'}
      >
        <div className="hero-grid">
          <div className="hero-left">
            {mode === 'home' ? (
              <>
                <p className="hero-situation">
                  3년 영수증 계산표 · {view?.weekLabel ?? '—'} 측정 · {usageLabelFull} {formatInt(usage)}
                  {unit} 기준
                </p>
                <h2 className="hero-title calc-title">{selectedQuote.model.name} 3년 진짜 영수증</h2>
              </>
            ) : (
              <>
                <p className="hero-situation">
                  GenRank {view?.weekLabel ?? '—'} · {usageLabelFull} {formatInt(usage)}
                  {unit} · {horizonYears}년 총액
                </p>

                <div className="cat-tabs" role="tablist" aria-label="카테고리 선택">
                  {tabs.map((tab) => {
                    const active = tab.key === catKey;
                    const iconGlyph = (bundles[tab.key] ?? bundle).config.glyph;
                    return (
                      <Link
                        key={tab.key}
                        role="tab"
                        aria-selected={active}
                        className={`cat-tab ${active ? 'active' : ''}`}
                        href={`/c/${tab.key}`}
                      >
                        <CategoryIcon glyph={iconGlyph} size={16} />
                        <span>{tab.tabLabel}</span>
                      </Link>
                    );
                  })}
                </div>
              </>
            )}

            <div className="hero-model-line">
              <button
                type="button"
                className="hero-model-pick"
                onClick={() => {
                  const el = document.getElementById('models');
                  el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
              >
                {selectedQuote.model.name} <span aria-hidden="true">↓</span>
              </button>
              <span className="hero-model-basis">
                {usageLabelFull} {formatInt(usage)}
                {unit} 기준
              </span>
            </div>

            <p className="hero-figure">
              <span className="hero-figure-value">{selectedQuote.valid ? formatWon(selectedQuote.total) : '—'}</span>
              <span className="hero-figure-note">
                {selectedQuote.valid ? `본체의 ${selectedQuote.ratio.toFixed(1)}배` : '가격 확인 필요'}
                {heroRankNote ? ` · ${heroRankNote}` : ''}
              </span>
            </p>

            {weekly && weekly.headline ? (
              <p className="hero-weekly" role="status">
                {weekly.headline}
              </p>
            ) : null}

            <div className="hero-actions">
              <button
                type="button"
                className={`btn-primary ${shelfEntry ? 'is-saved' : ''}`}
                onClick={handleSaveShelf}
                aria-pressed={Boolean(shelfEntry)}
              >
                {shelfEntry ? '내 선반에 담김 ✓' : '내 선반에 담기'}
              </button>
              <button type="button" className="btn-outline" onClick={handleIcs}>
                {icsDone ? '.ics 받음 ✓' : '.ics 교체 알림'}
              </button>
            </div>

            <p className="hero-links">
              {purchaseLink ? (
                <a href={purchaseLink.url} target="_blank" rel="noopener noreferrer">
                  {purchaseLink.linkLabel} <span aria-hidden="true">↗</span>
                </a>
              ) : null}
              <button type="button" className="btn-linklike" onClick={copyReceiptLink}>
                {linkCopied ? '영수증 링크 복사됨 ✓' : '영수증 링크 복사'}
              </button>
              <button type="button" className="btn-linklike" onClick={openShare}>
                영수증 공유
              </button>
              {mode === 'home' ? (
                <Link href={`/c/${catKey}`}>카테고리 상세 →</Link>
              ) : (
                <a href="#genrank">GenRank 순위·질문 ↓</a>
              )}
            </p>

            {receiptNotice ? (
              <p className="notice-line hero-notice" role="status">
                {receiptNotice}
              </p>
            ) : null}

            {shelfEntry && shelfStatus ? (
              <p className="hero-shelf-status">
                선반 저장됨 · 오늘 누적 {formatWon(shelfStatus.spentToDate)} · 다음 교체 D-
                {formatInt(shelfStatus.nextReplacementInDays)} ({shelfStatus.nextReplacementDate}) ·{' '}
                <Link href="/#shelf">내 선반 보기 →</Link>
              </p>
            ) : null}

            {view?.notice ? (
              <p className="notice-line" role="status">
                {view.notice}
              </p>
            ) : null}

            {viewLoadFailed ? (
              <div className="hero-status is-error" role="alert">
                <p>GenRank 순위 데이터를 불러오지 못했습니다. 가격·3년 영수증 계산은 그대로 사용할 수 있습니다.</p>
                <button type="button" className="btn-text" onClick={retryView}>
                  다시 시도
                </button>
              </div>
            ) : loadingCat === catKey ? (
              <div className="hero-status" role="status" aria-live="polite" aria-busy="true">
                <p>GenRank 순위를 불러오는 중… (보통 1~2초, 최대 8초 후 스냅샷·오류 안내로 전환)</p>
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
          </div>

          <div className="hero-right" id="receipt" aria-label="3년 영수증">
            <ReceiptPaper
              config={config}
              category={category}
              quote={selectedQuote}
              usage={usage}
              issuedOn={issuedOn}
              placeholder={datasetPlaceholder}
              genrank={selectedRankLabel ? { label: selectedRankLabel } : null}
              genrankUrl={matches[selectedQuote.model.id] ? genrankEntityUrl(matches[selectedQuote.model.id]) : null}
              weekLabel={view?.weekLabel ?? null}
              position={receiptPosition}
              gapMetrics={receiptGapMetrics}
              reversal={reversal}
            />

            <div className="hero-usage">
              <div className="hero-usage-head">
                <label className="hero-usage-label" htmlFor="usage-slider">
                  {category.usageLabel} <span>— 움직이면 3년 총액이 다시 찍힙니다</span>
                </label>
                <span className="hero-usage-value">
                  {formatInt(usage)}
                  {unit}
                </span>
              </div>
              <input
                id="usage-slider"
                type="range"
                className="slider"
                min={category.usageMin}
                max={category.usageMax}
                step={step}
                value={usage}
                style={
                  {
                    '--fill': `${((usage - category.usageMin) / Math.max(1, category.usageMax - category.usageMin)) * 100}%`,
                  } as CSSProperties
                }
                aria-label={`${category.usageLabel} (${unit})`}
                aria-valuetext={`${formatInt(usage)}${unit}`}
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
            </div>

            <p className="hero-caption">
              {datasetPlaceholder
                ? '현재 가격은 예시(검증 대기) 값입니다.'
                : `가격 수집일 ${issuedOn} · ${PRICE_BASIS_LABEL}, 쿠폰·할인 제외.`}
            </p>

            {shelfEntry ? (
              <div className="hero-shelf-mini">
                <label className="hero-shelf-date">
                  구매일
                  <input
                    type="date"
                    value={shelfEntry.purchaseDate}
                    max={localToday}
                    onChange={(event) => updateShelfPurchaseDate(event.target.value)}
                    aria-label="선반 구매일 변경"
                  />
                </label>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {children}

      <section className="section models-section" id="models" aria-labelledby="models-title">
        <div className="section-head">
          <h2 className="section-title" id="models-title">
            {category.label} — 전체 모델 3년 영수증
          </h2>
          <p className="section-lede">
            행을 누르면 위 영수증이 그 모델로 바뀝니다. {validCount}개 계산 가능 · {formatInt(usage)}
            {unit} 가정. 가정을 바꾸면 순위가 달라질 수 있습니다.
          </p>
        </div>

        <div className="model-tools">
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
          {docOnlyAvailable && config.docOnlyLabel ? (
            <button
              type="button"
              className={`doc-only-toggle ${docOnlyActive ? 'active' : ''}`}
              aria-pressed={docOnlyActive}
              onClick={toggleDocOnly}
            >
              {config.docOnlyLabel}
            </button>
          ) : null}
        </div>

        {config.fairnessNote ? <p className="fairness-note">{config.fairnessNote}</p> : null}
        {category.note ? <p className="panel-note">{category.note}</p> : null}

        {listedQuotes.length === 0 ? (
          <div className="empty-state model-empty" role="status">
            <p>
              <strong>‘{searchTerm}’{gwaWaFor(searchTerm)} 일치하는 모델이 없습니다.</strong>
            </p>
            <p>
              {docOnlyActive
                ? '문서용 잉크탱크·레이저만 보기 필터가 켜져 있습니다. 필터를 끄거나 다른 검색어를 입력해 보세요.'
                : '다른 검색어를 입력하거나 검색을 지워 보세요.'}
            </p>
            <button
              type="button"
              className="btn-text"
              onClick={() => setSearchQuery((prev) => ({ ...prev, [catKey]: '' }))}
            >
              검색 지우기
            </button>
          </div>
        ) : (
          <ol className="model-list" role="radiogroup" aria-labelledby="models-title">
            {listedQuotes.map((q) => {
              const selected = q.model.id === selectedQuote.model.id;
              const matchedSlug = matches[q.model.id];
              const rankRow = matchedSlug ? rankBySlug.get(matchedSlug) : undefined;
              const rankNote = rankRow ? rankEntityNote(rankRow.name, q.model.genrankName ?? q.model.name) : null;
              const delta = cheapest && q.valid ? q.total - cheapest.total : null;
              const isCheapest = Boolean(q.valid && cheapest && q.model.id === cheapest.model.id);
              const gapRow = gapByModel.get(q.model.id);
              const rankNo = q.valid ? visibleValid.findIndex((v) => v.model.id === q.model.id) + 1 : 0;
              return (
                <li key={q.model.id} className="model-li">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`model-row ${selected ? 'selected' : ''}`}
                    onClick={() => setModel(q.model.id)}
                    disabled={!q.valid}
                  >
                    <span className="model-rank" aria-hidden="true">
                      {rankNo > 0 ? rankNo : '—'}
                    </span>
                    <span className="model-main">
                      <span className="model-name">
                        {q.model.name}
                        {q.model.verified === false ? <em className="tag-demo">가격 미확인</em> : null}
                      </span>
                      <span className="model-meta">
                        {q.model.type ?? q.model.brand} · 본체 {formatWon(q.bodyPrice)}
                        {view
                          ? rankRow
                            ? ` · GenRank ${rankRow.rank}위${rankNote ? `(${rankNote})` : ''}`
                            : matchedSlug
                              ? ' · GenRank 30위 밖'
                              : ''
                          : ''}
                        {gapRow && gapRow.matched
                          ? ` · AI ${gapRow.genrankRank}위 → 유지비 ${gapRow.costRank}위`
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
                </li>
              );
            })}
          </ol>
        )}

        {selectedQuote.model.note ? (
          <p className="model-note">
            <strong>안내</strong> <LinkifiedText text={selectedQuote.model.note} />
            {selectedQuote.model.collectionNote ? (
              <details className="inline-collection">
                <summary>수집 기준 상세</summary>
                <span>{selectedQuote.model.collectionNote}</span>
              </details>
            ) : null}
          </p>
        ) : null}
      </section>

      <section className="section folds" id="details" aria-label="자세히 보기">
        <details className="fold" id="crosscheck">
          <summary>GenRank 종합 1위 vs 유지비 질문 1위 — 질문을 바꾸면 1위가 달라진다</summary>
          <div className="fold-body">
            <FlipCard config={config} view={view} loading={loadingCat === catKey} basisLabel={`${periodLabel(period)} ${formatInt(category.defaultUsage)}${unit} 기준`} />
            {view ? (
              <p className="freshness-line">
                {view.rankingsSource === 'api' ? 'GenRank API v2 응답' : 'GenRank 공개 페이지 스냅샷'} · 측정 주 {view.weekLabel} ·
                v{view.methodologyVersion}
                {view.fetchedAt ? ` · API 캐시 갱신 ${formatKstDateTime(view.fetchedAt)}` : ` · 스냅샷 확인 ${view.capturedAt}`}
                {view.nextRefreshAt ? ` · 다음 갱신 예정 ${formatKstTime(view.nextRefreshAt)} KST` : ''} · 1시간(3600초) 캐시 후 자동 갱신
              </p>
            ) : null}
          </div>
        </details>

        <details className="fold" id="bep">
          <summary>손익분기 역전일 (BEP) — 싼 본체 vs 비싼 본체</summary>
          <div className="fold-body">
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
        </details>

        <details className="fold" id="sources">
          <summary>
            가격 출처 · 계산 가정 <span className="fold-count">{quotesInfo.quotes.length}개 모델</span>
          </summary>
          <div className="fold-body sources-body">
            {datasetPlaceholder ? (
              <p className="panel-note">현재 가격은 예시(검증 대기) 값입니다. 공식 판매처 실측 데이터가 반영되면 자동으로 바뀝니다.</p>
            ) : null}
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
          </div>
        </details>
      </section>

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
