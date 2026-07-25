// Port of js/components/SettingsView.js — default account, database file
// linking (platform-aware), and manual backup. The always-on store is
// SQLite everywhere now (see ARCHITECTURE.md), and manual backups are raw
// .sqlite3 database snapshots too, on every platform.
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLedgerStore } from '@/business/store/useLedgerStore';
import type { AccountFormPayload } from '@/business/shared/models';
import { AccountPicker } from '@/presentation/components/AccountPicker';
import { AccountPathPicker } from '@/presentation/components/AccountPathPicker';
import { AccountForm } from '@/presentation/components/AccountForm';
import { ConfirmDialog } from '@/presentation/components/ConfirmDialog';
import { Button } from '@/presentation/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/presentation/components/ui/card';
import { Input } from '@/presentation/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle
} from '@/presentation/components/ui/dialog';
import { cn } from '@/infrastructure/utils/cn';
import { toast } from 'sonner';
import { Upload } from 'lucide-react';

const PLATFORM_LABEL: Record<string, string> = {
  web: 'this browser',
  macos: 'this Mac',
  ios: 'this device'
};

export default function SettingsPage() {
  const navigate = useNavigate();
  const data = useLedgerStore(s => s.data)!;
  const adapter = useLedgerStore(s => s.adapter);
  const fileStatus = useLedgerStore(s => s.fileStatus);
  const setDefaultAccount = useLedgerStore(s => s.setDefaultAccount);
  const setMainCurrency = useLedgerStore(s => s.setMainCurrency);
  const setBaseAssetAccount = useLedgerStore(s => s.setBaseAssetAccount);
  const setImportFallbackAccount = useLedgerStore(s => s.setImportFallbackAccount);
  const saveAccount = useLedgerStore(s => s.saveAccount);
  const connectExisting = useLedgerStore(s => s.connectExisting);
  const connectNew = useLedgerStore(s => s.connectNew);
  const reconnect = useLedgerStore(s => s.reconnect);
  const disconnect = useLedgerStore(s => s.disconnect);
  const downloadBackup = useLedgerStore(s => s.downloadBackup);
  const uploadBackup = useLedgerStore(s => s.uploadBackup);
  const loadDemoData = useLedgerStore(s => s.loadDemoData);
  const clearData = useLedgerStore(s => s.clearData);
  const uploadInput = useRef<HTMLInputElement>(null);
  const [showDemoConfirm, setShowDemoConfirm] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [addFallbackAccount, setAddFallbackAccount] = useState(false);

  function handleAddFallbackAccountSave(payload: AccountFormPayload) {
    const result = saveAccount(payload);
    if (!result.ok) {
      alert(result.error);
      return;
    }
    setImportFallbackAccount(payload.id);
    setAddFallbackAccount(false);
    toast('Account added.');
  }

  const platform = adapter?.platform ?? 'web';
  const placeLabel = PLATFORM_LABEL[platform] ?? 'this device';

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (
      !confirm(
        `Replace current data with the contents of "${file.name}"? This overwrites what's stored locally.`
      )
    )
      return;
    const result = await uploadBackup(file);
    if (result.ok) toast(`Loaded data from "${file.name}".`);
    else alert('Could not load file: ' + result.error);
  }

  function handleLoadDemoData() {
    loadDemoData();
    toast('Loaded demo data.');
  }

  function handleClearData() {
    clearData();
    toast('Data cleared.');
  }

  return (
    // Same fixed-header/scrolling-body split as TransactionsPage (see its
    // file comment / ARCHITECTURE.md "Routing") — title stays put, the
    // Card sections scroll.
    <div className="flex h-full min-h-0 flex-col">
      <div className="p-4 pb-3">
        <h2 className="text-xl font-semibold">Settings</h2>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-4 pb-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Default account</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <p className="text-sm text-muted-foreground">
              Pre-selected as "From" whenever you add a new expense.
            </p>
            <AccountPicker
              accounts={data.accounts}
              value={data.settings.defaultAccountId}
              onChange={setDefaultAccount}
              placeholder="Type or pick an account"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Import transactions</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <p className="text-sm text-muted-foreground">
              Bring in transactions from a bank's CSV export — map its columns, then review and
              confirm before anything's saved.
            </p>
            <div>
              <Button size="sm" variant="outline" onClick={() => navigate('/import')}>
                <Upload className="mr-1.5 h-4 w-4" />
                Import from CSV…
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Amounts</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <span className="text-sm text-muted-foreground">
                Appended to every amount shown in the app.
              </span>
              <Input
                value={data.settings.mainCurrency}
                onChange={e => setMainCurrency(e.target.value)}
                placeholder="€"
                className="max-w-24"
              />
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-sm text-muted-foreground">
                Base asset account — expenses leaving this account (or any account on its path) are
                shown negative, everything else positive. Any node on the path works, e.g. "assets"
                covers every account under it, not just one specific account.
              </span>
              <AccountPathPicker
                accounts={data.accounts}
                value={data.settings.baseAssetAccountId ?? ''}
                onChange={path => setBaseAssetAccount(path || null)}
                placeholder="e.g. assets"
                allowClear
                clearLabel="No base account"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Imported transaction fallback account</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <p className="text-sm text-muted-foreground">
              Where a CSV-imported row lands when it doesn't have a mapped "to account" column and
              no existing transaction's title is similar enough to guess from.
            </p>
            <AccountPicker
              accounts={data.accounts}
              value={data.settings.importFallbackAccountId ?? null}
              onChange={setImportFallbackAccount}
              placeholder="Type or pick an account"
              onAddNew={() => setAddFallbackAccount(true)}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Data storage</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              Everything is always saved on {placeLabel} automatically, in a SQLite database.{' '}
              {platform === 'web' &&
                'You can optionally also link a .sqlite3 file on disk — every change is then written there too.'}
              {platform === 'macos' &&
                'You can optionally also link a .sqlite3 file elsewhere on disk — every change is then written there too.'}
              {platform === 'ios' &&
                'You can optionally also mirror a JSON snapshot into the Files app for backup or AirDrop.'}
            </p>

            <div className="flex items-center gap-2 rounded-md border p-3">
              <span
                className={cn(
                  'h-2.5 w-2.5 shrink-0 rounded-full',
                  fileStatus.needsReconnect
                    ? 'bg-amber-500'
                    : fileStatus.linked
                      ? fileStatus.error
                        ? 'bg-destructive'
                        : 'bg-emerald-500'
                      : 'bg-muted-foreground/40'
                )}
              />
              <span className="text-sm">
                {!fileStatus.supported
                  ? "Linking isn't supported in this environment"
                  : fileStatus.needsReconnect
                    ? 'Linked file needs reconnecting'
                    : fileStatus.linked
                      ? fileStatus.error || (
                          <>
                            Linked to <b>{fileStatus.name}</b>
                          </>
                        )
                      : `Not linked — ${placeLabel} storage only`}
              </span>
            </div>

            {fileStatus.supported && (
              <div className="flex flex-wrap gap-2">
                {fileStatus.needsReconnect && (
                  <>
                    <Button size="sm" onClick={() => reconnect()}>
                      Reconnect
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => disconnect()}>
                      Unlink
                    </Button>
                  </>
                )}
                {!fileStatus.needsReconnect && fileStatus.linked && (
                  <>
                    {platform === 'web' || platform === 'macos' ? (
                      <Button size="sm" variant="outline" onClick={() => connectExisting()}>
                        Change file…
                      </Button>
                    ) : null}
                    <Button size="sm" variant="outline" onClick={() => disconnect()}>
                      Unlink
                    </Button>
                  </>
                )}
                {!fileStatus.needsReconnect && !fileStatus.linked && (
                  <>
                    {(platform === 'web' || platform === 'macos') && (
                      <Button size="sm" variant="outline" onClick={() => connectExisting()}>
                        Open existing file…
                      </Button>
                    )}
                    <Button size="sm" variant="outline" onClick={() => connectNew()}>
                      {platform === 'ios' ? 'Start mirroring to Files…' : 'Create new file…'}
                    </Button>
                  </>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Manual backup</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              Save a .sqlite3 snapshot, or load one back in — handy regardless of whether a file is
              linked.
            </p>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => downloadBackup()}>
                {platform === 'ios' ? 'Share backup' : 'Download backup'}
              </Button>
              <Button size="sm" variant="outline" onClick={() => uploadInput.current?.click()}>
                Upload backup
              </Button>
              <input
                ref={uploadInput}
                type="file"
                accept=".sqlite3,.sqlite,.db"
                className="hidden"
                onChange={handleUpload}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Demo data</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              Load sample accounts, two months of expenses, and a budget group — handy for trying
              the app out. This replaces whatever is currently stored.
            </p>
            <div>
              <Button size="sm" variant="outline" onClick={() => setShowDemoConfirm(true)}>
                Load demo data
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Reset</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              Erase everything and start over with only the default accounts. This cannot be undone.
            </p>
            <div>
              <Button size="sm" variant="destructive" onClick={() => setShowClearConfirm(true)}>
                Clear data
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={showDemoConfirm}
        onOpenChange={setShowDemoConfirm}
        title="Load demo data?"
        description="Replaces current data with sample accounts, expenses, and a budget group. This overwrites what's stored locally."
        confirmLabel="Load demo data"
        confirmVariant="default"
        onConfirm={handleLoadDemoData}
      />

      <ConfirmDialog
        open={showClearConfirm}
        onOpenChange={setShowClearConfirm}
        title="Clear all data?"
        description="Erases everything and resets to only the default accounts. This cannot be undone."
        confirmLabel="Clear data"
        confirmVariant="destructive"
        onConfirm={handleClearData}
      />

      <Dialog open={addFallbackAccount} onOpenChange={setAddFallbackAccount}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add account</DialogTitle>
          </DialogHeader>
          <AccountForm
            accounts={data.accounts}
            isDefault={false}
            onSave={handleAddFallbackAccountSave}
            onCancel={() => setAddFallbackAccount(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
