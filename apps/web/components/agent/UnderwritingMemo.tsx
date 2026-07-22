"use client";

import { Card } from "@/components/ui/Card";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { truncateAddr } from "@/lib/format";

export function UnderwritingMemo({
  text,
  hash,
  signed,
  hashMatchesOnchain,
}: {
  text: string;
  hash: string;
  signed: boolean;
  hashMatchesOnchain: boolean | null;
}) {
  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div>
          <Eyebrow>Underwriting memo</Eyebrow>
          <div className="mt-1 text-sm font-medium text-ink">Keeper rationale</div>
        </div>
        {signed ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-mint/30 bg-mint/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wide text-mint">
            Signed · CreditOracle
          </span>
        ) : (
          <span className="font-mono text-[10px] uppercase text-ink-faint">Unsigned</span>
        )}
      </div>
      <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-ink-muted">{text}</p>
      <div className="mt-4 border-t border-border pt-3 font-mono text-[11px] text-ink-faint">
        memoHash {truncateAddr(hash, 10, 8)}
        {hashMatchesOnchain === true ? (
          <span className="ml-2 text-mint">· matches on-chain</span>
        ) : hashMatchesOnchain === false ? (
          <span className="ml-2 text-amber">· regenerated (inputs may differ)</span>
        ) : null}
      </div>
    </Card>
  );
}
