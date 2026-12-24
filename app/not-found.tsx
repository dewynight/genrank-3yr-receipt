import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="center-page">
      <p className="page-kicker">404 · RECEIPT NOT FOUND</p>
      <h1>찾으시는 영수증이 없습니다</h1>
      <p>
        주소가 잘못되었거나, 아직 3년 영수증을 계산하지 않는 카테고리·브랜드입니다. 홈에서 6개 카테고리의 3년 영수증을
        확인할 수 있습니다.
      </p>
      <div className="center-actions">
        <Link href="/" className="btn-ink btn-sm">
          홈으로 가기
        </Link>
        <Link href="/#categories" className="btn-paper btn-sm">
          카테고리 보기
        </Link>
      </div>
    </div>
  );
}
