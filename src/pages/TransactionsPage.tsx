import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, X, Tag, Scissors, CalendarRange, Link2, MoreHorizontal, ChevronUp, ChevronDown, ArrowLeftRight, AlertCircle, SlidersHorizontal } from 'lucide-react';
import { useTransactions, useTransactionStats } from '@/hooks/useTransactions';
import { useAccounts } from '@/hooks/useAccounts';
import { useCategories } from '@/hooks/useCategories';
import { useTags, useRemoveTagFromTransaction } from '@/hooks/useTags';
import { useTransferSuggestions, useTransferOrphans } from '@/hooks/useTransferSuggestions';
import { formatCurrency, formatDate, formatTypeLabel } from '@/lib/format';
import { TransactionFormDialog } from '@/components/transactions/TransactionFormDialog';
import { DeleteTransactionDialog } from '@/components/transactions/DeleteTransactionDialog';
import { ManageTagsDialog } from '@/components/tags/ManageTagsDialog';
import { SplitCategoryDialog } from '@/components/transactions/SplitCategoryDialog';
import { AmortizationDialog } from '@/components/transactions/AmortizationDialog';
import { RelationshipDialog } from '@/components/transactions/RelationshipDialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { MultiSelect } from '@/components/ui/multi-select';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useDevVariants } from '@/lib/devVariants';
import type { TransactionFilters, TransactionResponse, TransactionType } from '@/types/transactions';

const TRANSACTION_TYPES = [
  'PURCHASE',
  'WITHDRAWAL',
  'FEE',
  'DEPOSIT',
  'CREDIT',
  'INTEREST',
  'TRANSFER_IN',
  'TRANSFER_OUT',
] as const;

const EXPENSE_TYPES = new Set(['PURCHASE', 'WITHDRAWAL', 'FEE']);

const LIMIT = 50;

const SORT_OPTIONS = [
  { value: 'transaction_date', label: 'Date' },
  { value: 'amount', label: 'Amount' },
  { value: 'description', label: 'Description' },
  { value: 'merchant_name', label: 'Merchant' },
  { value: 'category_uuid', label: 'Category' },
  { value: 'account_uuid', label: 'Account' },
  { value: 'transaction_type', label: 'Type' },
];

function SortIcon({ active, desc }: { active: boolean; desc: boolean }) {
  if (!active) return null;
  return desc ? (
    <ChevronDown className="ml-1 inline h-3.5 w-3.5" />
  ) : (
    <ChevronUp className="ml-1 inline h-3.5 w-3.5" />
  );
}

const EMPTY_FILTERS: TransactionFilters = {
  account_uuid: undefined,
  category_uuid: undefined,
  subcategory_uuid: undefined,
  tag_uuid: undefined,
  transaction_type: undefined,
  date_from: undefined,
  date_to: undefined,
  description_search: undefined,
};

// Frozen key columns for the horizontal-scroll table on phones (PW-152 option A).
const FROZEN_DATE =
  'max-md:sticky max-md:left-0 max-md:z-10 max-md:w-24 max-md:min-w-24 max-md:bg-background';
const FROZEN_DESC =
  'max-md:sticky max-md:left-24 max-md:z-10 max-md:max-w-36 max-md:min-w-36 max-md:bg-background max-md:shadow-[inset_-1px_0_0_var(--border),6px_0_8px_-6px_rgb(0_0_0_/_0.5)]';

function TransferFlag({
  flag,
  onClick,
}: {
  flag: 'suggestion' | 'orphan' | undefined;
  onClick: () => void;
}) {
  if (flag === 'suggestion') {
    return (
      <button
        type="button"
        data-touch-target
        onClick={onClick}
        className="text-amber-600 hover:text-amber-700"
        title="Pending transfer suggestion — open inbox"
        aria-label="Pending transfer suggestion — open inbox"
      >
        <ArrowLeftRight className="h-3.5 w-3.5" />
      </button>
    );
  }
  if (flag === 'orphan') {
    return (
      <button
        type="button"
        data-touch-target
        onClick={onClick}
        className="text-muted-foreground hover:text-foreground"
        title="Orphan transfer — open inbox"
        aria-label="Orphan transfer — open inbox"
      >
        <AlertCircle className="h-3.5 w-3.5" />
      </button>
    );
  }
  return null;
}

function RowActions({
  tx,
  onEdit,
  onDelete,
  onTags,
  onSplit,
  onAmortize,
  onRelationships,
}: {
  tx: TransactionResponse;
  onEdit: () => void;
  onDelete: () => void;
  onTags: () => void;
  onSplit: () => void;
  onAmortize: () => void;
  onRelationships: () => void;
}) {
  return (
    <div className="flex items-center gap-1">
      <Button size="icon" variant="ghost" className="h-7 w-7" title="Edit" aria-label="Edit" onClick={onEdit}>
        <Pencil className="h-3.5 w-3.5" />
      </Button>
      <Button
        size="icon"
        variant="ghost"
        className="h-7 w-7 text-destructive hover:text-destructive"
        title="Delete"
        aria-label="Delete"
        onClick={onDelete}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon" variant="ghost" className="h-7 w-7" aria-label="More actions">
            <MoreHorizontal className="h-3.5 w-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={onTags}>
            <Tag className="mr-2 h-3.5 w-3.5" />
            Manage Tags
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onSplit}>
            <Scissors className="mr-2 h-3.5 w-3.5" />
            Split Categories
          </DropdownMenuItem>
          {!tx.split_allocations?.length && (
            <DropdownMenuItem onClick={onAmortize}>
              <CalendarRange className="mr-2 h-3.5 w-3.5" />
              Amortize
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={onRelationships}>
            <Link2 className="mr-2 h-3.5 w-3.5" />
            Relationships
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function amountClass(tx: TransactionResponse) {
  if (tx.transaction_type === 'TRANSFER_IN' || tx.transaction_type === 'TRANSFER_OUT') {
    return 'text-muted-foreground';
  }
  return EXPENSE_TYPES.has(tx.transaction_type) ? 'text-red-500' : 'text-green-600';
}

function formatAmount(tx: TransactionResponse) {
  return EXPENSE_TYPES.has(tx.transaction_type)
    ? `−${formatCurrency(tx.amount)}`
    : formatCurrency(tx.amount);
}

/** Stacked card for one transaction on phones (PW-152 option B). */
function TransactionCard({
  tx,
  accountName,
  transferFlag,
  onInbox,
  onRemoveTag,
  removingTag,
  actions,
}: {
  tx: TransactionResponse;
  accountName: string | undefined;
  transferFlag: 'suggestion' | 'orphan' | undefined;
  onInbox: () => void;
  onRemoveTag: (tagId: string) => void;
  removingTag: boolean;
  actions: React.ReactNode;
}) {
  const category = tx.split_allocations?.length
    ? `Split (${tx.split_allocations.length})`
    : [tx.category?.name, tx.subcategory?.name].filter(Boolean).join(' › ') || 'Uncategorized';
  return (
    <li className="rounded-lg border bg-card p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{tx.merchant_name ?? tx.description}</p>
          {tx.merchant_name && (
            <p className="truncate text-xs text-muted-foreground">{tx.description}</p>
          )}
        </div>
        <p className={`shrink-0 text-sm font-semibold tabular-nums ${amountClass(tx)}`}>
          {formatAmount(tx)}
        </p>
      </div>
      <p className="mt-1 truncate text-xs text-muted-foreground">
        {formatDate(tx.transaction_date)} · {accountName ?? '—'} · {category}
      </p>
      {tx.comments && (
        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground italic">{tx.comments}</p>
      )}
      <div className="mt-2 flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          <Badge variant="secondary" className="text-xs">
            {formatTypeLabel(tx.transaction_type)}
          </Badge>
          <TransferFlag flag={transferFlag} onClick={onInbox} />
          {(tx.tags ?? []).map((tag) => (
            <span
              key={tag.id}
              className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-medium"
              style={{ backgroundColor: tag.color, color: '#fff' }}
            >
              {tag.tag_name}
              <button
                type="button"
                data-touch-target
                onClick={() => onRemoveTag(tag.id)}
                disabled={removingTag}
                className="ml-0.5 rounded-full hover:bg-white/20 cursor-pointer disabled:opacity-50"
                aria-label={`Remove ${tag.tag_name}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
        <div className="shrink-0">{actions}</div>
      </div>
    </li>
  );
}

export function TransactionsPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(0);
  const [filters, setFilters] = useState<TransactionFilters>(EMPTY_FILTERS);
  const [pendingSearch, setPendingSearch] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { table: tableVariant } = useDevVariants();
  const cards = tableVariant === 'cards';
  const frozen = tableVariant === 'scroll';

  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<TransactionResponse | undefined>();
  const [deleteTarget, setDeleteTarget] = useState<TransactionResponse | null>(null);
  const [tagsTargetId, setTagsTargetId] = useState<string | null>(null);
  const [splitTarget, setSplitTarget] = useState<TransactionResponse | null>(null);
  const [amortizeTarget, setAmortizeTarget] = useState<TransactionResponse | null>(null);
  const [relationshipTarget, setRelationshipTarget] = useState<TransactionResponse | null>(null);
  const [sortBy, setSortBy] = useState('transaction_date');
  const [sortDesc, setSortDesc] = useState(true);

  const activeFilters: TransactionFilters = {
    ...filters,
    skip: page * LIMIT,
    limit: LIMIT,
    order_by: sortBy,
    order_desc: sortDesc,
  };

  const { data: transactions, isLoading, isError } = useTransactions(activeFilters);
  const { data: stats } = useTransactionStats(filters);
  const { data: accounts } = useAccounts();
  const { data: categories } = useCategories();
  const { data: tags } = useTags();
  const { data: suggestions } = useTransferSuggestions();
  const { data: orphans } = useTransferOrphans();
  const removeTagMutation = useRemoveTagFromTransaction();

  // Map of TRANSFER_IN/OUT transaction IDs to their inbox state.
  // suggestion = part of a pending pair; orphan = no partner anywhere.
  // Suggestion wins when a tx is in both (the orphans endpoint filters out
  // rows that have a suggestion, but be defensive).
  const transferRowFlags = useMemo(() => {
    const map = new Map<string, 'suggestion' | 'orphan'>();
    for (const o of orphans ?? []) map.set(o.id, 'orphan');
    for (const s of suggestions ?? []) {
      map.set(s.out_side.id, 'suggestion');
      map.set(s.in_side.id, 'suggestion');
    }
    return map;
  }, [suggestions, orphans]);

  function goToInbox() {
    navigate('/inbox');
  }

  const accountMap = new Map((accounts ?? []).map((a) => [a.id, a.account_name]));
  const allCategories = categories ?? [];
  const parentCategories = allCategories.filter((c) => !c.parent_category_uuid);
  const subcategoryOptions = allCategories.filter(
    (c) => c.parent_category_uuid && filters.category_uuid?.includes(c.parent_category_uuid)
  );

  const totalCount = stats?.total_count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / LIMIT));
  const rangeStart = totalCount === 0 ? 0 : page * LIMIT + 1;
  const rangeEnd = Math.min((page + 1) * LIMIT, totalCount);

  // Reset to page 0 when filters change
  const [prevFilters, setPrevFilters] = useState(filters);
  if (filters !== prevFilters) {
    setPrevFilters(filters);
    setPage(0);
  }

  function setFilter<K extends keyof TransactionFilters>(key: K, value: TransactionFilters[K]) {
    setFilters((prev) => ({ ...prev, [key]: value || undefined }));
  }

  function clearFilters() {
    setFilters(EMPTY_FILTERS);
    setPendingSearch('');
  }

  function openCreate() {
    setEditTarget(undefined);
    setFormOpen(true);
  }

  function openEdit(tx: TransactionResponse) {
    setEditTarget(tx);
    setFormOpen(true);
  }

  function toggleSort(column: string) {
    if (sortBy === column) {
      setSortDesc((d) => !d);
    } else {
      setSortBy(column);
      setSortDesc(true);
    }
    setPage(0);
  }

  const net = stats ? parseFloat(stats.net) : 0;
  const activeFilterCount = Object.entries(filters).filter(
    ([key, v]) => key !== 'description_search' && (Array.isArray(v) ? v.length > 0 : !!v)
  ).length;

  return (
    <div className="flex flex-col gap-4 p-4 sm:gap-6 sm:p-6">
      {/* Stats bar */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Income
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold sm:text-2xl text-green-600">
              {stats ? formatCurrency(stats.total_income) : '—'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Expenses
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold sm:text-2xl text-red-500">
              {stats
                ? formatCurrency(String(Math.abs(parseFloat(stats.total_expenses))))
                : '—'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-sm font-medium text-muted-foreground">Net</CardTitle>
          </CardHeader>
          <CardContent>
            <p className={`text-xl font-bold sm:text-2xl ${net >= 0 ? 'text-green-600' : 'text-red-500'}`}>
              {stats ? formatCurrency(stats.net) : '—'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Transactions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold sm:text-2xl">{stats ? totalCount.toLocaleString() : '—'}</p>
          </CardContent>
        </Card>
      </div>

      {/* Header + Add button */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Transactions</h1>
        <Button size="sm" onClick={openCreate}>
          <Plus className="mr-1 h-4 w-4" />
          Add Transaction
        </Button>
      </div>

      {/* Filter bar: search always visible; the rest folds away on phones */}
      <div className="flex gap-2 sm:hidden">
        <Input
          className="flex-1"
          placeholder="Search description..."
          value={pendingSearch}
          onChange={(e) => setPendingSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              setFilter('description_search', pendingSearch || undefined);
            }
          }}
          onBlur={() => setFilter('description_search', pendingSearch || undefined)}
        />
        <Button
          variant="outline"
          className="shrink-0"
          onClick={() => setFiltersOpen((o) => !o)}
          aria-expanded={filtersOpen}
        >
          <SlidersHorizontal className="h-4 w-4" />
          Filters{activeFilterCount > 0 && ` (${activeFilterCount})`}
        </Button>
      </div>
      <div
        className={`grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center ${filtersOpen ? 'grid' : 'hidden'}`}
      >
        <MultiSelect
          className="w-full sm:w-44"
          placeholder="All accounts"
          options={(accounts ?? [])
            .filter((a) => a.account_type !== 'INVESTMENT')
            .map((a) => ({ value: a.id, label: a.account_name }))}
          value={filters.account_uuid ?? []}
          onChange={(selected) =>
            setFilters((prev) => ({
              ...prev,
              account_uuid: selected.length ? selected : undefined,
            }))
          }
        />

        <MultiSelect
          className="w-full sm:w-40"
          placeholder="All types"
          options={TRANSACTION_TYPES.map((t) => ({ value: t, label: formatTypeLabel(t) }))}
          value={filters.transaction_type ?? []}
          onChange={(selected) =>
            setFilters((prev) => ({
              ...prev,
              transaction_type: selected.length ? (selected as TransactionType[]) : undefined,
            }))
          }
        />

        <MultiSelect
          className="w-full sm:w-44"
          placeholder="All categories"
          options={parentCategories.map((c) => ({ value: c.id, label: c.name }))}
          value={filters.category_uuid ?? []}
          onChange={(selected) => {
            const removedCategories = (filters.category_uuid ?? []).filter(
              (id) => !selected.includes(id)
            );
            const filteredSubs = (filters.subcategory_uuid ?? []).filter((subId) => {
              const sub = allCategories.find((c) => c.id === subId);
              return sub && !removedCategories.includes(sub.parent_category_uuid!);
            });
            setFilters((prev) => ({
              ...prev,
              category_uuid: selected.length ? selected : undefined,
              subcategory_uuid: filteredSubs.length ? filteredSubs : undefined,
            }));
          }}
        />

        <MultiSelect
          className="w-full sm:w-44"
          placeholder="All subcategories"
          options={subcategoryOptions.map((c) => ({ value: c.id, label: c.name }))}
          value={filters.subcategory_uuid ?? []}
          onChange={(selected) =>
            setFilters((prev) => ({
              ...prev,
              subcategory_uuid: selected.length ? selected : undefined,
            }))
          }
          disabled={!filters.category_uuid?.length || subcategoryOptions.length === 0}
        />

        <MultiSelect
          className="w-full sm:w-40"
          placeholder="All tags"
          options={(tags ?? []).map((t) => ({
            value: t.id,
            label: t.tag_name,
            color: t.color,
          }))}
          value={filters.tag_uuid ?? []}
          onChange={(selected) =>
            setFilters((prev) => ({
              ...prev,
              tag_uuid: selected.length ? selected : undefined,
            }))
          }
        />

        <Input
          type="date"
          className="w-full sm:w-36"
          value={filters.date_from ?? ''}
          onChange={(e) => setFilter('date_from', e.target.value || undefined)}
          placeholder="From"
        />
        <Input
          type="date"
          className="w-full sm:w-36"
          value={filters.date_to ?? ''}
          onChange={(e) => setFilter('date_to', e.target.value || undefined)}
          placeholder="To"
        />

        <Input
          className="hidden sm:block sm:w-48"
          placeholder="Search description..."
          value={pendingSearch}
          onChange={(e) => setPendingSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              setFilter('description_search', pendingSearch || undefined);
            }
          }}
          onBlur={() => setFilter('description_search', pendingSearch || undefined)}
        />

        <Button variant="ghost" size="sm" className="max-sm:h-11" onClick={clearFilters}>
          <X className="mr-1 h-3.5 w-3.5" />
          Clear
        </Button>
      </div>

      {/* Table */}
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading transactions...</p>
      ) : isError ? (
        <p className="text-sm text-destructive">
          Failed to load transactions. Make sure the API is running at{' '}
          <code className="font-mono">http://localhost:8000</code>.
        </p>
      ) : !transactions?.length ? (
        <p className="text-sm text-muted-foreground">No transactions found.</p>
      ) : (
        <>
        {cards && (
          <div className="flex items-center gap-2 md:hidden">
            <span className="text-sm text-muted-foreground">Sort</span>
            <Select
              value={sortBy}
              onValueChange={(v) => {
                setSortBy(v);
                setPage(0);
              }}
            >
              <SelectTrigger className="flex-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              className="shrink-0"
              onClick={() => {
                setSortDesc((d) => !d);
                setPage(0);
              }}
              aria-label={sortDesc ? 'Sorted descending' : 'Sorted ascending'}
            >
              {sortDesc ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
              {sortDesc ? 'Desc' : 'Asc'}
            </Button>
          </div>
        )}
        {cards && (
          <ul className="flex flex-col gap-2 md:hidden">
            {transactions.map((tx) => (
              <TransactionCard
                key={tx.id}
                tx={tx}
                accountName={accountMap.get(tx.account_uuid)}
                transferFlag={transferRowFlags.get(tx.id)}
                onInbox={goToInbox}
                onRemoveTag={(tagId) =>
                  removeTagMutation.mutate({ transaction_uuid: tx.id, tag_uuid: tagId })
                }
                removingTag={removeTagMutation.isPending}
                actions={
                  <RowActions
                    tx={tx}
                    onEdit={() => openEdit(tx)}
                    onDelete={() => setDeleteTarget(tx)}
                    onTags={() => setTagsTargetId(tx.id)}
                    onSplit={() => setSplitTarget(tx)}
                    onAmortize={() => setAmortizeTarget(tx)}
                    onRelationships={() => setRelationshipTarget(tx)}
                  />
                }
              />
            ))}
          </ul>
        )}
        <div className={`rounded-md border ${cards ? 'hidden md:block' : ''}`}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className={`cursor-pointer select-none ${frozen ? FROZEN_DATE : ''}`} onClick={() => toggleSort('transaction_date')}>
                  Date<SortIcon active={sortBy === 'transaction_date'} desc={sortDesc} />
                </TableHead>
                <TableHead className={`cursor-pointer select-none ${frozen ? FROZEN_DESC : ''}`} onClick={() => toggleSort('description')}>
                  Description<SortIcon active={sortBy === 'description'} desc={sortDesc} />
                </TableHead>
                <TableHead className="cursor-pointer select-none" onClick={() => toggleSort('merchant_name')}>
                  Merchant<SortIcon active={sortBy === 'merchant_name'} desc={sortDesc} />
                </TableHead>
                <TableHead className="cursor-pointer select-none" onClick={() => toggleSort('account_uuid')}>
                  Account<SortIcon active={sortBy === 'account_uuid'} desc={sortDesc} />
                </TableHead>
                <TableHead className="cursor-pointer select-none" onClick={() => toggleSort('category_uuid')}>
                  Category<SortIcon active={sortBy === 'category_uuid'} desc={sortDesc} />
                </TableHead>
                <TableHead>Subcategory</TableHead>
                <TableHead>Tags</TableHead>
                <TableHead className="cursor-pointer select-none text-right" onClick={() => toggleSort('amount')}>
                  Amount<SortIcon active={sortBy === 'amount'} desc={sortDesc} />
                </TableHead>
                <TableHead className="cursor-pointer select-none" onClick={() => toggleSort('transaction_type')}>
                  Type<SortIcon active={sortBy === 'transaction_type'} desc={sortDesc} />
                </TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Comments</TableHead>
                <TableHead className="w-[80px]" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {transactions.map((tx) => {
                return (
                  <TableRow key={tx.id}>
                    <TableCell className={`whitespace-nowrap text-sm ${frozen ? FROZEN_DATE : ''}`}>
                      {formatDate(tx.transaction_date)}
                    </TableCell>
                    <TableCell className={`max-w-[200px] truncate ${frozen ? FROZEN_DESC : ''}`} title={tx.description}>{tx.description}</TableCell>
                    <TableCell className="text-sm text-muted-foreground" title={tx.merchant_name ?? undefined}>
                      {tx.merchant_name ?? '—'}
                    </TableCell>
                    <TableCell className="text-sm" title={accountMap.get(tx.account_uuid) ?? undefined}>
                      {accountMap.get(tx.account_uuid) ?? '—'}
                    </TableCell>
                    <TableCell className="text-sm">
                      {tx.split_allocations?.length > 0 ? (
                        <Badge variant="secondary" className="text-xs">
                          Split ({tx.split_allocations.length})
                        </Badge>
                      ) : (
                        tx.category?.name ?? '—'
                      )}
                    </TableCell>
                    <TableCell className="text-sm">
                      {tx.split_allocations?.length > 0 ? '—' : tx.subcategory?.name ?? '—'}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {(tx.tags ?? []).map((tag) => (
                          <span
                            key={tag.id}
                            className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-medium"
                            style={{
                              backgroundColor: tag.color,
                              color: '#fff',
                            }}
                          >
                            {tag.tag_name}
                            <button
                              type="button"
                              onClick={() => removeTagMutation.mutate({ transaction_uuid: tx.id, tag_uuid: tag.id })}
                              disabled={removeTagMutation.isPending}
                              data-touch-target
                              className="ml-0.5 rounded-full hover:bg-white/20 cursor-pointer disabled:opacity-50"
                              aria-label={`Remove ${tag.tag_name}`}
                              title={tag.is_system ? `Remove ${tag.tag_name} from this transaction` : 'Remove tag'}
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className={`text-right font-medium tabular-nums ${amountClass(tx)}`}>
                      {formatAmount(tx)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Badge variant="secondary">{formatTypeLabel(tx.transaction_type)}</Badge>
                        <TransferFlag flag={transferRowFlags.get(tx.id)} onClick={goToInbox} />
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">
                        {tx.source_type}
                      </Badge>
                    </TableCell>
                    <TableCell
                      className="max-w-[160px] truncate text-sm text-muted-foreground"
                      title={tx.comments ?? undefined}
                    >
                      {tx.comments ?? '—'}
                    </TableCell>
                    <TableCell>
                      <RowActions
                        tx={tx}
                        onEdit={() => openEdit(tx)}
                        onDelete={() => setDeleteTarget(tx)}
                        onTags={() => setTagsTargetId(tx.id)}
                        onSplit={() => setSplitTarget(tx)}
                        onAmortize={() => setAmortizeTarget(tx)}
                        onRelationships={() => setRelationshipTarget(tx)}
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        </>
      )}

      {/* Pagination */}
      {totalCount > 0 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Showing {rangeStart}–{rangeEnd} of {totalCount.toLocaleString()}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page === 0}
              onClick={() => setPage((p) => p - 1)}
            >
              Prev
            </Button>
            <span>
              Page {page + 1} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages - 1}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      <TransactionFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        transaction={editTarget}
      />
      <DeleteTransactionDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        transaction={deleteTarget}
      />
      <ManageTagsDialog
        open={!!tagsTargetId}
        onOpenChange={(open) => { if (!open) setTagsTargetId(null); }}
        transactionId={tagsTargetId}
        allTags={tags ?? []}
      />
      <SplitCategoryDialog
        open={!!splitTarget}
        onOpenChange={(open) => { if (!open) setSplitTarget(null); }}
        transaction={splitTarget}
      />
      <AmortizationDialog
        open={!!amortizeTarget}
        onOpenChange={(open) => { if (!open) setAmortizeTarget(null); }}
        transaction={amortizeTarget}
      />
      <RelationshipDialog
        open={!!relationshipTarget}
        onOpenChange={(open) => { if (!open) setRelationshipTarget(null); }}
        transaction={relationshipTarget}
      />
    </div>
  );
}
