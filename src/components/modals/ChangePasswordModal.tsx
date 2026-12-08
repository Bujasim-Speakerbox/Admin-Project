import React, { useState, useEffect } from 'react';
import {
  KeyRound,
  X,
  AlertCircle,
  CheckCircle2,
  Lock,
  Eye,
  EyeOff,
  UserCheck,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import {
  DEFAULT_ADMIN_USERNAME,
  DEFAULT_ADMIN_PASSCODE,
  DEFAULT_SECTION_PASSCODE,
} from '../../utils/appsScriptTemplate';
import { SectionPasscodes } from '../../services/googleSheetsSync';

export type PasscodeTarget = 'admin' | 'sections';

const TARGET_META: Record<
  PasscodeTarget,
  { label: string; shortLabel: string; description: string; preset: string }
> = {
  admin: {
    label: 'Admin Login',
    shortLabel: 'Admin Login',
    description: 'Admins & Projects editing',
    preset: DEFAULT_ADMIN_PASSCODE,
  },
  sections: {
    label: 'Protected Sections',
    shortLabel: 'Protected Sections',
    description: 'Client Movement, Device Allocation & Team Details',
    preset: DEFAULT_SECTION_PASSCODE,
  },
};

const TARGET_ORDER: PasscodeTarget[] = ['admin', 'sections'];

function normalizeTarget(target?: PasscodeTarget | keyof SectionPasscodes): PasscodeTarget {
  return target === 'admin' || !target ? 'admin' : 'sections';
}

interface ChangePasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  passcodes: SectionPasscodes;
  defaultTarget?: PasscodeTarget | keyof SectionPasscodes;
  isAdminLoggedIn: boolean;
  expectedUsername?: string;
  isSheetConnected?: boolean;
  onChangePassword: (target: PasscodeTarget, newPassword: string) => Promise<void> | void;
}

export function ChangePasswordModal({
  isOpen,
  onClose,
  passcodes,
  defaultTarget = 'admin',
  isAdminLoggedIn,
  expectedUsername = DEFAULT_ADMIN_USERNAME,
  isSheetConnected = false,
  onChangePassword,
}: ChangePasswordModalProps) {
  const [selectedTarget, setSelectedTarget] = useState<PasscodeTarget>(normalizeTarget(defaultTarget));
  const [username, setUsername] = useState('');
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showOldPass, setShowOldPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSelectedTarget(normalizeTarget(defaultTarget));
      setError('');
      setSuccess(false);
    }
  }, [isOpen, defaultTarget]);

  if (!isOpen) return null;

  const targetMeta = TARGET_META[selectedTarget];
  const currentTargetPasscode =
    selectedTarget === 'admin'
      ? passcodes.admin
      : passcodes.clients || passcodes.devices || passcodes.team || DEFAULT_SECTION_PASSCODE;

  const isUsernameValid = (entered: string) => {
    const clean = entered.trim().toLowerCase();
    const configured = (expectedUsername || DEFAULT_ADMIN_USERNAME).trim().toLowerCase();
    if (clean === configured) return true;
    if (configured === 'bujasim@speakerbox' && clean === 'bujasim@speakerbox.in') {
      return true;
    }
    return false;
  };

  const resetForm = () => {
    setUsername('');
    setOldPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setError('');
    setSuccess(false);
    setIsSaving(false);
  };

  const handleSelectTarget = (target: PasscodeTarget) => {
    if (isSaving) return;
    setSelectedTarget(target);
    setOldPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!isAdminLoggedIn) {
      setError('Admin login is required to change any passcode.');
      return;
    }

    if (!isUsernameValid(username)) {
      setError(`Invalid admin username. Enter "${expectedUsername}" to verify ownership.`);
      return;
    }

    if (oldPassword !== currentTargetPasscode) {
      setError(`Old passcode does not match the current ${targetMeta.shortLabel} passcode.`);
      return;
    }

    if (newPassword.length < 4) {
      setError('New passcode must be at least 4 characters or digits.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('New passcodes do not match. Please verify confirmation.');
      return;
    }

    if (newPassword === currentTargetPasscode) {
      setError('New passcode must be different from the current passcode.');
      return;
    }

    setIsSaving(true);
    try {
      await onChangePassword(selectedTarget, newPassword);
      setSuccess(true);
      setTimeout(() => {
        resetForm();
        onClose();
      }, 1500);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to update passcode in Google Sheet.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleClose = () => {
    if (isSaving) return;
    resetForm();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fade-in">
      <div className="bg-white border border-zinc-200 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between bg-zinc-50">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-orange-50 border border-orange-200 flex items-center justify-center text-orange-600">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-black">Change Section Passcode</h3>
              <p className="text-[11px] text-zinc-500">
                Admin verified · Select section &amp; confirm old passcode{isSheetConnected ? ' (syncs to Sheet)' : ''}
              </p>
            </div>
          </div>
          <button
            id="close-change-password-modal-btn"
            type="button"
            disabled={isSaving}
            onClick={handleClose}
            className="text-zinc-400 hover:text-black p-1 rounded-lg hover:bg-zinc-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {!isAdminLoggedIn ? (
            <div className="py-6 text-center space-y-3">
              <div className="w-12 h-12 bg-orange-50 text-orange-600 rounded-full flex items-center justify-center mx-auto border border-orange-200">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h4 className="text-base font-bold text-black">Admin Login Required</h4>
              <p className="text-xs text-zinc-500 max-w-xs mx-auto">
                Only a logged-in Admin can change the Admin, Client Movement, Device Allocation, or Team Details passcode.
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 rounded-lg cursor-pointer"
              >
                Close
              </button>
            </div>
          ) : success ? (
            <div className="py-6 text-center space-y-2">
              <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto border border-emerald-200">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h4 className="text-base font-bold text-black">{targetMeta.shortLabel} Passcode Updated!</h4>
              <p className="text-xs text-zinc-500">
                {isSheetConnected
                  ? `Your new ${targetMeta.shortLabel} passcode has been saved to the Settings tab in Google Sheets.`
                  : `Your new ${targetMeta.shortLabel} passcode has been saved in this browser.`}
              </p>
            </div>
          ) : (
            <>
              {/* Passcode Section Selector */}
              <div>
                <label className="block text-xs font-bold text-zinc-700 uppercase tracking-wider mb-1.5">
                  Passcode Scope *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {TARGET_ORDER.map((targetKey) => {
                    const meta = TARGET_META[targetKey];
                    const isSelected = selectedTarget === targetKey;
                    return (
                      <button
                        key={targetKey}
                        id={`select-passcode-target-${targetKey}`}
                        type="button"
                        onClick={() => handleSelectTarget(targetKey)}
                        className={`px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-orange-50 border-orange-400 text-black shadow-2xs ring-1 ring-orange-200'
                            : 'bg-zinc-50 border-zinc-200 text-zinc-600 hover:bg-zinc-100'
                        }`}
                      >
                        <span className="block text-xs font-bold">{meta.shortLabel}</span>
                        <span className="block text-[10px] text-zinc-500 mt-0.5 leading-snug">
                          {meta.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Username Verification Field */}
              <div>
                <label className="block text-xs font-bold text-zinc-700 uppercase tracking-wider mb-1.5">
                  Admin Username *
                </label>
                <div className="relative">
                  <input
                    id="admin-username-input"
                    type="text"
                    required
                    autoFocus
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      setError('');
                    }}
                    placeholder={expectedUsername}
                    className="w-full pl-9 pr-4 py-2.5 text-sm bg-zinc-50 border border-zinc-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white text-black placeholder-zinc-400 font-semibold"
                  />
                  <UserCheck className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
                </div>
              </div>

              {/* Old Password Field */}
              <div>
                <label className="block text-xs font-bold text-zinc-700 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                  <span>Current {targetMeta.shortLabel} Passcode *</span>
                  {currentTargetPasscode === targetMeta.preset && (
                    <span className="text-[10px] text-orange-600 font-bold">
                      Preset: {targetMeta.preset}
                    </span>
                  )}
                </label>
                <div className="relative">
                  <input
                    id="current-password-input"
                    type={showOldPass ? 'text' : 'password'}
                    required
                    value={oldPassword}
                    onChange={(e) => {
                      setOldPassword(e.target.value);
                      setError('');
                    }}
                    placeholder={`Enter old ${targetMeta.shortLabel} passcode...`}
                    className="w-full pl-9 pr-9 py-2.5 text-sm bg-zinc-50 border border-zinc-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white text-black placeholder-zinc-400 font-semibold"
                  />
                  <Lock className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
                  <button
                    type="button"
                    onClick={() => setShowOldPass(!showOldPass)}
                    className="absolute right-3 top-3 text-zinc-400 hover:text-black cursor-pointer"
                  >
                    {showOldPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* New Password Field */}
              <div>
                <label className="block text-xs font-bold text-zinc-700 uppercase tracking-wider mb-1.5">
                  New {targetMeta.shortLabel} Passcode *
                </label>
                <div className="relative">
                  <input
                    id="new-password-input"
                    type={showNewPass ? 'text' : 'password'}
                    required
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      setError('');
                    }}
                    placeholder="Enter at least 4 digits/characters..."
                    className="w-full pl-9 pr-9 py-2.5 text-sm bg-zinc-50 border border-zinc-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white text-black placeholder-zinc-400 font-semibold"
                  />
                  <KeyRound className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
                  <button
                    type="button"
                    onClick={() => setShowNewPass(!showNewPass)}
                    className="absolute right-3 top-3 text-zinc-400 hover:text-black cursor-pointer"
                  >
                    {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Confirm New Password Field */}
              <div>
                <label className="block text-xs font-bold text-zinc-700 uppercase tracking-wider mb-1.5">
                  Confirm New Passcode *
                </label>
                <div className="relative">
                  <input
                    id="confirm-password-input"
                    type={showNewPass ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setError('');
                    }}
                    placeholder="Re-enter new passcode..."
                    className="w-full pl-9 pr-4 py-2.5 text-sm bg-zinc-50 border border-zinc-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white text-black placeholder-zinc-400 font-semibold"
                  />
                  <KeyRound className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
                </div>
              </div>

              {/* Error Alert */}
              {error && (
                <div className="flex items-center gap-2 p-2.5 rounded-lg bg-pink-50 border border-pink-200 text-pink-700 text-xs font-bold">
                  <AlertCircle className="w-4 h-4 shrink-0 text-pink-600" />
                  <span>{error}</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="pt-2 flex items-center justify-end space-x-2 border-t border-zinc-100">
                <button
                  id="cancel-change-password-btn"
                  type="button"
                  disabled={isSaving}
                  onClick={handleClose}
                  className="px-4 py-2 text-xs font-semibold text-zinc-700 hover:text-black bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors cursor-pointer border border-zinc-300 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  id="save-new-password-btn"
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 text-xs font-bold text-white bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 rounded-lg shadow-sm transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-60"
                >
                  {isSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>{isSaving ? 'Saving...' : 'Update Passcode'}</span>
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
