import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, History, Upload, X, Layers } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { UploadForm } from '@/components/uploads/UploadForm';
import { DemoSampleButtons } from '@/components/uploads/DemoSampleButtons';
import { PreviewSession } from '@/components/uploads/PreviewSession';
import { LlmStatusPill } from '@/components/uploads/LlmStatusPill';
import { ReconciliationBanner } from '@/components/uploads/ReconciliationBanner';
import { usePreviewSessions, useCancelSession } from '@/hooks/useStatementUpload';
import { formatDateTime } from '@/lib/format';
import { DEMO_MODE } from '@/lib/demo';
import { INSTITUTION_LABELS } from '@/types/uploads';
import type { ConfirmResponse, PreviewResponse, Institution } from '@/types/uploads';

type Step =
  | { kind: 'form' }
  | { kind: 'preview'; sessionId: string }
  | { kind: 'success'; result: ConfirmResponse };

function SuccessBanner({
  result,
  onUploadAnother,
}: {
  result: ConfirmResponse;
  onUploadAnother: () => void;
}) {
  return (
    <div className="max-w-md mx-auto text-center space-y-6 py-8">
      <div className="flex justify-center">
        <div className="rounded-full bg-green-100 p-4">
          <CheckCircle2 className="h-10 w-10 text-green-600" />
        </div>
      </div>
      <div className="space-y-1">
        <h2 className="text-xl font-semibold">Import Complete</h2>
        <p className="text-muted-foreground">
          {result.transactions_created} transaction{result.transactions_created !== 1 ? 's' : ''} imported
          {result.investment_transactions_created > 0 &&
            ` + ${result.investment_transactions_created} investment transaction${result.investment_transactions_created !== 1 ? 's' : ''}`}
          .
        </p>
        {(result.suggestion_accepted ?? 0) + (result.suggestion_overridden ?? 0) > 0 && (
          <p className="text-sm text-muted-foreground">
            Accepted {result.suggestion_accepted ?? 0} AI suggestion{(result.suggestion_accepted ?? 0) !== 1 ? 's' : ''}
            {(result.suggestion_overridden ?? 0) > 0 &&
              `, overrode ${result.suggestion_overridden}`}
            .
          </p>
        )}
        <p className="text-xs text-muted-foreground">Job ID: {result.upload_job_id}</p>
      </div>
      {result.reconciliation_warning && (
        <ReconciliationBanner delta={result.reconciliation?.delta} className="text-left" />
      )}
      <div className="flex flex-wrap justify-center gap-3">
        <Button variant="outline" asChild>
          <Link to="/uploads/history">
            <History className="h-4 w-4 mr-2" />
            View in History
          </Link>
        </Button>
        <Button onClick={onUploadAnother}>
          <Upload className="h-4 w-4 mr-2" />
          Upload Another
        </Button>
      </div>
    </div>
  );
}

function TimeRemaining({ expiresAt }: { expiresAt: string }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const ms = new Date(expiresAt).getTime() - now;
  if (ms <= 0) return <span className="text-xs text-destructive">Expired</span>;

  const mins = Math.floor(ms / 60_000);
  const label = mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`;
  return <span className="text-xs text-muted-foreground">{label} left</span>;
}

function ActiveSessions({ onResume }: { onResume: (sessionId: string) => void }) {
  const { data: sessions, isLoading } = usePreviewSessions();
  const cancelSession = useCancelSession();

  if (isLoading || !sessions?.length) return null;

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="text-base">Active Sessions</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {sessions.map((s) => (
            <div
              key={s.preview_session_id}
              className="flex flex-col gap-3 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="text-sm font-medium break-all">{s.filename}</p>
                <p className="text-xs text-muted-foreground">
                  {INSTITUTION_LABELS[s.institution as Institution] ?? s.institution} · Created{' '}
                  {formatDateTime(s.created_at)}
                </p>
                {s.summary && (
                  <p className="text-xs text-muted-foreground">
                    {s.summary.ready_to_import} ready · {s.summary.rejected} rejected
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <TimeRemaining expiresAt={s.expires_at} />
                <Button size="sm" onClick={() => onResume(s.preview_session_id)}>
                  Resume
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-destructive hover:text-destructive hover:border-destructive"
                  onClick={() => cancelSession.mutate(s.preview_session_id)}
                  disabled={cancelSession.isPending}
                  aria-label="Cancel session"
                >
                  <X className="h-3 w-3" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function UploadsPage() {
  const [step, setStep] = useState<Step>({ kind: 'form' });

  function handlePreviewReady(preview: PreviewResponse) {
    setStep({ kind: 'preview', sessionId: preview.preview_session_id });
  }

  function handleConfirmed(result: ConfirmResponse) {
    setStep({ kind: 'success', result });
  }

  function handleCancel() {
    setStep({ kind: 'form' });
  }

  return (
    <div className="p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 sm:mb-6">
        <div>
          <h1 className="text-xl font-semibold">Uploads</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Import bank and brokerage statements.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!DEMO_MODE && (
            <Button size="sm" variant="outline" asChild>
              <Link to="/onboarding">
                <Layers className="mr-1 h-4 w-4" />
                Bulk import
              </Link>
            </Button>
          )}
          <Button size="sm" variant="outline" asChild>
            <Link to="/uploads/history">
              <History className="mr-1 h-4 w-4" />
              History
            </Link>
          </Button>
        </div>
      </div>

      {step.kind === 'form' && (
        <>
          <div className="mb-4">
            <LlmStatusPill />
          </div>
          <ActiveSessions onResume={(id) => setStep({ kind: 'preview', sessionId: id })} />
          {DEMO_MODE ? (
            <DemoSampleButtons onPreviewReady={handlePreviewReady} />
          ) : (
            <UploadForm onPreviewReady={handlePreviewReady} />
          )}
        </>
      )}

      {step.kind === 'preview' && (
        <PreviewSession
          sessionId={step.sessionId}
          onCancel={handleCancel}
          onConfirmed={handleConfirmed}
        />
      )}

      {step.kind === 'success' && (
        <SuccessBanner
          result={step.result}
          onUploadAnother={() => setStep({ kind: 'form' })}
        />
      )}
    </div>
  );
}
