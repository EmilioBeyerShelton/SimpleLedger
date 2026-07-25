// Public surface of the `settings` Domain — no Queries; every Command
// here is a small state transform, most with no params at all.
import type { Repository } from '@/business/shared/repository';
import { createSetDefaultAccount } from './commands/setDefaultAccount';
import { createLoadDemoData } from './commands/loadDemoData';
import { createClearData } from './commands/clearData';
import { createDismissWelcome } from './commands/dismissWelcome';
import { createKeepDemoData } from './commands/keepDemoData';
import { createSetMainCurrency } from './commands/setMainCurrency';
import { createSetBaseAssetAccount } from './commands/setBaseAssetAccount';
import { createRecordAccountChipSelection } from './commands/recordAccountChipSelection';
import { createSetImportFallbackAccount } from './commands/setImportFallbackAccount';

export function createSettingsCommands(repo: Repository) {
  return {
    setDefaultAccount: createSetDefaultAccount(repo),
    loadDemoData: createLoadDemoData(repo),
    clearData: createClearData(repo),
    dismissWelcome: createDismissWelcome(repo),
    keepDemoData: createKeepDemoData(repo),
    setMainCurrency: createSetMainCurrency(repo),
    setBaseAssetAccount: createSetBaseAssetAccount(repo),
    recordAccountChipSelection: createRecordAccountChipSelection(repo),
    setImportFallbackAccount: createSetImportFallbackAccount(repo)
  };
}
