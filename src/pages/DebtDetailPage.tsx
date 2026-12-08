import { useState, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, DollarSign, Percent, CreditCard, Landmark, TrendingUp } from 'lucide-react';
import { useAccounts } from '@/hooks/useAccounts';
import { useDebtPayments } from '@/hooks/useDebt';
import { formatCurrency, formatDate } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PaymentFormDialog } from '@/components/debt/PaymentFormDialog';
import { DeletePaymentDialog } from '@/components/debt/DeletePaymentDialog';
import type { DebtPaymentResponse } from '@/types/debt';

function StatCard({
  title,
  value,
  icon: Icon,
}: {
  title: string;
  value: string;
  icon: React.ElementType;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <p className="text-xl font-bold sm:text-2xl tabular-nums">{value}</p>
      </CardContent>
    </Card>
  );
}

export function DebtDetailPage() {
  const { accountUuid } = useParams<{ accountUuid: string }>();
  const { data: accounts } = useAccounts();
  const { data: payments, isLoading, isError } = useDebtPayments(accountUuid ?? '');

  const account = useMemo(
    () => (accounts ?? []).find((a) => a.id === accountUuid),
    [accounts, accountUuid],
  );

  const [formOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DebtPaymentResponse | null>(null);

  const sortedPayments = useMemo(
    () =>
      [...(payments ?? [])].sort(
        (a, b) => new Date(b.payment_date).getTime() - new Date(a.payment_date).getTime(),
      ),
    [payments],
  );

  if (!account) {
    return (
      <div className="p-4 sm:p-6">
        <Link to="/debt" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4">
          <ArrowLeft className="h-4 w-4" /> Back to Debt
        </Link>
        <p className="text-sm text-muted-foreground">Account not found.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 p-4 sm:gap-6 sm:p-6">
      {/* Header */}
      <div>
        <Link
          to="/debt"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-2"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Debt
        </Link>
        <h1 className="text-xl font-semibold">{account.account_name}</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          {account.institution_name}
        </p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          title={account.account_type === 'LOAN' ? 'Principal Balance' : 'Current Balance'}
          value={formatCurrency(account.balance)}
          icon={DollarSign}
        />
        <StatCard
          title="Interest Rate"
          value={
            account.interest_rate
              ? `${(parseFloat(account.interest_rate) * 100).toFixed(2)}%`
              : '—'
          }
          icon={Percent}
        />
        {account.account_type === 'LOAN' && account.accrued_interest && parseFloat(account.accrued_interest) > 0 ? (
          <StatCard
            title="Accrued Interest"
            value={formatCurrency(account.accrued_interest)}
            icon={TrendingUp}
          />
        ) : (
          <StatCard
            title="Min Payment"
            value={account.minimum_payment ? formatCurrency(account.minimum_payment) : '—'}
            icon={CreditCard}
          />
        )}
        <StatCard
          title="Original Principal"
          value={account.original_principal ? formatCurrency(account.original_principal) : '—'}
          icon={Landmark}
        />
      </div>

      {/* Payment History */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Payment History</CardTitle>
          <Button size="sm" onClick={() => setFormOpen(true)}>
            <Plus className="h-4 w-4 mr-1" /> Record Payment
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading payments...</p>
          ) : isError ? (
            <p className="text-sm text-destructive">Failed to load payments.</p>
          ) : sortedPayments.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              No payments recorded yet.
            </p>
          ) : (
            <>
            <ul className="divide-y md:hidden">
              {sortedPayments.map((p) => (
                <li key={p.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-sm tabular-nums">{formatDate(p.payment_date)}</p>
                      <p className="font-semibold tabular-nums">{formatCurrency(p.payment_amount)}</p>
                    </div>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      Principal {formatCurrency(p.principal_amount)} · Interest{' '}
                      {formatCurrency(p.interest_amount)} · Left{' '}
                      {formatCurrency(p.remaining_balance_after_payment)}
                    </p>
                    {p.description && (
                      <p className="truncate text-xs text-muted-foreground">{p.description}</p>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0"
                    aria-label="Delete payment"
                    onClick={() => setDeleteTarget(p)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
            <Table className="max-md:hidden">
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">Principal</TableHead>
                  <TableHead className="text-right">Interest</TableHead>
                  <TableHead className="text-right">Remaining</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedPayments.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="tabular-nums">
                      {formatDate(p.payment_date)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums font-medium">
                      {formatCurrency(p.payment_amount)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCurrency(p.principal_amount)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCurrency(p.interest_amount)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCurrency(p.remaining_balance_after_payment)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {p.description ?? '—'}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => setDeleteTarget(p)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </>
          )}
        </CardContent>
      </Card>

      <PaymentFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        loanAccountUuid={accountUuid!}
      />
      <DeletePaymentDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        payment={deleteTarget}
      />
    </div>
  );
}
