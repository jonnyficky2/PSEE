import * as React from 'react';
import { Search, CheckCircle2, XCircle, Clock, AlertTriangle, RotateCcw, XSquare, Play, Terminal } from 'lucide-react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Spinner } from '../ui/Spinner';
import { useTasks } from '../../context/TaskContext';

export function TaskInspector() {
  const [taskIdInput, setTaskIdInput] = React.useState('');
  const [taskResult, setTaskResult] = React.useState<any>(null);
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [actionMessage, setActionMessage] = React.useState<string | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskIdInput.trim()) return;

    setIsLoading(true);
    setError(null);
    setTaskResult(null);
    setActionMessage(null);

    try {
      const res = await fetch(`/api/tasks?taskId=${encodeURIComponent(taskIdInput.trim())}`);
      if (!res.ok) {
        if (res.status === 404) {
          throw new Error('Task not found in orchestration store.');
        }
        throw new Error(`Failed to fetch task status: ${res.status} ${res.statusText}`);
      }
      const data = await res.json();
      setTaskResult(data);
    } catch (err: any) {
      setError(err?.message || 'Failed to fetch task');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = async (taskId: string) => {
    try {
      setActionMessage(null);
      const res = await fetch(`/api/tasks/${encodeURIComponent(taskId)}/cancel`, { method: 'POST' });
      if (!res.ok) {
        throw new Error(`Failed to cancel task: ${res.status}`);
      }
      const data = await res.json();
      setTaskResult(data);
      setActionMessage('Task successfully cancelled.');
    } catch (err: any) {
      setError(err?.message || 'Failed to cancel task');
    }
  };

  const getStatusBadgeVariant = (status: string): 'default' | 'outline' | 'success' | 'warning' => {
    switch (status) {
      case 'SUCCESS':
      case 'DONE':
        return 'success';
      case 'RUNNING':
        return 'warning';
      case 'FAILED':
      case 'CANCELLED':
      case 'INTERRUPTED':
        return 'warning'; // map to warning for now as destructive is missing
      default:
        return 'outline';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'SUCCESS':
      case 'DONE':
        return <CheckCircle2 className="w-5 h-5 text-emerald-400" />;
      case 'RUNNING':
        return <Spinner className="w-5 h-5 text-amber-400" />;
      case 'FAILED':
        return <XCircle className="w-5 h-5 text-red-400" />;
      case 'CANCELLED':
      case 'INTERRUPTED':
        return <AlertTriangle className="w-5 h-5 text-amber-500" />;
      default:
        return <Clock className="w-5 h-5 text-slate-400" />;
    }
  };

  return (
    <div className="max-w-4xl w-full mx-auto">
      <div className="mb-8">
        <h2 className="text-xl font-bold text-white flex items-center gap-2">
          <Terminal className="w-5 h-5 text-amber-glow" /> Task Status Inspector
        </h2>
        <p className="text-slate-400 text-sm mt-1">Look up and inspect execution lifecycle states by Task ID.</p>
      </div>

      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Lookup Task</CardTitle>
          <CardDescription>Enter the exact Task ID to fetch live execution status and audit metadata.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSearch} className="flex gap-3">
            <div className="flex-1">
              <Input
                placeholder="e.g. task-ref-001"
                value={taskIdInput}
                onChange={(e) => setTaskIdInput(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={isLoading || !taskIdInput.trim()}>
              <Search className="w-4 h-4 mr-2" />
              {isLoading ? 'Searching...' : 'Inspect Task'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {error && (
        <div className="mb-6 p-4 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-center justify-between">
          <span>{error}</span>
        </div>
      )}

      {actionMessage && (
        <div className="mb-6 p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm">
          {actionMessage}
        </div>
      )}

      {taskResult && (
        <Card className="border-amber-glow/30">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {getStatusIcon(taskResult.status)}
                <div>
                  <CardTitle className="text-base font-mono">{taskResult.taskId}</CardTitle>
                  <CardDescription className="text-xs">Execution ID: {taskResult.executionId || 'N/A'}</CardDescription>
                </div>
              </div>
              <Badge variant={getStatusBadgeVariant(taskResult.status)}>
                {taskResult.status}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4 p-4 rounded bg-background border border-border text-xs font-mono">
              <div>
                <span className="text-slate-500 block">Correlation ID:</span>
                <span className="text-slate-200">{taskResult.correlationId}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Current Status:</span>
                <span className="text-slate-200">{taskResult.status}</span>
              </div>
            </div>

            {taskResult.error && (
              <div className="p-4 rounded bg-red-950/20 border border-red-900/30 text-red-300 text-sm">
                <span className="font-semibold block mb-1">Execution Error [{taskResult.error.code}]:</span>
                <p className="font-mono text-xs">{taskResult.error.message}</p>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-4 border-t border-border">
              {taskResult.status === 'RUNNING' && (
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="text-red-400 hover:text-red-300 border-red-500/30"
                  onClick={() => handleCancel(taskResult.taskId)}
                >
                  <XSquare className="w-4 h-4 mr-2" /> Cancel Execution
                </Button>
              )}
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => handleSearch({ preventDefault: () => {} } as any)}
              >
                <RotateCcw className="w-4 h-4 mr-2" /> Refresh Status
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}