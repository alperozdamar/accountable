// The pipeline board (R28 to R33): one column per stage, drag cards between and within
// columns with the mouse or the keyboard, totals that change the moment a card moves.
import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { planMove, useMoveDeal, usePipeline } from "../api/hooks";
import type { Board, Card, Column } from "../api/types";
import { PageHeader } from "../components/PageHeader";
import { useToast } from "../components/Toast";
import { DealFormPanel } from "../forms/DealForm";
import { findCard } from "../lib/board";
import { dateShort, money } from "../lib/format";
import { CLOSED_STAGES, STAGES, STAGE_LABELS, stageColors, type Stage } from "../lib/stages";

const INSTRUCTIONS =
  "Press Space to pick up a card, the arrow keys to move it, Space to drop it and Escape to cancel. Press Enter to open the deal.";

const cardKey = (id: number) => `deal-${id}`;
const columnKey = (stage: Stage) => `column-${stage}`;
const idFromKey = (key: string | number) => Number(String(key).replace("deal-", ""));

const listKey = (stage: Stage) => `list-${stage}`;

/**
 * Keyboard moves across columns. dnd-kit's sortable getter only moves within one list, so
 * Left and Right jump to the neighbouring column's drop area; Up and Down keep its behavior.
 */
const boardKeyboardCoordinates: KeyboardCoordinateGetter = (event, args) => {
  if (event.code !== "ArrowLeft" && event.code !== "ArrowRight") return sortableKeyboardCoordinates(event, args);
  event.preventDefault();
  const { active, collisionRect, droppableRects } = args.context;
  const list = active?.data.current?.sortable?.containerId as string | undefined;
  if (!collisionRect || !list) return undefined;
  const index = STAGES.indexOf(list.replace("list-", "") as Stage);
  const next = STAGES[index + (event.code === "ArrowRight" ? 1 : -1)];
  if (!next) return undefined;
  const rect = droppableRects.get(columnKey(next));
  if (!rect) return undefined;
  return {
    x: rect.left + (rect.width - collisionRect.width) / 2,
    y: Math.max(rect.top, Math.min(collisionRect.top, rect.bottom - collisionRect.height)),
  };
};

interface DragState {
  id: number;
  stage: Stage;
  index: number;
}

function CardBody({ card }: { card: Card }) {
  const closed = CLOSED_STAGES.includes(card.stage);
  const colors = stageColors(card.stage);
  return (
    <>
      <div className="v">{money(card.value)}</div>
      <div className="dn">{card.name}</div>
      <div className="on">{card.organization_name ?? "No organization"}</div>
      {closed ? null : (
        <div className="meter" aria-hidden="true">
          <i style={{ width: `${card.probability}%`, background: colors.fill }} />
        </div>
      )}
      <div className="ft">
        {closed ? <span>Closed</span> : <span>{card.probability}%</span>}
        {card.late ? (
          <span className="lt">Late, {dateShort(card.close_date)}</span>
        ) : (
          <span>{dateShort(card.close_date)}</span>
        )}
      </div>
    </>
  );
}

function describe(card: Card): string {
  const parts = [
    card.name,
    money(card.value),
    `${card.probability}%`,
    card.late ? `late, was due ${dateShort(card.close_date)}` : `closes ${dateShort(card.close_date)}`,
  ];
  return parts.join(", ");
}

function SortableCard({ card }: { card: Card }) {
  const navigate = useNavigate();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: cardKey(card.id),
  });
  const open = () => navigate(`/deals/${card.id}`);
  return (
    <div
      ref={setNodeRef}
      className={`card${card.late ? " late" : ""}${isDragging ? " dragging" : ""}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      data-deal-id={card.id}
      data-testid={`card-${card.id}`}
      {...attributes}
      {...listeners}
      role="button"
      tabIndex={attributes.tabIndex}
      aria-label={describe(card)}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          open();
          return;
        }
        listeners?.onKeyDown?.(e);
      }}
    >
      <CardBody card={card} />
    </div>
  );
}

function BoardColumn({ column, onAdd }: { column: Column; onAdd: (stage: Stage) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: columnKey(column.stage) });
  const colors = stageColors(column.stage);
  const closed = CLOSED_STAGES.includes(column.stage);
  return (
    <section className={`col${isOver ? " over" : ""}`} aria-label={`${column.label} column`} data-stage={column.stage}>
      <header className="ch" style={{ background: colors.fill, color: colors.on }}>
        <div className="nm">
          <h2 style={{ font: "inherit", margin: 0 }}>{column.label}</h2>
          <span data-testid={`count-${column.stage}`} aria-label={`${column.count} deals`}>
            {column.count}
          </span>
        </div>
        <div className="fig">
          <span data-testid={`total-${column.stage}`}>{money(column.total_value)}</span>
          <small>
            {closed ? (
              "Last 90 days"
            ) : (
              <>
                Expected <span data-testid={`expected-${column.stage}`}>{money(column.expected_revenue)}</span>
              </>
            )}
          </small>
        </div>
      </header>
      <div className="cards" ref={setNodeRef}>
        <SortableContext
          id={listKey(column.stage)}
          items={column.deals.map((d) => cardKey(d.id))}
          strategy={verticalListSortingStrategy}
        >
          {column.deals.map((card) => (
            <SortableCard key={card.id} card={card} />
          ))}
        </SortableContext>
        {column.deals.length === 0 ? (
          <div className="col-empty">{closed ? "No deals in the last 90 days" : "No deals"}</div>
        ) : null}
        {closed ? (
          column.older_count > 0 ? (
            <div className="older">
              {column.older_count} older. <Link to={`/deals?stage=${column.stage}`}>See in Deals</Link>
            </div>
          ) : null
        ) : (
          <button type="button" className="add-deal" onClick={() => onAdd(column.stage)}>
            Add deal<span className="sr-only"> in {column.label}</span>
          </button>
        )}
      </div>
    </section>
  );
}

function stageOfKey(board: Board, key: string | number): Stage | null {
  const k = String(key);
  if (k.startsWith("column-")) return k.slice("column-".length) as Stage;
  return findCard(board, idFromKey(k))?.stage ?? null;
}

export function Pipeline() {
  const { data: board, error } = usePipeline();
  const notify = useToast();
  const move = useMoveDeal((message) => notify(`The card went back: ${message}`, "error"));
  const [drag, setDrag] = useState<DragState | null>(null);
  const [adding, setAdding] = useState<Stage | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: boardKeyboardCoordinates,
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] },
    }),
  );

  // While dragging, the board shows the card where it would land, with totals to match.
  const shown = useMemo(() => {
    if (!board || !drag) return board;
    return planMove(board, drag.id, drag.stage, drag.index).board;
  }, [board, drag]);

  if (!board || !shown) {
    return (
      <>
        <PageHeader title="Pipeline" />
        {error ? <p className="form-error">{error.message}</p> : <p className="loading">Loading the board</p>}
      </>
    );
  }

  const activeCard = drag ? shown.columns.flatMap((c) => c.deals).find((d) => d.id === drag.id) : null;

  const onDragStart = ({ active }: DragStartEvent) => {
    const id = idFromKey(active.id);
    const at = findCard(board, id);
    if (at) setDrag({ id, stage: at.stage, index: at.index });
  };

  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over || !drag) return;
    const overStage = stageOfKey(shown, over.id);
    if (!overStage || overStage === drag.stage) return;
    // Entering another column: place the card at the hovered card, or at the end.
    const column = shown.columns.find((c) => c.stage === overStage)!;
    const others = column.deals.filter((d) => d.id !== drag.id);
    let index = others.length;
    if (!String(over.id).startsWith("column-")) {
      const overIndex = others.findIndex((d) => d.id === idFromKey(over.id));
      const activeRect = active.rect.current.translated;
      const below = activeRect && activeRect.top > over.rect.top + over.rect.height / 2;
      index = overIndex >= 0 ? overIndex + (below ? 1 : 0) : others.length;
    }
    setDrag({ id: drag.id, stage: overStage, index });
  };

  const onDragEnd = ({ over }: DragEndEvent) => {
    const current = drag;
    setDrag(null);
    if (!over || !current) return;
    const stage = stageOfKey(shown, over.id) ?? current.stage;
    const column = shown.columns.find((c) => c.stage === stage)!;
    let index = column.deals.findIndex((d) => d.id === current.id);
    if (!String(over.id).startsWith("column-")) {
      const overIndex = column.deals.findIndex((d) => d.id === idFromKey(over.id));
      if (overIndex >= 0) index = overIndex;
    }
    if (index < 0) index = column.deals.length;
    const plan = planMove(board, current.id, stage, index);
    if (!plan.changed) return;
    move.mutate({ dealId: current.id, stage, aboveId: plan.aboveId, belowId: plan.belowId, board: plan.board });
  };

  const nameOf = (key: string | number) => {
    const card = board.columns.flatMap((c) => c.deals).find((d) => d.id === idFromKey(key));
    return card?.name ?? "the deal";
  };
  const placeOf = (key: string | number | undefined) => {
    if (key === undefined) return "outside the board";
    const stage = stageOfKey(shown, key);
    return stage ? `in ${STAGE_LABELS[stage]}` : "outside the board";
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      `Picked up ${nameOf(active.id)}. Use the arrow keys to move it, Space to drop it, Escape to cancel.`,
    onDragOver: ({ active, over }) => `${nameOf(active.id)} is ${placeOf(over?.id)}.`,
    onDragEnd: ({ active, over }) => `Dropped ${nameOf(active.id)} ${placeOf(over?.id)}.`,
    onDragCancel: ({ active }) => `Cancelled. ${nameOf(active.id)} went back where it was.`,
  };

  const t = shown.totals;
  return (
    <>
      <PageHeader title="Pipeline" sub="Drag a card to change its stage or its place">
        <div className="totals" aria-label="Board totals">
          <div>
            <div className="l">Open pipeline</div>
            <div className="n" data-testid="board-open">
              {money(t.open_value)}
            </div>
          </div>
          <div>
            <div className="l">Expected revenue</div>
            <div className="n" data-testid="board-expected">
              {money(t.expected_revenue)}
            </div>
          </div>
          <div>
            <div className="l">Late deals</div>
            <div className={`n${t.late_count ? " late" : ""}`} data-testid="board-late">
              {t.late_count}
            </div>
          </div>
        </div>
      </PageHeader>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={() => setDrag(null)}
        accessibility={{ announcements, screenReaderInstructions: { draggable: INSTRUCTIONS } }}
      >
        <div className="board">
          {shown.columns.map((column) => (
            <BoardColumn key={column.stage} column={column} onAdd={setAdding} />
          ))}
        </div>
        <DragOverlay dropAnimation={null}>
          {activeCard ? (
            <div className={`card lifted${activeCard.late ? " late" : ""}`}>
              <CardBody card={activeCard} />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
      <DealFormPanel open={adding !== null} defaults={{ stage: adding ?? "new" }} onClose={() => setAdding(null)} />
    </>
  );
}
