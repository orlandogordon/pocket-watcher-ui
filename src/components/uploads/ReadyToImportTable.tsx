import { useState, useCallback } from 'react';
import { ArrowLeftRight, ChevronDown, ChevronRight, RotateCcw, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { formatCurrency, formatDateTime, formatTypeLabel } from '@/lib/format';
import { useCategories, buildCategoryMap } from '@/hooks/useCategories';
import { useTags } from '@/hooks/useTags';
import type { CategoryResponse } from '@/types/categories';
import type { TagResponse } from '@/types/transactions';
import type { MerchantSource, PreviewItem } from '@/types/uploads';
import { useRowEdits, isInvestmentItem, TX_TYPES, SECURITY_TYPES, type RowEdits } from './upload-utils';
import { TagsCell } from './TagsCell';
import { useIsWide } from '@/hooks/useMediaQuery';

const DUPLICATE_TYPE_LABELS: Record<string, string> = {
  database: 'DB Match',
  within_statement: 'In Statement',
  both: 'DB + Statement',
};

const LOW_CONFIDENCE_THRESHOLD = 0.7;

function MerchantSourceBadge({ source }: { source: Exclude<MerchantSource, null> }) {
  const isRegex = source === 'regex';
  return (
    <Badge
      variant="outline"
      className={cn(
        'text-[10px] shrink-0 px-1 py-0',
        isRegex
          ? 'bg-sky-50 text-sky-700 border-sky-200'
          : 'bg-violet-50 text-violet-700 border-violet-200',
      )}
      title={isRegex ? 'Merchant extracted deterministically by regex' : 'Merchant suggested by LLM — review carefully'}
    >
      {isRegex ? 'Regex' : 'LLM'}
    </Badge>
  );
}

interface ReadyToImportTableProps {
  items: PreviewItem[];
  onReject: (tempId: string) => void;
  onBulkReject: (tempIds: string[]) => void;
  onEditSave: (tempId: string, edits: RowEdits) => void;
  isPending: boolean;
  pendingTempId: string | null;
}

function SuggestedPill() {
  return (
    <Badge
      variant="outline"
      className="text-[10px] shrink-0 gap-0.5 px-1 py-0 border-violet-200 bg-violet-50 text-violet-700"
      title="Pre-filled from AI suggestion. Edit to override."
    >
      <Sparkles className="h-2.5 w-2.5" />
      Suggested
    </Badge>
  );
}

const TIER_A_REVERT_TYPE = 'PURCHASE';

function TierAProposal({
  partnerName,
  matchedToken,
  currentType,
  onRevert,
  onReapply,
  disabled,
}: {
  partnerName: string | null;
  matchedToken: string | null;
  currentType: string;
  onRevert: () => void;
  onReapply: () => void;
  disabled: boolean;
}) {
  const accepted = currentType === 'TRANSFER_OUT';
  const partner = partnerName ?? 'another account';
  const tooltip = matchedToken
    ? `Tier A pairing: description token "${matchedToken}" matched ${partner}.`
    : `Tier A pairing: matched ${partner}.`;

  return (
    <div
      className={cn(
        'flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-[11px]',
        accepted
          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
          : 'border-muted bg-muted/40 text-muted-foreground',
      )}
      title={tooltip}
    >
      <ArrowLeftRight className="h-3 w-3 shrink-0" />
      <span className="truncate">
        {accepted ? 'Transfer to' : 'Tier A suggested transfer to'}{' '}
        <span className="font-medium">{partner}</span>
      </span>
      {accepted ? (
        <button
          type="button"
          onClick={onRevert}
          disabled={disabled}
          className="ml-1 underline-offset-2 hover:underline disabled:opacity-50"
          title="Revert this row to a non-transfer type"
        >
          Revert
        </button>
      ) : (
        <button
          type="button"
          onClick={onReapply}
          disabled={disabled}
          className="ml-1 flex items-center gap-0.5 underline-offset-2 hover:underline disabled:opacity-50"
          title="Re-apply Tier A pairing (set type to Transfer Out)"
        >
          <RotateCcw className="h-2.5 w-2.5" />
          Re-apply
        </button>
      )}
    </div>
  );
}

function DetailRow({
  item,
  colSpan,
  showInvestmentCols,
}: {
  item: PreviewItem;
  colSpan: number;
  showInvestmentCols: boolean;
}) {
  return (
    <TableRow className="bg-muted/30 hover:bg-muted/30">
      <TableCell colSpan={colSpan} className="py-2 px-4">
        <DetailContent item={item} showInvestmentCols={showInvestmentCols} />
      </TableCell>
    </TableRow>
  );
}

/** The parser's original values for one row ("View original"). */
function DetailContent({
  item,
  showInvestmentCols,
}: {
  item: PreviewItem;
  showInvestmentCols: boolean;
}) {
  const pd = item.parsed_data;
  const rawAmount = pd.amount ?? pd.total_amount ?? '0';

  return (
        <div className="space-y-1.5 text-xs">
          <div>
            <span className="text-muted-foreground">Original description: </span>
            <span className="font-mono break-all">{pd.description || '—'}</span>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-1.5">
            <div className="truncate">
              <span className="text-muted-foreground">Parser merchant: </span>
              <span>{pd.merchant_name || '—'}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Raw date: </span>
              <span>{pd.transaction_date}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Raw amount: </span>
              <span>{formatCurrency(parseFloat(String(rawAmount)))}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Raw type: </span>
              <span>{formatTypeLabel(pd.transaction_type)}</span>
            </div>
            {showInvestmentCols && (
              <>
                <div>
                  <span className="text-muted-foreground">Symbol: </span>
                  <span>{pd.symbol ?? '—'}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Quantity: </span>
                  <span>{pd.quantity ?? '—'}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Price/share: </span>
                  <span>{pd.price_per_share ?? '—'}</span>
                </div>
              </>
            )}
            {item.llm_model && (
              <div className="truncate">
                <span className="text-muted-foreground">Model: </span>
                <span className="font-mono">{item.llm_model}</span>
              </div>
            )}
            {item.llm_processed_at && (
              <div className="truncate">
                <span className="text-muted-foreground">Processed: </span>
                <span>{formatDateTime(item.llm_processed_at)}</span>
              </div>
            )}
            {item.llm_suggestion && (
              <div>
                <span className="text-muted-foreground">Confidence: </span>
                <span>{(item.llm_suggestion.confidence * 100).toFixed(0)}%</span>
              </div>
            )}
          </div>
        </div>
  );
}

function ReadyRow({
  item, onReject, onEditSave, isPending, pendingTempId, selected, onToggleSelect, expanded, onToggleExpanded, categories, categoryMap, allTags, showInvestmentCols, showRegularCols, totalCols, layout,
}: {
  item: PreviewItem;
  onReject: (tempId: string) => void;
  onEditSave: (tempId: string, edits: RowEdits) => void;
  isPending: boolean;
  pendingTempId: string | null;
  selected: boolean;
  onToggleSelect: (tempId: string) => void;
  expanded: boolean;
  onToggleExpanded: (tempId: string) => void;
  categories: CategoryResponse[];
  categoryMap: Map<string, CategoryResponse>;
  allTags: TagResponse[];
  showInvestmentCols: boolean;
  showRegularCols: boolean;
  totalCols: number;
  layout: 'row' | 'card';
}) {
  const {
    edits,
    description, setDescription,
    amount, setAmount,
    transactionType, setTransactionType,
    transactionDate, setTransactionDate,
    merchantName, setMerchantName,
    categoryUuid, setCategoryUuid,
    subcategoryUuid, setSubcategoryUuid,
    tagUuids, toggleTag,
    comments, setComments,
    symbol, setSymbol,
    securityType, setSecurityType,
    quantity, setQuantity,
    pricePerShare, setPricePerShare,
    isInvestment,
    suggestedMerchant,
    suggestedCategory,
  } = useRowEdits(item, categoryMap);

  const isThisRowPending = pendingTempId === item.temp_id;
  const disabled = isPending || isThisRowPending;

  const subcategories = categories.filter((c) => c.parent_category_uuid === categoryUuid);

  // Mirror the backend's confirm-time auto-tag (uploads.py:962): rows with a
  // null/empty merchant or no category will pick up the "Needs Review" system
  // tag. Show a heads-up so the user isn't surprised post-import. Investment
  // rows are exempt (no category/merchant on that path).
  const willNeedReview =
    !isInvestment && (!categoryUuid || !merchantName.trim());

  // Belt-and-suspenders for the rare case where the backend left a
  // non-null suggestion through with low confidence (shouldn't happen
  // post-#34 since low-conf categories null out, but cheap insurance).
  const isLowConfidence =
    item.llm_suggestion != null && item.llm_suggestion.confidence < LOW_CONFIDENCE_THRESHOLD;

  function saveEdits(overrides?: Partial<RowEdits>) {
    onEditSave(item.temp_id, overrides ? { ...edits, ...overrides } : edits);
  }

  function handleCategoryChange(val: string) {
    setCategoryUuid(val);
    setSubcategoryUuid('');
  }

  const card = layout === 'card';
  // Table cells use compact fixed widths; cards stack full-width, touch-sized controls.
  const w = (rowClass: string) => (card ? 'w-full' : rowClass);
  const ctl = card ? 'h-9 text-sm' : 'h-7 text-xs';

  const expandButton = (
    <button
      type="button"
      data-touch-target
      onClick={() => onToggleExpanded(item.temp_id)}
      className="text-muted-foreground hover:text-foreground"
      title={expanded ? 'Hide original' : 'View original'}
      aria-label={expanded ? 'Hide original' : 'View original'}
      aria-expanded={expanded}
    >
      {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
    </button>
  );
  const selectBox = (
    <Checkbox
      checked={selected}
      onCheckedChange={() => onToggleSelect(item.temp_id)}
      disabled={disabled}
      aria-label="Select row"
    />
  );
  const dateField = (
    <Input
      value={transactionDate}
      onChange={(e) => setTransactionDate(e.target.value)}
      onBlur={() => saveEdits()}
      className={cn(ctl, w('w-28'))}
      disabled={disabled}
      placeholder="YYYY-MM-DD"
      aria-label="Date"
    />
  );
  const duplicateBadge = item.duplicate_type && item.duplicate_type !== 'unmapped_type' && (
    <Badge
      variant="secondary"
      className="text-[10px] shrink-0 bg-amber-100 text-amber-700 border-amber-200"
      title={
        item.duplicate_info?.existing_transaction
          ? `Duplicate: ${item.duplicate_info.existing_transaction.description} · ${formatCurrency(parseFloat(item.duplicate_info.existing_transaction.total_amount ?? item.duplicate_info.existing_transaction.amount ?? '0'))} · ${item.duplicate_info.existing_transaction.transaction_date}`
          : `Duplicate (${DUPLICATE_TYPE_LABELS[item.duplicate_type] ?? item.duplicate_type})`
      }
    >
      {DUPLICATE_TYPE_LABELS[item.duplicate_type] ?? 'Dup'}
    </Badge>
  );
  const descriptionBlock = (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1.5">
        <Input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          onBlur={() => saveEdits()}
          className={ctl}
          disabled={disabled}
          placeholder="Description"
          aria-label="Description"
        />
        {duplicateBadge}
      </div>
      {!isInvestment && (
        <div className="flex items-center gap-1.5">
          <Input
            value={merchantName}
            onChange={(e) => setMerchantName(e.target.value)}
            onBlur={() => saveEdits()}
            className={cn(card ? ctl : 'h-6 text-xs', 'text-muted-foreground')}
            disabled={disabled}
            placeholder="Merchant (none detected)"
            aria-label="Merchant"
          />
          {item.merchant_source && merchantName.trim() && (
            <MerchantSourceBadge source={item.merchant_source} />
          )}
          {suggestedMerchant && <SuggestedPill />}
        </div>
      )}
      {item.tier_a_suggestion && (
        <TierAProposal
          partnerName={item.tier_a_suggestion.suggested_partner_account_name}
          matchedToken={item.tier_a_suggestion.matched_token}
          currentType={transactionType}
          disabled={disabled}
          onRevert={() => {
            setTransactionType(TIER_A_REVERT_TYPE);
            saveEdits({ transaction_type: TIER_A_REVERT_TYPE });
          }}
          onReapply={() => {
            setTransactionType('TRANSFER_OUT');
            saveEdits({ transaction_type: 'TRANSFER_OUT' });
          }}
        />
      )}
      {willNeedReview && (
        <div
          className="text-[10px] text-amber-700"
          title="Backend will auto-apply the Needs Review system tag at confirm time when category or merchant is blank."
        >
          Will be tagged Needs Review on import
        </div>
      )}
    </div>
  );
  const amountField = (
    <Input
      value={amount}
      onChange={(e) => setAmount(e.target.value)}
      onBlur={() => saveEdits()}
      className={cn(ctl, 'text-right', w('w-24'))}
      disabled={disabled}
      inputMode="decimal"
      aria-label="Amount"
    />
  );
  const symbolField = (
    <Input
      value={symbol}
      onChange={(e) => setSymbol(e.target.value)}
      onBlur={() => saveEdits()}
      className={cn(ctl, w('w-20'))}
      disabled={disabled || !isInvestment}
      placeholder={isInvestment ? 'Symbol' : ''}
      aria-label="Symbol"
    />
  );
  const securityField = (
    <Select value={securityType} onValueChange={(val) => { setSecurityType(val); saveEdits({ security_type: val }); }} disabled={disabled || !isInvestment}>
      <SelectTrigger className={cn(ctl, w('w-28'))} aria-label="Security type">
        <SelectValue placeholder="Security" />
      </SelectTrigger>
      <SelectContent>
        {SECURITY_TYPES.map((t) => (
          <SelectItem key={t} value={t} className="text-xs">{formatTypeLabel(t)}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
  const quantityField = (
    <Input
      value={quantity}
      onChange={(e) => setQuantity(e.target.value)}
      onBlur={() => saveEdits()}
      className={cn(ctl, 'text-right', w('w-16'))}
      disabled={disabled || !isInvestment}
      placeholder={isInvestment ? 'Qty' : ''}
      inputMode="decimal"
      aria-label="Quantity"
    />
  );
  const priceField = (
    <Input
      value={pricePerShare}
      onChange={(e) => setPricePerShare(e.target.value)}
      onBlur={() => saveEdits()}
      className={cn(ctl, 'text-right', w('w-20'))}
      disabled={disabled || !isInvestment}
      placeholder={isInvestment ? 'Price' : ''}
      inputMode="decimal"
      aria-label="Price per share"
    />
  );
  const typeField = (
    <Select value={transactionType} onValueChange={(val) => { setTransactionType(val); saveEdits({ transaction_type: val }); }} disabled={disabled}>
      <SelectTrigger className={cn(ctl, w('w-28'))} aria-label="Type">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {TX_TYPES.map((t) => (
          <SelectItem key={t} value={t} className="text-xs">{formatTypeLabel(t)}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
  const categoryField = (
    <div className="flex items-center gap-1.5">
      <Select value={categoryUuid} onValueChange={(val) => { handleCategoryChange(val); saveEdits({ category_uuid: val, subcategory_uuid: '' }); }} disabled={disabled}>
        <SelectTrigger className={cn(ctl, card ? 'min-w-0 flex-1' : 'w-36')} aria-label="Category">
          <SelectValue placeholder="No category" />
        </SelectTrigger>
        <SelectContent>
          {categories.filter((c) => !c.parent_category_uuid).map((cat) => (
            <SelectItem key={cat.id} value={cat.id} className="text-xs">
              {cat.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {!isInvestment && suggestedCategory && <SuggestedPill />}
    </div>
  );
  const subcategoryField = (
    <Select
      value={subcategoryUuid}
      onValueChange={(val) => { setSubcategoryUuid(val); saveEdits({ subcategory_uuid: val }); }}
      disabled={disabled || subcategories.length === 0}
    >
      <SelectTrigger className={cn(ctl, w('w-36'))} aria-label="Subcategory">
        <SelectValue placeholder="No subcategory" />
      </SelectTrigger>
      <SelectContent>
        {subcategories.map((cat) => (
          <SelectItem key={cat.id} value={cat.id} className="text-xs">{cat.name}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
  const tagsField = !isInvestment && (
    <TagsCell tagUuids={tagUuids} allTags={allTags} onToggle={(uuid) => {
      const newTags = tagUuids.includes(uuid) ? tagUuids.filter((t) => t !== uuid) : [...tagUuids, uuid];
      toggleTag(uuid);
      saveEdits({ tag_uuids: newTags });
    }} disabled={disabled} className={card ? 'h-9 text-sm' : undefined} />
  );
  const commentsField = (
    <Input
      value={comments}
      onChange={(e) => setComments(e.target.value)}
      onBlur={() => saveEdits()}
      className={cn(ctl, w('w-32'))}
      disabled={disabled}
      placeholder="Notes"
      aria-label="Notes"
    />
  );
  const rejectButton = (
    <Button
      size="sm"
      variant="outline"
      className="h-7 text-xs text-destructive data-[card]:h-9 data-[card]:text-sm border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
      disabled={disabled}
      onClick={() => onReject(item.temp_id)}
      title="Reject this item"
      data-card={card || undefined}
    >
      <X className="h-3 w-3 mr-1" />
      Reject
    </Button>
  );
  const flagged = willNeedReview || isLowConfidence;

  if (card) {
    return (
      <li className={cn('space-y-2 rounded-lg border bg-card p-3', flagged && 'border-l-4 border-l-amber-400')}>
        <div className="flex items-center gap-3">
          {selectBox}
          <div className="grid flex-1 grid-cols-2 gap-2">
            {dateField}
            {amountField}
          </div>
        </div>
        {descriptionBlock}
        {isInvestment && (
          <div className="grid grid-cols-2 gap-2">
            {symbolField}
            {securityField}
            {quantityField}
            {priceField}
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          {typeField}
          {!isInvestment ? tagsField : <span />}
          {!isInvestment && categoryField}
          {!isInvestment && subcategoryField}
        </div>
        {commentsField}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onToggleExpanded(item.temp_id)}
            className="inline-flex min-h-11 items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            aria-expanded={expanded}
          >
            {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            {expanded ? 'Hide original' : 'View original'}
          </button>
          {rejectButton}
        </div>
        {expanded && (
          <div className="rounded-md bg-muted/30 p-2">
            <DetailContent item={item} showInvestmentCols={isInvestment} />
          </div>
        )}
      </li>
    );
  }

  return (
    <>
      <TableRow className={cn(flagged && 'border-l-4 border-l-amber-400')}>
        <TableCell>
          <div className="flex items-center gap-1">
            {expandButton}
            {selectBox}
          </div>
        </TableCell>
        <TableCell>{dateField}</TableCell>
        <TableCell>{descriptionBlock}</TableCell>
        <TableCell>{amountField}</TableCell>
        {showInvestmentCols && (
          <>
            <TableCell>{symbolField}</TableCell>
            <TableCell>{securityField}</TableCell>
            <TableCell>{quantityField}</TableCell>
            <TableCell>{priceField}</TableCell>
          </>
        )}
        <TableCell>{typeField}</TableCell>
        {showRegularCols && (
          <>
            <TableCell>{categoryField}</TableCell>
            <TableCell>{subcategoryField}</TableCell>
          </>
        )}
        {/* Tags (not supported for investment transactions) */}
        {showRegularCols && <TableCell>{tagsField}</TableCell>}
        <TableCell>{commentsField}</TableCell>
        <TableCell>{rejectButton}</TableCell>
      </TableRow>
      {expanded && (
        <DetailRow item={item} colSpan={totalCols} showInvestmentCols={showInvestmentCols} />
      )}
    </>
  );
}

export function ReadyToImportTable({ items, onReject, onBulkReject, onEditSave, isPending, pendingTempId }: ReadyToImportTableProps) {
  const { data: categoriesData = [] } = useCategories();
  const categoryMap = buildCategoryMap(categoriesData);
  const { data: allTags = [] } = useTags();
  const wide = useIsWide();

  const showInvestmentCols = items.some((i) => isInvestmentItem(i));
  const showRegularCols = items.some((i) => !isInvestmentItem(i));

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const toggle = useCallback((tempId: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(tempId)) next.delete(tempId); else next.add(tempId);
      return next;
    });
  }, []);

  const toggleExpanded = useCallback((tempId: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(tempId)) next.delete(tempId); else next.add(tempId);
      return next;
    });
  }, []);

  const allSelected = items.length > 0 && items.every((i) => selected.has(i.temp_id));
  const someSelected = selected.size > 0 && !allSelected;

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(items.map((i) => i.temp_id)));
  }

  function handleBulkReject() {
    onBulkReject([...selected]);
    setSelected(new Set());
  }

  if (items.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-4 text-center">
        No items ready to import yet.
      </p>
    );
  }

  // Total column count for the detail-row colSpan.
  // Base: select(1) + Date + Description + Amount + Type + Notes + Actions = 7
  // + investment cols: 4 (Symbol, Security, Qty, Price)
  // + regular cols: 2 (Category, Subcategory) + 1 (Tags)
  const totalCols = 7 + (showInvestmentCols ? 4 : 0) + (showRegularCols ? 3 : 0);

  const bulkBar = selected.size > 0 && (
    <div className="flex items-center gap-2 border-t bg-muted/40 px-4 py-2 max-lg:sticky max-lg:bottom-0 max-lg:rounded-b-md max-lg:border max-lg:bg-background">
      <span className="text-xs text-muted-foreground mr-2">{selected.size} selected</span>
      <Button
        size="sm"
        variant="outline"
        className="h-7 text-xs text-destructive border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
        onClick={handleBulkReject}
        disabled={isPending}
      >
        <X className="h-3 w-3 mr-1" />
        Reject Selected
      </Button>
    </div>
  );

  if (!wide) {
    return (
      <div className="space-y-2">
        <label className="flex min-h-11 items-center gap-3 px-3 text-sm text-muted-foreground">
          <Checkbox
            checked={allSelected ? true : someSelected ? 'indeterminate' : false}
            onCheckedChange={toggleAll}
            disabled={isPending || items.length === 0}
          />
          Select all ({items.length})
        </label>
        <ul className="space-y-2">
          {items.map((item) => (
            <ReadyRow
              key={item.temp_id}
              item={item}
              onReject={onReject}
              onEditSave={onEditSave}
              isPending={isPending}
              pendingTempId={pendingTempId}
              selected={selected.has(item.temp_id)}
              onToggleSelect={toggle}
              expanded={expanded.has(item.temp_id)}
              onToggleExpanded={toggleExpanded}
              categories={categoriesData}
              categoryMap={categoryMap}
              allTags={allTags}
              showInvestmentCols={showInvestmentCols}
              showRegularCols={showRegularCols}
              totalCols={totalCols}
              layout="card"
            />
          ))}
        </ul>
        {bulkBar}
      </div>
    );
  }

  return (
    <div className="rounded-md border">
      <div className="max-h-[calc(100vh-300px)] overflow-x-auto overflow-y-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-14">
                <Checkbox
                  checked={allSelected ? true : someSelected ? 'indeterminate' : false}
                  onCheckedChange={toggleAll}
                  disabled={isPending || items.length === 0}
                />
              </TableHead>
              <TableHead className="w-28">Date</TableHead>
              <TableHead>{showRegularCols ? 'Description / Merchant' : 'Description'}</TableHead>
              <TableHead className="w-28">Amount</TableHead>
              {showInvestmentCols && (
                <>
                  <TableHead className="w-20">Symbol</TableHead>
                  <TableHead className="w-20">Security</TableHead>
                  <TableHead className="w-16">Qty</TableHead>
                  <TableHead className="w-20">Price</TableHead>
                </>
              )}
              <TableHead className="w-32">Type</TableHead>
              {showRegularCols && (
                <>
                  <TableHead className="w-40">Category</TableHead>
                  <TableHead className="w-40">Subcategory</TableHead>
                </>
              )}
              {showRegularCols && <TableHead className="w-36">Tags</TableHead>}
              <TableHead className="w-36">Notes</TableHead>
              <TableHead className="w-28">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <ReadyRow
                key={item.temp_id}
                item={item}
                onReject={onReject}
                onEditSave={onEditSave}
                isPending={isPending}
                pendingTempId={pendingTempId}
                selected={selected.has(item.temp_id)}
                onToggleSelect={toggle}
                expanded={expanded.has(item.temp_id)}
                onToggleExpanded={toggleExpanded}
                categories={categoriesData}
                categoryMap={categoryMap}
                allTags={allTags}
                showInvestmentCols={showInvestmentCols}
                showRegularCols={showRegularCols}
                totalCols={totalCols}
                layout="row"
              />
            ))}
          </TableBody>
        </Table>
      </div>
      {bulkBar}
    </div>
  );
}
