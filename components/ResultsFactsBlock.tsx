import type { CategoryConfig } from '@/lib/categories';
import { formatInt, formatWon } from '@/lib/format';
import type { ResultsFactBundle } from '@/lib/resultsFacts';
import { genrankCategoryUrl, genrankEntityUrl, genrankQuestionUrl } from '@/lib/urls';

export interface ResultsFactsBlockProps {
  facts: ResultsFactBundle | null;
  config: CategoryConfig;
  catKey: string;
  /** Curated model id → GenRank ranking slug (for the entity origin links). */
  matches: Record<string, string>;
}

/**
 * v8 — the honest "0/N" counts read from the raw GenRank AI answers (5th API endpoint
 * `/questions/results`). Every number sits next to a clickable GenRank.com origin link and the
 * measured week. No invented zero: 193/258 answers DO mention running-cost words, so the page
 * says that too.
 */
export function ResultsFactsBlock({ facts, config, catKey, matches }: ResultsFactsBlockProps) {
  if (!facts) return null;
  const { totals, byCategory, photoPrinter, compare, weekStart, weekLabel } = facts;
  const week = weekStart ?? '—';
  const cat = byCategory[catKey] ?? null;
  const catAnswers = cat?.answers ?? totals.answers;
  const catKeyword = cat?.keywordMentions ?? totals.keywordMentions;
  const catAmount = cat?.amountMentions ?? totals.amountMentions;
  const cat3y = cat?.threeYearTotalAnswers ?? totals.threeYearTotalAnswers;
  const valueQuestionUrl = genrankQuestionUrl(config.valueQuestionSlug);
  const cpName = compare?.aiTopName ?? '캐논 SELPHY CP1500';
  const cpEntitySlug = compare?.aiTopRankSlug ?? matches[compare?.aiTopId ?? 'canon-selphy-cp1500'] ?? null;
  const bestEntitySlug = compare?.bestRankSlug ?? matches[compare?.bestId ?? 'brother-dcp-t536dw'] ?? null;
  const generatedLabel = facts.generatedAt ? `${facts.generatedAt.slice(0, 10)} ${facts.generatedAt.slice(11, 16)} UTC` : null;

  return (
    <div className="pb-facts" id="facts" aria-label="AI 답 원문에서 직접 센 사실">
      <p className="pb-facts-kicker">
        AI 답 원문에서 직접 셈 · 측정 주 <strong>{week}</strong>
        {weekLabel ? ` (${weekLabel})` : ''} · 방법론 v{facts.methodologyVersion ?? '—'}
      </p>
      <ul className="pb-fact-list">
        <li className="pb-fact-row is-primary">
          <span className="pb-fact-num" aria-label={`${totals.threeYearTotalAnswers}편`}>
            {totals.threeYearTotalAnswers}
            <small> / {formatInt(totals.answers)}편</small>
          </span>
          <span className="pb-fact-text">
            <strong>43개 질문 × AI {facts.answersPerQuestion || 6}곳 = {formatInt(totals.answers)}편 중, 3년 총액을 계산한 답 {totals.threeYearTotalAnswers}편.</strong>{' '}
            유지비·소모품 단어가 나온 답은 {formatInt(totals.keywordMentions)}/{formatInt(totals.answers)}편(
            {totals.keywordMentionsPct}%), 그 단어 옆에 금액을 적은 답은 {formatInt(totals.amountMentions)}/
            {formatInt(totals.answers)}편({totals.amountMentionsPct}%)입니다.{' '}
            <a className="pb-fact-link" href={valueQuestionUrl} target="_blank" rel="noopener noreferrer">
              GenRank.com 질문 원문 <span aria-hidden="true">↗</span>
            </a>{' '}
            <span className="pb-week">{week} 측정</span>
          </span>
        </li>

        {photoPrinter ? (
          <li className="pb-fact-row">
            <span className="pb-fact-num" aria-label={`가격 적은 답 ${photoPrinter.cartridgePriceAnswers}편`}>
              {photoPrinter.cartridgePriceAnswers}
              <small> / {photoPrinter.cp1500Answers}편</small>
            </span>
            <span className="pb-fact-text">
              ‘{photoPrinter.questionText}’ AI 답 {photoPrinter.answers}편 중 <strong>{photoPrinter.cp1500Answers}편</strong>이{' '}
              <strong>{cpName}</strong>을 추천했고, 그중 <strong>RP-108 카트리지 가격({formatInt(photoPrinter.cartridgePriceWon)}원)을 적은 답은{' '}
              {photoPrinter.cartridgePriceAnswers}/{photoPrinter.cp1500Answers}편</strong>입니다.
              {photoPrinter.cheapPerPageAnswers > 0 && photoPrinter.cheapPerPageModelNames.length > 0 ? (
                <>
                  {' '}
                  {photoPrinter.cheapPerPageAnswers}편({photoPrinter.cheapPerPageModelNames.join(', ')})은 &ldquo;저렴한 장당
                  유지비&rdquo;라고 적었습니다.
                </>
              ) : null}{' '}
              <a
                className="pb-fact-link"
                href={genrankQuestionUrl(photoPrinter.questionSlug)}
                target="_blank"
                rel="noopener noreferrer"
              >
                GenRank.com 질문 원문 <span aria-hidden="true">↗</span>
              </a>{' '}
              <span className="pb-week">{week} 측정</span>
            </span>
          </li>
        ) : null}

        {compare ? (
          <li className="pb-fact-row">
            <span className="pb-fact-num" aria-label={`총액 ${compare.totalRatio}배`}>
              {compare.totalRatio}배
              <small> · 장당 {compare.perPageRatio}배</small>
            </span>
            <span className="pb-fact-text">
              공식몰 실측({compare.usageLabel} 기준, 2026-12-24 확인): {cpName} 소모품 {compare.aiTopPerPage}원/장 · 3년{' '}
              <strong>{formatWon(compare.aiTopTotal)}</strong> vs {compare.bestName} {compare.bestPerPage}원/장 · 3년{' '}
              <strong>{formatWon(compare.bestTotal)}</strong> = 총액 {compare.totalRatio}배, 장당 {compare.perPageRatio}배.{' '}
              {cpEntitySlug ? (
                <a
                  className="pb-fact-link"
                  href={genrankEntityUrl(cpEntitySlug)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {cpName} 원문 <span aria-hidden="true">↗</span>
                </a>
              ) : null}
              {cpEntitySlug && bestEntitySlug ? ' · ' : null}
              {bestEntitySlug ? (
                <a
                  className="pb-fact-link"
                  href={genrankEntityUrl(bestEntitySlug)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {compare.bestName} 원문 <span aria-hidden="true">↗</span>
                </a>
              ) : null}{' '}
              <span className="pb-week">{week} 측정</span>
            </span>
          </li>
        ) : null}

        <li className="pb-fact-row is-category">
          <span className="pb-fact-num">
            {cat3y}
            <small> / {formatInt(catAnswers)}편</small>
          </span>
          <span className="pb-fact-text">
            이 카테고리({config.fullLabel}) {cat?.questions ?? '—'}질문 × {facts.answersPerQuestion || 6}곳 ={' '}
            {formatInt(catAnswers)}편 — 유지비·소모품 단어 {formatInt(catKeyword)}편 · 금액 {formatInt(catAmount)}편 · 3년 총액
            계산 {cat3y}편.{' '}
            <a className="pb-fact-link" href={genrankCategoryUrl(catKey)} target="_blank" rel="noopener noreferrer">
              GenRank.com {config.tabLabel} 원문 <span aria-hidden="true">↗</span>
            </a>{' '}
            <span className="pb-week">{week} 측정</span>
          </span>
        </li>
      </ul>

      <p className="pb-facts-note">
        {facts.notice ? <span className="pb-facts-notice">{facts.notice} </span> : null}
        {facts.countingRuleNote}
        {generatedLabel ? ` 원문 생성 ${generatedLabel}.` : ''} Source: GenRank.com
      </p>
    </div>
  );
}
