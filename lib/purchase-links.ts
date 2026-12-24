/**
 * 「공식몰 정품 소모품 보러가기」 links.
 *
 * Only URLs that already exist in data/consumables.json and answered HTTP 200 on 2026-12-25 are
 * used (data/purchase-links.json). Nothing is composed or guessed here. When the consumable URL
 * did not answer 200, the model's verified product-page URL is used with a different label; when
 * neither is verified the model gets no link.
 */
import purchaseLinks from '@/data/purchase-links.json';

export interface PurchaseLink {
  modelId: string;
  categoryKey: string;
  url: string;
  kind: 'consumable' | 'product';
  linkLabel: string;
  httpStatus: number;
  checkedAt: string;
}

interface PurchaseLinksFile {
  checkedAt: string;
  note: string;
  links: PurchaseLink[];
}

const FILE = purchaseLinks as unknown as PurchaseLinksFile;
const BY_MODEL = new Map<string, PurchaseLink>(FILE.links.map((l) => [l.modelId, l]));

export function getPurchaseLink(modelId: string | null | undefined): PurchaseLink | null {
  if (!modelId) return null;
  return BY_MODEL.get(modelId) ?? null;
}

export function purchaseLinksCheckedAt(): string {
  return FILE.checkedAt;
}

export function purchaseLinkCounts(): { consumable: number; product: number } {
  return {
    consumable: FILE.links.filter((l) => l.kind === 'consumable').length,
    product: FILE.links.filter((l) => l.kind === 'product').length,
  };
}
