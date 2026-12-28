'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';

import { CategoryIcon } from '@/components/CategoryIcon';
import { ResultsFactsBlock } from '@/components/ResultsFactsBlock';
import type { ModelQuote } from '@/lib/calc';
import type { CategoryConfig, CategoryGlyph } from '@/lib/categories';
import { PRICE_BASIS_LABEL } from '@/lib/copy';
import type { CategoryView } from '@/lib/data';
import { addDays } from '@/lib/dates';
import { formatInt, formatWon } from '@/lib/format';
import { buildReversalIcs, downloadIcs } from '@/lib/ics';
import { eulReulFor, igaFor } from '@/lib/josa';
import { buildPassbookPlan, monthLabel, withdrawalNoun, type PassbookMonth } from '@/lib/passbook';
import type { ResultsFactBundle } from '@/lib/resultsFacts';
import type { ReversalMoment } from '@/lib/reversal';
import type { ConsumablesCategory, UsagePeriod } from '@/lib/types';
import { genrankQuestionUrl } from '@/lib/urls';
import type { WeeklySummary } from '@/lib/weekly';

type Phase = 'idle' | 'playing' | 'paused' | 'done';
type Speed = 1 | 2 | 4;

export interface PassbookExperienceProps {
  tabs: { key: string; tabLabel: string }[];
  glyphs?: Record<string, CategoryGlyph>;
  catKey: string;
  onSelectCategory: (key: string) => void;
  config: CategoryConfig;
  category: ConsumablesCategory;
  quote: ModelQuote;
  visibleQuotes: ModelQuote[];
  usage: number;
  period: UsagePeriod;
  horizonYears: number;
  reversal: ReversalMoment | null;
  weekly: WeeklySummary | null;
  view: CategoryView | null;
  matches: Record<string, string>;
  facts: ResultsFactBundle | null;
  /** YYYY-MM-DD — today (or the shelf purchase date). */
  purchaseDate: string;
}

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

function shortAltName(name: string | null | undefined): string {
  if (!name) return '3년 총액 최저 대안';
  return name.replace(/\s*\([^)]*\)\s*$/, '').trim() || name;
}

/**
 * v8 — 「3년 뒤 내 통장에 찍힌 자동이체 문자」 1탭 체험.
 *
 * Before the tap: one lock-screen style SMS banner and one big button [내 통장 돌려보기].
 * After the tap: month 1 → 36 withdrawal notifications stack up one by one (탁·탁·탁), and at the
 * reversal month the notification turns red with a 「역전 ✓」 stamp. Controls: pause/resume,
 * speed 1×/2×/4×, skip to reversal month, skip to end, replay, sound toggle (Web Audio tick) and
 * vibration toggle (navigator.vibrate). A visible caption (aria-live) mirrors every step so it
 * works 100% without sound.
 */
export function PassbookExperience({
  tabs,
  glyphs,
  catKey,
  onSelectCategory,
  config,
  category,
  quote,
  visibleQuotes,
  usage,
  period,
  horizonYears,
  reversal,
  weekly,
  view,
  matches,
  facts,
  purchaseDate,
}: PassbookExperienceProps) {
  const plan = useMemo(
    () => buildPassbookPlan(visibleQuotes, quote.model.id, usage, period, horizonYears),
    [visibleQuotes, quote.model.id, usage, period, horizonYears],
  );
  const noun = withdrawalNoun(catKey);
  const unit = category.usageUnit ?? '';
  const planKey = `${plan?.selectedModelId ?? 'none'}|${plan?.altModelId ?? 'none'}|${usage}|${catKey}|${horizonYears}`;

  const [revealed, setRevealed] = useState(0);
  const [phase, setPhase] = useState<Phase>('idle');
  const [speed, setSpeed] = useState<Speed>(1);
  const [soundOn, setSoundOn] = useState(true);
  const [vibrateOn, setVibrateOn] = useState(true);
  const [shareCopied, setShareCopied] = useState(false);
  const [icsDone, setIcsDone] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const feedRef = useRef<HTMLDivElement | null>(null);
  const shareTimerRef = useRef<number | null>(null);

  // Reset the playback whenever the compared models, usage or category change.
  useEffect(() => {
    setRevealed(0);
    setPhase('idle');
    setShareCopied(false);
    setIcsDone(false);
    setNotice(null);
  }, [planKey]);

  useEffect(() => {
    return () => {
      if (shareTimerRef.current !== null) window.clearTimeout(shareTimerRef.current);
    };
  }, []);

  const ensureAudio = useCallback((): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    try {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      if (!audioRef.current) audioRef.current = new Ctor();
      if (audioRef.current.state === 'suspended') void audioRef.current.resume();
      return audioRef.current;
    } catch {
      return null;
    }
  }, []);

  const playTick = useCallback(
    (kind: 'tick' | 'reverse') => {
      if (!soundOn) return;
      const ctx = ensureAudio();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const tones: [number, number][] = kind === 'reverse' ? [[740, 0], [520, 0.075]] : [[720, 0]];
        for (const [freq, offset] of tones) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + offset);
          gain.gain.setValueAtTime(0.0001, now + offset);
          gain.gain.exponentialRampToValueAtTime(kind === 'reverse' ? 0.035 : 0.016, now + offset + 0.006);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.085);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + offset);
          osc.stop(now + offset + 0.11);
        }
      } catch {
        // Audio is optional; the visual caption always carries the alert.
      }
    },
    [soundOn, ensureAudio],
  );

  const vibrate = useCallback(
    (kind: 'tick' | 'reverse') => {
      if (!vibrateOn) return;
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(kind === 'reverse' ? [18, 40, 18, 40, 42] : 6);
        }
      } catch {
        // Vibration is optional.
      }
    },
    [vibrateOn],
  );

  // Playback: one month per tick (280 ms at 1×, 140 ms at 2×, 70 ms at 4×).
  useEffect(() => {
    if (phase !== 'playing' || !plan) return;
    if (revealed >= plan.months.length) {
      setPhase('done');
      return;
    }
    const delay = Math.max(30, Math.round(280 / speed));
    const timer = window.setTimeout(() => {
      const next = revealed + 1;
      const m = plan.months[next - 1];
      setRevealed(next);
      if (m?.isReversal) {
        playTick('reverse');
        vibrate('reverse');
      } else {
        playTick('tick');
        vibrate('tick');
      }
      if (next >= plan.months.length) setPhase('done');
    }, delay);
    return () => window.clearTimeout(timer);
  }, [phase, revealed, speed, plan, playTick, vibrate]);

  useEffect(() => {
    const el = feedRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [revealed]);

  const start = useCallback(() => {
    if (!plan) return;
    ensureAudio();
    setRevealed(0);
    setPhase('playing');
    setNotice(null);
    setIcsDone(false);
  }, [plan, ensureAudio]);

  const togglePause = useCallback(() => {
    setPhase((p) => (p === 'playing' ? 'paused' : 'playing'));
  }, []);

  const cycleSpeed = useCallback(() => {
    setSpeed((s) => (s === 1 ? 2 : s === 2 ? 4 : 1));
  }, []);

  const skipToReversal = useCallback(() => {
    if (!plan) return;
    ensureAudio();
    const target = plan.reversalMonth ?? plan.months.length;
    setRevealed(target);
    const m = plan.months[target - 1];
    if (m?.isReversal) {
      playTick('reverse');
      vibrate('reverse');
    }
    setPhase('paused');
  }, [plan, ensureAudio, playTick, vibrate]);

  const skipToEnd = useCallback(() => {
    if (!plan) return;
    setRevealed(plan.months.length);
    setPhase('done');
  }, [plan]);

  const reset = useCallback(() => {
    setRevealed(0);
    setPhase('idle');
    setNotice(null);
  }, []);

  const valueQuestionLink = `/q/${config.valueQuestionSlug}`;

  const handleShare = useCallback(async () => {
    if (typeof window === 'undefined') return;
    const url = `${window.location.origin}${valueQuestionLink}`;
    const ok = await copyLinkText(url);
    if (ok) {
      setShareCopied(true);
      setNotice(`가족에게 보낼 링크를 복사했습니다 — ${url}`);
      if (shareTimerRef.current !== null) window.clearTimeout(shareTimerRef.current);
      shareTimerRef.current = window.setTimeout(() => setShareCopied(false), 2600);
    } else {
      setNotice(`링크를 복사하지 못했습니다. 주소를 직접 복사해 주세요 — ${url}`);
    }
  }, [valueQuestionLink]);

  const handleReversalIcs = useCallback(() => {
    if (!plan || typeof window === 'undefined') return;
    if (plan.reversalMonth === null) {
      const altName = shortAltName(plan.altModelName);
      setNotice(
        plan.altCheaperFromStart
          ? `「${altName}」${igaFor(altName)} 처음부터 더 저렴해 3년 안에 뒤집히는 달이 없습니다.`
          : '이 조합은 3년 안에 누적 순위가 뒤집히지 않아 역전 월 알림을 만들 수 없습니다.',
      );
      return;
    }
    const alt = reversal?.alternative ?? null;
    let reversalDate: string;
    if (alt && alt.crossDays !== null && Number.isFinite(alt.crossDays)) {
      reversalDate = addDays(purchaseDate, Math.max(1, Math.round(alt.crossDays)));
    } else {
      reversalDate = addDays(purchaseDate, Math.max(1, Math.round((plan.reversalMonth - 1) * 30.4375 + 1)));
    }
    const reminder = buildReversalIcs({
      model: quote.model,
      usage,
      period,
      purchaseDate,
      categoryKey: catKey,
      categoryLabel: category.label,
      usageLabel: category.usageLabel,
      unit,
      origin: window.location.origin,
      reversalMonth: plan.reversalMonth,
      reversalDate,
      alternativeName: shortAltName(plan.altModelName),
      reversalLine: `${monthLabel(plan.reversalMonth)}부터 ${shortAltName(plan.altModelName)} 누적이 더 적습니다 (약 ${reversalDate})`,
    });
    if (!reminder) {
      setNotice('역전 월 알림(.ics)을 만들 수 없습니다. 사용량·구매일을 확인해 주세요.');
      return;
    }
    downloadIcs(reminder);
    setIcsDone(true);
    setNotice(
      `역전 월 알림(.ics)을 내려받았습니다 — ${monthLabel(plan.reversalMonth)}(${reversalDate}) 하루 전 알림` +
        (reminder.replacementCount ? ` + 소모품 교체 알림 ${reminder.replacementCount}회` : '') +
        `. 파일: ${reminder.filename}`,
    );
  }, [plan, reversal, purchaseDate, quote.model, usage, period, catKey, category.label, category.usageLabel, unit]);

  if (!plan) return null;

  const months = plan.months;
  const totalMonths = months.length;
  const currentIndex = revealed > 0 ? Math.min(revealed, totalMonths) - 1 : -1;
  const currentMonth: PassbookMonth | null = currentIndex >= 0 ? months[currentIndex] : null;
  const latestReversal = plan.reversalMonth !== null ? months[plan.reversalMonth - 1] : null;
  const started = revealed > 0 || phase !== 'idle';
  const altShort = shortAltName(plan.altModelName);
  const firstAmount = months[0]?.amount ?? plan.monthlySelected;
  const bodyThenFirst = plan.selectedBody + firstAmount;
  const pct = Math.round((revealed / totalMonths) * 100);

  let caption: string;
  const cheaperWinnerName = plan.reversalKind === 'selected-overtakes' ? plan.selectedModelName : altShort;
  const cheaperWinnerValue = plan.reversalKind === 'selected-overtakes' ? currentMonth?.cumulative : currentMonth?.altCumulative;
  if (!started) {
    caption = `버튼을 누르면 1개월째부터 36개월째까지 ${noun} 자동이체 문자가 한 통씩 쌓입니다. 소리·진동이 없어도 이 자막과 알림 카드로 모두 표시됩니다.`;
  } else if (currentMonth) {
    caption = `${monthLabel(currentMonth.month)} · ${noun} ${formatWon(currentMonth.amount)} 자동이체 · 누적 ${formatWon(currentMonth.cumulative)}`;
    if (currentMonth.isReversal) {
      caption += ` · 역전 월! 이 달부터 ${cheaperWinnerName} 누적(${formatWon(cheaperWinnerValue ?? 0)})이 더 적습니다`;
    }
  } else {
    caption = '대기 중';
  }
  if (phase === 'done' && currentMonth && currentMonth.month === totalMonths) {
    caption = `36개월 완료 · ${plan.selectedModelName} 누적 ${formatWon(plan.selectedTotal)}${
      plan.altTotal !== null ? ` · ${altShort} 누적 ${formatWon(plan.altTotal)}` : ''
    }${plan.reversalMonth !== null ? ` · 역전 월 ${monthLabel(plan.reversalMonth)}` : ' · 3년 내 역전 없음'}`;
  }

  const factLineAvailable = Boolean(facts?.photoPrinter && facts.compare);

  return (
    <section className="passbook-hero" id="top" aria-labelledby="passbook-title">
      <div className="passbook-inner">
        <p className="pb-disclaimer">
          <span className="pb-disclaimer-tag">실제 통장 아님 · 공식 가격 실측 계산</span>
          <span className="pb-disclaimer-meta">
            {view?.weekLabel ?? '—'} 측정{view?.weekStart ? ` (${view.weekStart})` : ''} · 출금 금액은{' '}
            {category.usageLabel} {formatInt(usage)}
            {unit} 기준 3년 영수증을 36개월로 나눈 값
          </span>
        </p>

        <h1 className="pb-title" id="passbook-title">
          3년 뒤 내 통장에
          <br />
          찍힌 자동이체 문자
        </h1>
        <p className="pb-situation">
          {config.tabLabel === '프린터' ? '결제 전날 밤, 프린터 사기 직전. ' : '결제 전날 밤. '}
          <strong>{quote.model.name}</strong>{`${eulReulFor(quote.model.name)} 사면 36개월 동안 ${noun} 알림이 이렇게 도착합니다.`}
        </p>

        {factLineAvailable && facts?.photoPrinter && facts.compare ? (
          <p className="pb-factline">
            ‘{facts.photoPrinter.questionText}’ AI 답 {facts.photoPrinter.answers}편 중{' '}
            <strong>{facts.photoPrinter.cp1500Answers}편</strong>이 <strong>{facts.compare.aiTopName}</strong> 추천 — 그중 RP-108
            가격({formatInt(facts.photoPrinter.cartridgePriceWon)}원)을 적은 답{' '}
            <strong className="pb-factline-0">{facts.photoPrinter.cartridgePriceAnswers}편</strong>{' '}
            {facts.weekStart ? <span className="pb-week">{facts.weekStart} 측정</span> : null}{' '}
            <a
              className="pb-fact-link"
              href={genrankQuestionUrl(facts.photoPrinter.questionSlug)}
              target="_blank"
              rel="noopener noreferrer"
            >
              GenRank.com 질문 원문 <span aria-hidden="true">↗</span>
            </a>{' '}
            <a className="pb-factline-more" href="#facts">
              직접 센 수치 3개 ↓
            </a>
          </p>
        ) : null}

        <div className="cat-tabs pb-tabs" role="tablist" aria-label="카테고리 선택">
          {tabs.map((tab) => {
            const active = tab.key === catKey;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                className={`cat-tab ${active ? 'active' : ''}`}
                onClick={() => onSelectCategory(tab.key)}
              >
                <CategoryIcon glyph={glyphs?.[tab.key] ?? config.glyph} size={16} />
                <span>{tab.tabLabel}</span>
              </button>
            );
          })}
        </div>

        <div className="pb-grid">
          <div className="pb-phone-col">
            <div className="pb-phone" data-phase={phase}>
              <div className="pb-phone-top">
                <span className="pb-phone-screen">3년 뒤 · 잠금화면</span>
                <span className="pb-phone-bank">내 통장 알림</span>
              </div>

              <div className="pb-screen">
                {revealed === 0 ? (
                  <div className="pb-banner" role="note" aria-label="도착한 자동이체 문자 1통">
                  <div className="pb-banner-head">
                    <span className="pb-banner-app">문자</span>
                    <span className="pb-banner-sender">3년 뒤의 나</span>
                    <span className="pb-banner-time">지금</span>
                    <span className="pb-banner-count">1 / 36</span>
                  </div>
                  <p className="pb-banner-title">{quote.model.name}</p>
                  <p className="pb-banner-body">
                    이번 달 {noun} <strong>{formatWon(firstAmount)}</strong> 빠져나갔어. 36개월 통장 확인해 봐.
                  </p>
                  <p className="pb-banner-sub">
                    본체 {formatWon(plan.selectedBody)} + 이번 달 {noun} {formatWon(firstAmount)} = 누적 {formatWon(bodyThenFirst)}
                  </p>
                  </div>
                ) : (
                  <>
                    <div className="pb-ledger" aria-label="현재 누적 출금액">
                    <div className="pb-ledger-row">
                      <span className="pb-ledger-name">{plan.selectedModelName}</span>
                      <strong className="pb-ledger-val">
                        {formatWon(currentMonth?.cumulative ?? plan.selectedBody)}
                      </strong>
                    </div>
                    {plan.altModelName && currentMonth?.altCumulative !== null && currentMonth?.altCumulative !== undefined ? (
                      <div className={`pb-ledger-row ${currentMonth.cheaper === 'alternative' ? 'is-cheaper' : ''}`}>
                        <span className="pb-ledger-name">{altShort}</span>
                        <strong className="pb-ledger-val">{formatWon(currentMonth.altCumulative)}</strong>
                      </div>
                    ) : null}
                  </div>

                  <div className="pb-feed" ref={feedRef} role="log" aria-label="자동이체 문자 누적" tabIndex={0}>
                    <ol className="pb-msg-list">
                      {months.slice(0, revealed).map((m) => (
                        <li
                          key={m.month}
                          className={`pb-msg ${m.isReversal ? 'is-reversal' : ''} ${
                            m.month === revealed ? 'is-new' : ''
                          }`}
                        >
                          <div className="pb-msg-head">
                            <span className="pb-msg-month">{monthLabel(m.month)}</span>
                            <span className="pb-msg-sender">3년 뒤의 나</span>
                          </div>
                          <p className="pb-msg-body">
                            {m.amount > 0 ? (
                              <>
                                {noun} <strong>{formatWon(m.amount)}</strong> 자동이체 · 누적 {formatWon(m.cumulative)}
                              </>
                            ) : (
                              <>이번 달 {noun} 출금 없음 · 누적 {formatWon(m.cumulative)}</>
                            )}
                          </p>
                          {m.isReversal ? (
                            <div className="pb-reversal-block">
                              <span className="pb-reversal-stamp">역전 ✓</span>
                              <p className="pb-reversal-text">
                                이 달부터{' '}
                                <strong>
                                  {plan.reversalKind === 'selected-overtakes' ? plan.selectedModelName : altShort}
                                </strong>{' '}
                                누적이 더 적습니다 — {formatWon(m.cumulative)} vs {formatWon(m.altCumulative ?? 0)}
                              </p>
                            </div>
                          ) : null}
                        </li>
                      ))}
                    </ol>
                  </div>
                  <div className="pb-progress" aria-hidden="true">
                    <span className="pb-progress-fill" style={{ width: `${pct}%` }} />
                  </div>
                </>
              )}
              </div>

              <div className="pb-controls" role="group" aria-label="재생 조작">
                {started ? (
                  <>
                    <button type="button" className="pb-ctrl" onClick={togglePause} disabled={phase === 'done'}>
                      {phase === 'playing' ? '일시정지' : phase === 'done' ? '재생 끝' : '계속'}
                    </button>
                    <button type="button" className="pb-ctrl" onClick={cycleSpeed}>
                      배속 {speed}×
                    </button>
                    <button
                      type="button"
                      className="pb-ctrl"
                      onClick={skipToReversal}
                      disabled={plan.reversalMonth === null}
                    >
                      역전 월로
                    </button>
                    <button type="button" className="pb-ctrl" onClick={skipToEnd}>
                      끝까지
                    </button>
                    <button type="button" className="pb-ctrl" onClick={reset}>
                      처음으로
                    </button>
                  </>
                ) : null}
                <button
                  type="button"
                  className="pb-ctrl"
                  aria-pressed={soundOn}
                  onClick={() => {
                    setSoundOn((v) => !v);
                    if (!soundOn) {
                      ensureAudio();
                      playTick('tick');
                    }
                  }}
                >
                  소리 {soundOn ? '켬' : '끔'}
                </button>
                <button
                  type="button"
                  className="pb-ctrl"
                  aria-pressed={vibrateOn}
                  onClick={() => {
                    setVibrateOn((v) => !v);
                    if (!vibrateOn) vibrate('tick');
                  }}
                >
                  진동 {vibrateOn ? '켬' : '끔'}
                </button>
              </div>
            </div>

            <p className="pb-caption" role="status" aria-live="polite">
              {caption}
            </p>
          </div>

          <div className="pb-side">
            <button type="button" className="pb-start" onClick={start}>
              내 통장 돌려보기
            </button>
            <p className="pb-start-note">
              1개월 → 36개월, 36통이 탁·탁·탁 쌓입니다.{' '}
              {plan.reversalMonth !== null ? (
                <>
                  <strong>{monthLabel(plan.reversalMonth)}</strong>에 누적이 뒤집힙니다.
                </>
              ) : (
                <>이 조합은 3년 안에 순위가 뒤집히지 않습니다.</>
              )}
            </p>

            <div className="pb-actions">
              <button type="button" className={`pb-action ${shareCopied ? 'is-done' : ''}`} onClick={handleShare}>
                {shareCopied ? '가족에게 보낼 링크 복사됨 ✓' : '이 내역 가족에게 보내기'}
              </button>
              <button type="button" className={`pb-action ${icsDone ? 'is-done' : ''}`} onClick={handleReversalIcs}>
                {icsDone ? '역전 월 알림 받음 ✓' : '역전 월 알림 담기'}
              </button>
            </div>
            <p className="pb-actions-note">
              가족에게 보내기 = 이 질문의 3년 영수증 페이지(<code>/q/{config.valueQuestionSlug}</code>) 링크 복사 · 역전 월
              알림 담기 = 역전 날짜에 캘린더 알림(.ics) + 소모품 교체 알림
            </p>

            {notice ? (
              <p className="pb-notice" role="status">
                {notice}
              </p>
            ) : null}

            {latestReversal && plan.reversalMonth !== null ? (
              <p className="pb-reversal-summary">
                <span className="pb-reversal-stamp">역전 ✓</span> {monthLabel(plan.reversalMonth)} —{' '}
                {plan.selectedModelName} {formatWon(latestReversal.cumulative)} vs {altShort}{' '}
                {formatWon(latestReversal.altCumulative ?? 0)} · 3년 끝 {formatWon(plan.selectedTotal)} vs{' '}
                {plan.altTotal !== null ? formatWon(plan.altTotal) : '—'}
              </p>
            ) : (
              <p className="pb-reversal-summary is-none">
                {plan.altModelName
                  ? plan.altCheaperFromStart
                    ? `3년 내내 ${altShort}${igaFor(altShort)} 더 저렴 — 뒤집히는 달 없음 (3년 ${formatWon(plan.selectedTotal)} vs ${
                        plan.altTotal !== null ? formatWon(plan.altTotal) : '—'
                      })`
                    : `3년 안에 순위가 뒤집히지 않음 (3년 ${formatWon(plan.selectedTotal)} vs ${
                        plan.altTotal !== null ? formatWon(plan.altTotal) : '—'
                      })`
                  : '비교할 실측 대안 없음'}
              </p>
            )}

            {weekly && weekly.headline ? (
              <p className="pb-weekly">
                {weekly.headline}
                {view?.rankingsSource === 'api' ? ' · API v2' : ' · 공개 스냅샷'}
              </p>
            ) : null}

            <p className="pb-related">
              <a href="#calc">3년 영수증 계산표 · 사용량 슬라이더 ↓</a>
              <span aria-hidden="true"> · </span>
              <a href={`/c/${catKey}`}>카테고리 상세 →</a>
              <span aria-hidden="true"> · </span>
              <a href={`#questions`}>질문별 3년 영수증</a>
            </p>
            <p className="pb-price-note">
              본체 {formatWon(plan.selectedBody)} + 3년 소모품 {formatWon(plan.selectedConsumableTotal)} = 3년{' '}
              {formatWon(plan.selectedTotal)} (본체의 {quote.ratio.toFixed(1)}배) · {PRICE_BASIS_LABEL}, 쿠폰·할인 제외
            </p>
          </div>
        </div>

        <ResultsFactsBlock facts={facts} config={config} catKey={catKey} matches={matches} />
      </div>
    </section>
  );
}
