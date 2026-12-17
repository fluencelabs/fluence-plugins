import type { ReactNode } from "react";
import { FluenceMark, LogoBadge, LogoRow } from "./logos";
import type { CardDay, CardPeriod } from "./share";

/*
  The body of the card, drawn by the BB widget and by the public share page alike.
  The widget passes handlers for its day picker; the share page shows one fixed day.
*/

export function TokenBreakdown({ period }: { period: CardPeriod }) {
  if (!period.inputTokensLabel) return null;
  return (
    <span className="fl-token-split">
      <span>{period.inputTokensLabel} in</span>
      <span>{period.outputTokensLabel} out</span>
      <span>{period.cachePctLabel}</span>
    </span>
  );
}

/** A place and where it was: up is a smaller number, null is somebody new. */
export interface CardPlace {
  rank: number;
  rank_7: number | null;
  rank_30: number | null;
  people: number;
}

export function RankMove({ now, then }: { now: number; then: number | null }) {
  if (then === null) return <span className="fl-move">New</span>;
  const change = then - now;
  if (change === 0) return <span className="fl-move" aria-label="No change">–</span>;
  return (
    <span className="fl-move" data-up={change > 0} aria-label={`${change > 0 ? "Up" : "Down"} ${Math.abs(change)}`}>
      <svg width="8" height="7" viewBox="0 0 8 7" fill="currentColor" aria-hidden="true"><path d={change > 0 ? "M4 0l4 7H0z" : "M4 7L0 0h8z"} /></svg>
      {Math.abs(change)}
    </span>
  );
}

/** The member's place among the vibe coders. `link` wraps the second line in the surface's own link to their page. */
export function RankStat({ place, link = (moves) => moves }: { place: CardPlace; link?: (moves: ReactNode) => ReactNode }) {
  return (
    <div className="fl-stat">
      <span><strong>#{place.rank.toLocaleString("en-US")}</strong> of {place.people.toLocaleString("en-US")}</span>
      {link(<span className="fl-moves"><span>7 d <RankMove now={place.rank} then={place.rank_7} /></span><span>30 d <RankMove now={place.rank} then={place.rank_30} /></span></span>)}
    </div>
  );
}

export function SpendOverview({ period, rank, savingLink }: {
  period: CardPeriod;
  /** The member's place in the ranking, between tokens and subscriptions. */
  rank?: ReactNode;
  /** Wraps "via Fluence" in the surface's own link. */
  savingLink: (label: string) => ReactNode;
}) {
  const showCanSave = period.canSaveUsd > 0;
  const showQuietSaved = !showCanSave && Boolean(period.savedOnFluenceLabel);
  return (
    <div className="fl-overview">
      <div className="fl-stat fl-stat-total">
        <span><strong>{period.totalTokensLabel}</strong> tokens</span>
        <TokenBreakdown period={period} />
      </div>
      {rank}
      {period.subscriptionRows ? (
        <div className="fl-stat">
          <span>
            <strong>{period.subscriptionCount}</strong>{" "}
            {period.subscriptionCount === 1 ? "subscription" : "subscriptions"}
          </span>
          <LogoRow ids={period.subscriptionIcons} />
        </div>
      ) : null}
      <div className="fl-stat">
        <span><strong>{period.apiSpendLabel}</strong> API spend</span>
        <LogoRow ids={period.apiIcons} />
      </div>
      {showCanSave || showQuietSaved ? (
        <div className="fl-stat fl-stat-saving" data-saved={showQuietSaved}>
          <span>
            <FluenceMark size={15} />
            {showCanSave ? "Can save" : "Saved"}{" "}
            <strong>{showCanSave ? period.canSaveLabel : period.savedLabel}</strong>
          </span>
          {showCanSave
            ? savingLink(`via Fluence${period.canSavePctLabel ? ` (${period.canSavePctLabel})` : ""} ↗`)
            : <span>on Fluence</span>}
        </div>
      ) : null}
    </div>
  );
}

export function DailyActivity({ grid, activeIdx, onSelect }: {
  grid: CardDay[];
  activeIdx: number;
  onSelect?: (index: number) => void;
}) {
  const activeDay = grid[activeIdx];
  const familyLegend = [...new Set(grid.flatMap(({ dominantFamily }) =>
    dominantFamily ? [dominantFamily] : [],
  ))].sort();
  return (
    <div className="fl-activity">
      <div className="fl-act-top">
        <span>Daily activity</span>
        <span className="fl-act-hover">
          <span className="fl-act-value">{activeDay?.hoverText ?? ""}</span>
          {activeDay && activeDay.activeTools.length > 0 ? (
            <LogoRow ids={activeDay.activeTools} />
          ) : null}
        </span>
      </div>
      <div className="fl-px-grid">
        {grid.map((cell) => {
          const square = {
            className: "fl-sq",
            "data-l": cell.level > 0 ? String(cell.level) : undefined,
            "data-f": cell.dominantFamily ?? undefined,
            "data-sel": cell.index === activeIdx ? "true" : undefined,
          };
          if (!onSelect) return <span key={cell.index} {...square} />;
          return (
            <button
              key={cell.index}
              type="button"
              {...square}
              aria-label={
                cell.dominantFamily
                  ? `${cell.hoverText} · ${cell.dominantFamily}`
                  : cell.hoverText
              }
              onMouseEnter={() => onSelect(cell.index)}
              onFocus={() => onSelect(cell.index)}
              onClick={() => onSelect(cell.index)}
            />
          );
        })}
      </div>
      {familyLegend.length > 0 ? (
        <div className="fl-fam-legend" aria-label="Model families">
          {familyLegend.map((family) => (
            <span key={family} className="fl-fam-item">
              <span className="fl-fam-dot" data-f={family} />
              <span>{family}</span>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function SpendTables({ period }: { period: CardPeriod }) {
  return (
    <div className="fl-tables-wrap">
      {period.subscriptionRows ? (
        <div className="fl-table-col">
          <div className="fl-sec-head">
            <span className="fl-sec-title">
              Subscriptions{" "}
              <span className="fl-sec-tok">· {period.subscriptionTokensLabel}</span>
            </span>
            <span className="fl-col-lbl">
              {period.subscriptionRows.length > 0 ? "Tokens" : ""}
            </span>
            <span className="fl-col-lbl">
              {period.subscriptionRows.length > 0 ? "Plan" : ""}
            </span>
          </div>
          <div className="fl-rows-list">
            {period.subscriptionRows.length > 0 ? (
              period.subscriptionRows.map((row) => (
                <div key={row.id} className="fl-t-line">
                  <span className="fl-t-name">
                    <LogoBadge id={row.id} label={row.name} />
                    <span className="fl-t-name-txt">{row.name}</span>
                  </span>
                  <span className="fl-t-tok" title={row.inOutLabel}>
                    {row.tokensLabel}
                  </span>
                  <span className="fl-t-plan">{row.planLabel}</span>
                </div>
              ))
            ) : (
              <div className="fl-t-empty">No subscription usage</div>
            )}
          </div>
        </div>
      ) : null}

      <div className="fl-table-col">
        <div className="fl-sec-head">
          <span className="fl-sec-title">
            Metered APIs{" "}
            <span className="fl-sec-tok">· {period.apiTokensLabel}</span>
          </span>
          <span className="fl-col-lbl">
            {period.meteredApiRows.some((row) => row.tokensLabel) ? "Tokens" : ""}
          </span>
          <span className="fl-col-lbl">
            {period.meteredApiRows.length > 0 ? "Paid" : ""}
          </span>
        </div>
        <div className="fl-rows-list">
          {period.meteredApiRows.length > 0 ? (
            period.meteredApiRows.map((row) => (
              <div key={row.id} className="fl-t-line">
                <span className="fl-t-name">
                  <LogoBadge id={row.id} label={row.name} />
                  <span className="fl-t-name-txt">{row.name}</span>
                </span>
                <span className="fl-t-tok" title={row.inOutLabel}>
                  {row.tokensLabel}
                </span>
                <span className="fl-t-money">
                  {row.paidLabel}
                  {row.deltaLabel ? (
                    <>
                      {" "}
                      <span
                        className={
                          row.isSaved ? "fl-saved-delta" : "fl-can-save-delta"
                        }
                      >
                        ({row.deltaLabel})
                      </span>
                    </>
                  ) : null}
                </span>
              </div>
            ))
          ) : (
            <div className="fl-t-empty">No metered API usage</div>
          )}
        </div>
      </div>
    </div>
  );
}
