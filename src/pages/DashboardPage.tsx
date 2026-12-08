import { Link } from 'react-router-dom';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { ArrowRight } from 'lucide-react';

import { useAccountStats } from '@/hooks/useAccounts';
import { useTransactions } from '@/hooks/useTransactions';
import { useBudgetMonth, useBudgetMonthPerformance } from '@/hooks/useBudgets';
import { useNetWorthHistory } from '@/hooks/useNetWorthHistory';
import { formatCurrency, formatDate, formatTypeLabel } from '@/lib/format';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

function amountClass(amount: string) {
  return parseFloat(amount) >= 0 ? 'text-green-600' : 'text-red-600';
}

function StatCard({
  title,
  value,
  valueClass,
}: {
  title: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className={`text-xl font-bold sm:text-2xl ${valueClass}`}>{value}</p>
      </CardContent>
    </Card>
  );
}

export function DashboardPage() {
  const { data: stats } = useAccountStats();
  const { data: transactions } = useTransactions({ limit: 5, order_desc: true });
  const now = new Date();
  const { data: budgetMonth } = useBudgetMonth(now.getFullYear(), now.getMonth() + 1);
  const { data: netWorthHistory } = useNetWorthHistory(30);

  const netWorth = parseFloat(stats?.net_worth ?? '0');

  const rawHistory = netWorthHistory?.data ?? [];
  const chartData = rawHistory.map((pt) => ({
    date: formatDate(pt.date, 'MMM d'),
    netWorth: pt.net_worth,
  }));

  const firstVal = rawHistory.length > 0 ? rawHistory[0].net_worth : 0;
  const lastVal = rawHistory.length > 0 ? rawHistory[rawHistory.length - 1].net_worth : 0;
  const trendUp = lastVal >= firstVal;
  const chartColor = trendUp ? '#16a34a' : '#dc2626';

  const hasTemplate = !!budgetMonth?.template;
  const { data: monthPerformance } = useBudgetMonthPerformance(
    now.getFullYear(),
    now.getMonth() + 1,
  );

  return (
    <div className="p-4 space-y-4 sm:p-6 sm:space-y-6">
      <h1 className="text-xl font-bold sm:text-2xl">Dashboard</h1>

      {/* Stats Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 max-sm:[&>:first-child]:col-span-2">
        <StatCard
          title="Net Worth"
          value={formatCurrency(stats?.net_worth ?? '0')}
          valueClass={netWorth >= 0 ? 'text-green-600' : 'text-red-600'}
        />
        <StatCard
          title="Total Assets"
          value={formatCurrency(stats?.total_assets ?? '0')}
          valueClass="text-green-600"
        />
        <StatCard
          title="Total Liabilities"
          value={formatCurrency(stats?.total_liabilities ?? '0')}
          valueClass="text-red-600"
        />
      </div>

      {/* Chart + Budget Row */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Net Worth Chart */}
        <Card className="min-w-0 lg:col-span-2">
          <CardHeader>
            <CardTitle>Net Worth — Last 30 Days</CardTitle>
          </CardHeader>
          <CardContent>
            {chartData.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">
                No history data yet. Run a snapshot to populate the chart.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={chartData} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="netWorthGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={chartColor} stopOpacity={0.2} />
                      <stop offset="95%" stopColor={chartColor} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    tickFormatter={(v: number) =>
                      v >= 1000 || v <= -1000
                        ? `$${(v / 1000).toFixed(0)}k`
                        : `$${v}`
                    }
                    tick={{ fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    width={52}
                  />
                  <Tooltip
                    formatter={(value: number | string | undefined) => [
                      formatCurrency(String(value ?? 0)),
                      'Net Worth',
                    ]}
                    labelStyle={{ fontWeight: 600 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="netWorth"
                    stroke={chartColor}
                    strokeWidth={2}
                    fill="url(#netWorthGrad)"
                    dot={false}
                    activeDot={{ r: 4 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Current Month Budget */}
        <Card>
          <CardHeader>
            <CardTitle>This Month's Budget</CardTitle>
          </CardHeader>
          <CardContent>
            {!hasTemplate ? (
              <p className="text-sm text-muted-foreground">No budget template assigned.</p>
            ) : (
              <div className="space-y-3">
                <p className="text-sm font-semibold">{budgetMonth!.template!.template_name}</p>
                {(monthPerformance ?? []).slice(0, 6).map((item) => {
                  const pct = Math.min(100, item.percentage_used ?? 0);
                  return (
                    <div key={`${item.category_uuid}-${item.subcategory_uuid ?? ''}`} className="space-y-1">
                      <div className="flex justify-between text-xs gap-2">
                        <span className="truncate text-muted-foreground">
                          {item.subcategory_name
                            ? `${item.category_name} > ${item.subcategory_name}`
                            : item.category_name}
                        </span>
                        <span className={`shrink-0 ${item.status === 'over_budget' ? 'text-red-600 font-medium' : ''}`}>
                          {formatCurrency(item.spent_amount)} / {formatCurrency(item.allocated_amount)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-secondary">
                        <div
                          className={`h-1.5 rounded-full transition-all ${
                            item.status === 'over_budget' ? 'bg-red-500' : 'bg-primary'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
                {!monthPerformance && (
                  <p className="text-xs text-muted-foreground">Loading categories...</p>
                )}
                {monthPerformance && monthPerformance.length > 6 && (
                  <p className="text-xs text-muted-foreground pt-1">
                    +{monthPerformance.length - 6} more categories
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Transactions */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle>Recent Transactions</CardTitle>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/transactions">
              View all <ArrowRight className="ml-1 h-4 w-4" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {!transactions || transactions.length === 0 ? (
            <p className="text-sm text-muted-foreground">No transactions yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="pb-2 text-left font-medium text-muted-foreground w-16 sm:w-20">Date</th>
                  <th className="pb-2 text-left font-medium text-muted-foreground">Description</th>
                  <th className="pb-2 text-left font-medium text-muted-foreground w-28 max-sm:hidden">Type</th>
                  <th className="pb-2 text-right font-medium text-muted-foreground w-24 sm:w-28">Amount</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((txn) => (
                  <tr key={txn.id} className="border-b last:border-0">
                    <td className="py-2 text-muted-foreground">
                      {formatDate(txn.transaction_date, 'MMM d')}
                    </td>
                    <td className="py-2 max-w-0 truncate pr-4">
                      <span title={txn.description}>
                        {txn.merchant_name ?? txn.description}
                      </span>
                    </td>
                    <td className="py-2 max-sm:hidden">
                      <Badge variant="outline" className="text-xs">
                        {formatTypeLabel(txn.transaction_type)}
                      </Badge>
                    </td>
                    <td className={`py-2 text-right font-medium tabular-nums ${amountClass(txn.amount)}`}>
                      {formatCurrency(txn.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
