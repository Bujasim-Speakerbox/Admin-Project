import React, { useEffect, useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  X,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Copy,
  Check,
  Code2,
  UploadCloud,
  Unlink,
  Loader2,
  Link2,
  Trash2,
} from 'lucide-react';
import { isValidAppsScriptUrl } from '../../services/googleSheetsSync';
import {
  generateGoogleAppsScript,
  generateWebAppEndpointSnippet,
} from '../../utils/appsScriptTemplate';

export type SheetConnectionStatus =
  | 'disconnected'
  | 'loading'
  | 'connected'
  | 'needs_setup';

interface GoogleSheetsModalProps {
  isOpen: boolean;
  onClose: () => void;
  webAppUrl: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  missingTabs: string[];
  unfetchedTabs?: string[];
  initialTab?: 'connect' | 'webapp_code' | 'full_code';
  sheetStatus: SheetConnectionStatus;
  lastSyncedAt: string | null;
  onConnectWebAppUrl: (url: string) => Promise<void>;
  onDisconnectSheet: () => void;
  onRefreshFromSheet: () => Promise<void>;
  onPushCurrentDataToSheet: () => Promise<void>;
  onClearAllData: () => void;
}

export const GoogleSheetsModal: React.FC<GoogleSheetsModalProps> = ({
  isOpen,
  onClose,
  webAppUrl,
  spreadsheetTitle,
  spreadsheetUrl,
  missingTabs,
  unfetchedTabs = [],
  initialTab = 'connect',
  sheetStatus,
  lastSyncedAt,
  onConnectWebAppUrl,
  onDisconnectSheet,
  onRefreshFromSheet,
  onPushCurrentDataToSheet,
  onClearAllData,
}) => {
  const [activeModalTab, setActiveModalTab] = useState<'connect' | 'webapp_code' | 'full_code'>(initialTab);
  const [urlInput, setUrlInput] = useState(webAppUrl || '');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isPushing, setIsPushing] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'snippet' | 'full' | 'synclink' | null>(null);

  const webAppSnippet = useMemo(() => generateWebAppEndpointSnippet(), []);
  const fullAppsScriptCode = useMemo(() => generateGoogleAppsScript(), []);

  useEffect(() => {
    if (isOpen) {
      setActiveModalTab(initialTab);
      setUrlInput(webAppUrl || '');
      setErrorMsg(null);
    }
  }, [isOpen, webAppUrl, initialTab]);

  if (!isOpen) return null;

  const handleConnectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!isValidAppsScriptUrl(trimmed)) {
      setErrorMsg(
        'Please paste your deployed Apps Script Web App URL (starts with https://script.google.com/macros/s/.../exec).'
      );
      return;
    }

    setIsConnecting(true);
    setErrorMsg(null);
    try {
      await onConnectWebAppUrl(trimmed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to connect to Web App URL.');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleRefreshClick = async () => {
    setIsRefreshing(true);
    setErrorMsg(null);
    try {
      await onRefreshFromSheet();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Refresh failed.');
    } finally {
      setIsRefreshing(false);
    }
  };

  const handlePushClick = async () => {
    setIsPushing(true);
    setErrorMsg(null);
    try {
      await onPushCurrentDataToSheet();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to push data to sheet.');
    } finally {
      setIsPushing(false);
    }
  };

  const handleCopy = async (text: string, which: 'snippet' | 'full' | 'synclink') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(which);
      setTimeout(() => setCopiedKey(null), 2500);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const crossDeviceSyncLink = webAppUrl
    ? `${window.location.origin}${window.location.pathname}?sheet=${encodeURIComponent(webAppUrl)}`
    : '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div
        id="google-sheets-modal"
        className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-zinc-200 animate-fadeIn"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-200 bg-zinc-50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-black">
                Google Sheet Sync (No Google Login Needed)
              </h3>
              <p className="text-xs font-medium text-zinc-500">
                Connect your Google Sheet via Apps Script Web App URL &amp; preset passcode
              </p>
            </div>
          </div>
          <button
            id="close-sheets-modal-btn"
            type="button"
            onClick={onClose}
            className="text-zinc-400 hover:text-black p-1.5 rounded-lg hover:bg-zinc-200 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Sub-Tabs */}
        <div className="px-6 border-b border-zinc-200 bg-zinc-50 flex items-center gap-6 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveModalTab('connect')}
            className={`py-3 text-xs font-bold border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeModalTab === 'connect'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-zinc-500 hover:text-black'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Connect Web App URL</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveModalTab('webapp_code')}
            className={`py-3 text-xs font-bold border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeModalTab === 'webapp_code'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-zinc-500 hover:text-black'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>Next Step: Web App Code (.gs)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveModalTab('full_code')}
            className={`py-3 text-xs font-bold border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeModalTab === 'full_code'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-zinc-500 hover:text-black'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Full Empty Setup Script</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {activeModalTab === 'connect' && (
            <>
              {errorMsg && (
                <div className="p-3 rounded-xl bg-pink-50 border border-pink-200 flex items-center gap-2 text-xs text-pink-700 font-semibold">
                  <AlertCircle className="w-4 h-4 text-pink-600 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Connected Status Card */}
              {webAppUrl && (
                <div
                  className={`p-4 rounded-2xl border space-y-3 ${
                    sheetStatus === 'needs_setup'
                      ? 'bg-amber-50 border-amber-300'
                      : 'bg-emerald-50/70 border-emerald-200'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-black">
                          {spreadsheetTitle || 'Connected Google Sheet'}
                        </span>
                        {sheetStatus === 'connected' && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-300">
                            Synced Live
                          </span>
                        )}
                        {sheetStatus === 'needs_setup' && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                            Missing Tabs
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-mono text-zinc-500 mt-0.5 break-all">
                        {webAppUrl}
                      </p>
                      {lastSyncedAt && (
                        <p className="text-[11px] text-zinc-500 mt-0.5">
                          Last synced: {lastSyncedAt}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      {spreadsheetUrl && (
                        <a
                          href={spreadsheetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-zinc-700 hover:text-black bg-white hover:bg-zinc-50 border border-zinc-300 rounded-xl transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Open Sheet</span>
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={handleRefreshClick}
                        disabled={isRefreshing}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-emerald-700 bg-white hover:bg-emerald-50 border border-emerald-300 rounded-xl transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
                        />
                        <span>Refresh</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(crossDeviceSyncLink, 'synclink')}
                        title="Copy link to open this connected Google Sheet automatically on other devices"
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-orange-700 bg-orange-50 hover:bg-orange-100 border border-orange-300 rounded-xl transition-colors cursor-pointer"
                      >
                        {copiedKey === 'synclink' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Link2 className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedKey === 'synclink' ? 'Link Copied!' : 'Share Sync Link'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={onDisconnectSheet}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-zinc-700 hover:text-black bg-white hover:bg-zinc-50 border border-zinc-300 rounded-xl transition-colors cursor-pointer"
                      >
                        <Unlink className="w-3.5 h-3.5" />
                        <span>Disconnect</span>
                      </button>
                    </div>
                  </div>

                  {missingTabs.length > 0 && (
                    <div className="p-3 rounded-xl bg-white border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="text-xs text-black">
                        <p className="font-bold">Missing Sheet Tabs Detected</p>
                        <p className="text-[11px] text-zinc-500">
                          Missing: <span className="font-mono font-semibold">{missingTabs.join(', ')}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handlePushClick}
                        disabled={isPushing}
                        className="px-3.5 py-2 text-xs font-bold text-white bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 rounded-xl transition-colors cursor-pointer shrink-0 disabled:opacity-60"
                      >
                        {isPushing ? 'Creating...' : 'Create Missing Sheet Tabs'}
                      </button>
                    </div>
                  )}

                  {unfetchedTabs.length > 0 && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="text-xs text-amber-950 space-y-0.5">
                        <p className="font-black">
                          Apps Script Update Needed to Fetch: <span className="font-mono">{unfetchedTabs.join(', ')}</span>
                        </p>
                        <p className="text-[11px] text-amber-900 leading-relaxed">
                          This tab exists in your Google Sheet, but your deployed Apps Script <span className="font-mono font-semibold">doGet(e)</span> did not return it. Copy the updated script and deploy a <strong>New version</strong> under <strong>Deploy → Manage deployments</strong>.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveModalTab('webapp_code')}
                        className="px-3.5 py-2 text-xs font-bold text-white bg-orange-600 hover:bg-orange-700 rounded-xl transition-colors cursor-pointer shrink-0"
                      >
                        View Updated Script
                      </button>
                    </div>
                  )}

                  {unfetchedTabs.length > 0 && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="text-xs text-amber-950 space-y-0.5">
                        <p className="font-black">
                          Apps Script Update Needed to Fetch: <span className="font-mono">{unfetchedTabs.join(', ')}</span>
                        </p>
                        <p className="text-[11px] text-amber-900 leading-relaxed">
                          This tab exists in your Google Sheet, but your deployed Apps Script <span className="font-mono font-semibold">doGet(e)</span> did not return it. Copy the updated script and deploy a <strong>New version</strong> under <strong>Deploy → Manage deployments</strong>.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveModalTab('webapp_code')}
                        className="px-3.5 py-2 text-xs font-bold text-white bg-orange-600 hover:bg-orange-700 rounded-xl transition-colors cursor-pointer shrink-0"
                      >
                        View Updated Script
                      </button>
                    </div>
                  )}

                  {missingTabs.length === 0 && (
                    <div className="pt-2 border-t border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <p className="text-[11px] text-zinc-600">
                        Edits save automatically to your Sheet (including your Admin Passcode in Settings).
                      </p>
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          id="clear-sheet-from-modal-btn"
                          type="button"
                          onClick={() => {
                            onClose();
                            onClearAllData();
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-pink-700 bg-pink-50 hover:bg-pink-100 border border-pink-200 rounded-xl transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Clear Sheet &amp; App Data</span>
                        </button>
                        <button
                          type="button"
                          onClick={handlePushClick}
                          disabled={isPushing}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors cursor-pointer shrink-0 disabled:opacity-60"
                        >
                          {isPushing ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <UploadCloud className="w-3.5 h-3.5" />
                          )}
                          <span>{isPushing ? 'Syncing...' : 'Sync App Data to Sheet'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Connect Form */}
              <div className="p-4 rounded-2xl border border-zinc-200 bg-zinc-50 space-y-3">
                <h4 className="text-xs font-black text-black">
                  Paste Deployed Apps Script Web App URL
                </h4>
                <p className="text-[11px] text-zinc-500 leading-relaxed">
                  After deploying your Google Sheet&apos;s Apps Script as a Web App (<strong>Execute as: Me</strong>, <strong>Who has access: Anyone</strong>), paste the <span className="font-mono text-black">/exec</span> URL below. No Google Sign-In is needed on this app.
                </p>
                <form onSubmit={handleConnectSubmit} className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="webapp-url-input"
                    type="url"
                    value={urlInput}
                    onChange={(e) => {
                      setUrlInput(e.target.value);
                      setErrorMsg(null);
                    }}
                    placeholder="https://script.google.com/macros/s/.../exec"
                    className="flex-1 px-3 py-2.5 text-xs bg-white border border-zinc-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-black font-medium"
                  />
                  <button
                    id="connect-webapp-btn"
                    type="submit"
                    disabled={isConnecting || !urlInput.trim()}
                    className="px-4 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5 shrink-0"
                  >
                    {isConnecting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    <span>{isConnecting ? 'Connecting...' : 'Connect Sheet'}</span>
                  </button>
                </form>
              </div>

              <div className="p-4 rounded-2xl bg-orange-50/70 border border-orange-200 text-xs text-black space-y-1.5">
                <p className="font-black text-black">
                  Already created the sheet and ran setupAdminProjectManagerSheet?
                </p>
                <p className="text-[11px] text-zinc-600 leading-relaxed">
                  Open the <strong>Next Step: Web App Code (.gs)</strong> tab above, paste that short snippet at the bottom of your existing <span className="font-mono text-black">Code.gs</span>, click <strong>Deploy → New deployment → Web app</strong> (Access: Anyone), and paste the generated URL above!
                </p>
              </div>
            </>
          )}

          {activeModalTab === 'webapp_code' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                <h4 className="text-xs font-black text-black">
                  Since you already ran the table script — here is what to do next:
                </h4>
                <ol className="text-xs text-zinc-600 space-y-1.5 list-decimal list-inside leading-relaxed">
                  <li>
                    In your Google Sheet, open <strong className="text-black">Extensions → Apps Script</strong>.
                  </li>
                  <li>
                    Replace the older Web App sync section at the <strong className="text-black">bottom</strong> of your{' '}
                    <span className="font-mono font-semibold text-black">Code.gs</span> with the updated code below and click <strong className="text-black">Save</strong>.
                  </li>
                  <li>
                    <strong className="text-black">Updating an existing deployment:</strong> Click{' '}
                    <strong className="text-black">Deploy → Manage deployments → Edit (pencil icon) → Version: New version → Deploy</strong>.
                    (Your existing <span className="font-mono text-black">/exec</span> URL stays the same!)
                  </li>
                  <li>
                    <strong className="text-black">First-time setup:</strong> Click{' '}
                    <strong className="text-black">Deploy → New deployment → Web app</strong>, set{' '}
                    <strong className="text-black">Execute as: Me</strong> and <strong className="text-black">Who has access: Anyone</strong>, then paste the{' '}
                    <span className="font-mono text-black">/exec</span> URL in <strong className="text-black">Connect Web App URL</strong>.
                  </li>
                </ol>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-black">
                  Web App Sync Snippet (doGet + doPost)
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(webAppSnippet, 'snippet')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-zinc-900 hover:bg-black rounded-xl transition-colors cursor-pointer"
                >
                  {copiedKey === 'snippet' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Copied Snippet!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Web App Code</span>
                    </>
                  )}
                </button>
              </div>

              <pre className="p-4 rounded-2xl bg-zinc-950 text-zinc-100 text-[11px] font-mono overflow-auto max-h-80 border border-zinc-800 leading-relaxed">
                <code>{webAppSnippet}</code>
              </pre>
            </div>
          )}

          {activeModalTab === 'full_code' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-black">
                  Complete Code.gs (Empty Tables + Clear Helper + Web App Sync)
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(fullAppsScriptCode, 'full')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-zinc-900 hover:bg-black rounded-xl transition-colors cursor-pointer"
                >
                  {copiedKey === 'full' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Copied Full Code.gs!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Full Code.gs</span>
                    </>
                  )}
                </button>
              </div>

              <pre className="p-4 rounded-2xl bg-zinc-950 text-zinc-100 text-[11px] font-mono overflow-auto max-h-80 border border-zinc-800 leading-relaxed">
                <code>{fullAppsScriptCode}</code>
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
