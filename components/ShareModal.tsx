'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export interface ShareModalProps {
  open: boolean;
  onClose: () => void;
  url: string;
  summary: string;
  ogUrl: string;
}

type CopyTarget = 'url' | 'summary' | null;

async function copyText(text: string): Promise<boolean> {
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

export function ShareModal({ open, onClose, url, summary, ogUrl }: ShareModalProps) {
  const [copied, setCopied] = useState<CopyTarget>(null);
  const [failed, setFailed] = useState<CopyTarget>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const modalRef = useRef<HTMLDivElement | null>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const timerRef = useRef<number | null>(null);

  const handleCopy = useCallback(async (target: Exclude<CopyTarget, null>, text: string) => {
    const ok = await copyText(text);
    if (ok) {
      setCopied(target);
      setFailed(null);
    } else {
      setFailed(target);
      setCopied(null);
    }
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setCopied(null);
      setFailed(null);
    }, 2200);
  }, []);

  useEffect(() => {
    if (!open) return;
    restoreFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusable = () =>
      Array.from(
        modalRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((el) => el.getClientRects().length > 0);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusable();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement as HTMLElement | null;
      const inside = Boolean(active && modalRef.current?.contains(active));
      if (event.shiftKey) {
        if (!inside || active === first) {
          event.preventDefault();
          last.focus();
        }
      } else if (!inside || active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 30);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(focusTimer);
      restoreFocusRef.current?.focus?.();
    };
  }, [open, onClose]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (!open) return null;

  const tweetHref = `https://twitter.com/intent/tweet?text=${encodeURIComponent(summary)}&url=${encodeURIComponent(url)}`;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="share-title" ref={modalRef} tabIndex={-1}>
        <div className="modal-head">
          <div>
            <div className="modal-kicker">SHARE THIS RECEIPT</div>
            <h2 id="share-title" className="modal-title">
              3년 영수증 공유
            </h2>
          </div>
          <button ref={closeRef} type="button" className="modal-close" aria-label="공유 창 닫기" onClick={onClose}>
            ✕
          </button>
        </div>

        <p className="modal-desc">
          재현 URL을 열면 지금과 같은 카테고리·모델·사용량 가정으로 영수증이 다시 계산됩니다. 한 줄 요약은 슬랙·카카오톡에
          그대로 붙여넣을 수 있습니다.
        </p>

        <div className="share-block">
          <label className="share-label" htmlFor="share-url">
            재현 URL
            <span>카테고리 · 모델 · 사용량</span>
          </label>
          <div className="share-field">
            <input
              id="share-url"
              className="share-input"
              type="text"
              readOnly
              value={url}
              onFocus={(event) => event.currentTarget.select()}
            />
            <button type="button" className="btn-ink btn-sm" onClick={() => handleCopy('url', url)}>
              {copied === 'url' ? '복사됨 ✓' : failed === 'url' ? '복사 실패 — 직접 선택' : 'URL 복사'}
            </button>
          </div>
        </div>

        <div className="share-block">
          <div className="share-label">
            한 줄 요약
            <span>슬랙 · 카카오톡용</span>
          </div>
          <textarea
            className="share-summary"
            readOnly
            rows={6}
            value={summary}
            aria-label="한 줄 요약"
            onFocus={(event) => event.currentTarget.select()}
          />
          <div className="share-actions">
            <button type="button" className="btn-ink btn-sm" onClick={() => handleCopy('summary', summary)}>
              {copied === 'summary' ? '복사됨 ✓' : failed === 'summary' ? '복사 실패 — 직접 선택' : '한 줄 요약 복사'}
            </button>
            <a className="btn-paper btn-sm" href={ogUrl} target="_blank" rel="noopener noreferrer">
              영수증 이미지 열기 (1200×630) <span aria-hidden="true">↗</span>
            </a>
            <a className="btn-paper btn-sm" href={tweetHref} target="_blank" rel="noopener noreferrer">
              X에 공유 <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>

        <p className="modal-foot">
          URL에는 카테고리·모델·사용량만 담깁니다. 개인정보는 포함되지 않습니다. · Source: GenRank.com
        </p>
      </div>
    </div>
  );
}
