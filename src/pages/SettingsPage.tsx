import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, LogOut, UserCog } from 'lucide-react';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { PageToolbar } from '@/components/ui/PageToolbar';
import { InlineErrorAlert } from '@/components/ui/StateFeedback';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { authApi } from '@/services/cazkaApi';
import { getSafeErrorState, type SafeErrorState } from '@/utils/safeError';

export const SettingsPage: React.FC = () => {
  const { user, logout, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Self-profile modals (OWNER & OPERATOR)
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileUsername, setProfileUsername] = useState('');
  const [profileFullName, setProfileFullName] = useState('');
  const [profileError, setProfileError] = useState<SafeErrorState | null>(null);

  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<SafeErrorState | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleUpdateMyProfile = async () => {
    const cleanUsername = profileUsername.trim();
    if (cleanUsername.length < 3) {
      setProfileError({ message: 'Username must be at least 3 characters.' });
      return;
    }
    setSubmitting(true);
    setProfileError(null);
    try {
      const res = await authApi.updateMyProfile({
        username: cleanUsername,
        fullName: profileFullName.trim(),
      });
      await refreshProfile();
      setProfileModalOpen(false);
      showToast('success', 'Your profile has been updated.', res.requestId);
    } catch (err) {
      setProfileError(getSafeErrorState(err, 'Failed to update profile.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleChangeMyPassword = async () => {
    if (!currentPassword) {
      setPasswordError({ message: 'Current password is required.' });
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError({ message: 'New password must be at least 8 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError({ message: 'New password and confirmation do not match.' });
      return;
    }
    setSubmitting(true);
    setPasswordError(null);
    try {
      const res = await authApi.changeMyPassword({
        currentPassword,
        newPassword,
      });
      setPasswordModalOpen(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('success', 'Password updated successfully.', res.requestId);
    } catch (err) {
      setPasswordError(
        getSafeErrorState(err, 'Failed to update password. Please verify your current password.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageToolbar title="Settings" />

      {/* Account & Environment Info */}
      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="cazka-card flex flex-col justify-between p-6">
          <div>
            <h3 className="text-base font-bold text-[#16202C]">Current Account</h3>
            <dl className="mt-4 grid grid-cols-[120px_1fr] gap-y-2.5 text-sm">
              <dt className="font-semibold text-[#747474]">Username</dt>
              <dd className="font-semibold text-[#16202C]">{user?.username || '-'}</dd>

              <dt className="font-semibold text-[#747474]">Full Name</dt>
              <dd className="font-semibold text-[#16202C]">{user?.fullName || '-'}</dd>

              <dt className="font-semibold text-[#747474]">Role</dt>
              <dd className="font-bold text-[#FF6B00]">{user?.role || '-'}</dd>
            </dl>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-[#16202C]/10 pt-4">
            <button
              type="button"
              onClick={() => {
                setProfileError(null);
                setProfileUsername(user?.username || '');
                setProfileFullName(user?.fullName || '');
                setProfileModalOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#747474] bg-[#EEEEEE] px-3.5 text-xs font-semibold text-[#16202C] transition-colors hover:bg-white cursor-pointer"
            >
              <UserCog className="h-3.5 w-3.5" />
              Edit Profile
            </button>

            <button
              type="button"
              onClick={() => {
                setPasswordError(null);
                setCurrentPassword('');
                setNewPassword('');
                setConfirmPassword('');
                setPasswordModalOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#747474] bg-[#EEEEEE] px-3.5 text-xs font-semibold text-[#16202C] transition-colors hover:bg-white cursor-pointer"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Change Password
            </button>
          </div>
        </div>

        <div className="cazka-card p-6">
          <h3 className="text-base font-bold text-[#16202C]">Regional Preferences</h3>
          <dl className="mt-4 grid grid-cols-[140px_1fr] gap-y-2.5 text-sm">
            <dt className="font-semibold text-[#747474]">Display Timezone</dt>
            <dd className="font-semibold text-[#16202C]">Asia/Jakarta (WIB)</dd>

            <dt className="font-semibold text-[#747474]">Currency</dt>
            <dd className="font-semibold text-[#16202C]">IDR (Indonesian Rupiah)</dd>
          </dl>
        </div>
      </section>

      {/* Account Session Log Out */}
      <section className="cazka-card flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h3 className="text-base font-bold text-[#16202C]">Session</h3>
          <p className="mt-1 text-xs text-[#747474]">
            Signed in as <span className="font-semibold text-[#16202C]">{user?.username}</span>{' '}
            ({user?.role}). Logging out will end your current dashboard session.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setLogoutModalOpen(true)}
          className="inline-flex h-9 items-center gap-2 rounded-[10px] border border-[#FF170F]/40 bg-[#FF170F]/10 px-4 text-xs font-semibold text-[#FF170F] transition-colors duration-200 hover:bg-[#FF170F] hover:text-white cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          Log Out
        </button>
      </section>

      {/* Edit Own Profile Modal */}
      <ConfirmModal
        open={profileModalOpen}
        title="Edit My Profile"
        description="Update your display name or username."
        confirmLabel="Save Profile"
        loading={submitting}
        onConfirm={() => void handleUpdateMyProfile()}
        onCancel={() => setProfileModalOpen(false)}
      >
        <div className="space-y-3">
          {profileError && (
            <InlineErrorAlert message={profileError.message} requestId={profileError.requestId} />
          )}
          <div>
            <label className="block text-xs font-bold text-[#16202C]">Username</label>
            <input
              type="text"
              value={profileUsername}
              onChange={(e) => setProfileUsername(e.target.value)}
              className="mt-1 w-full rounded-[8px] border border-[#747474] bg-white px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#16202C]">Full Name</label>
            <input
              type="text"
              value={profileFullName}
              onChange={(e) => setProfileFullName(e.target.value)}
              placeholder="e.g. Budi Santoso"
              className="mt-1 w-full rounded-[8px] border border-[#747474] bg-white px-3 py-1.5 text-sm"
            />
          </div>
        </div>
      </ConfirmModal>

      {/* Change Own Password Modal */}
      <ConfirmModal
        open={passwordModalOpen}
        title="Change Password"
        description="Enter your current password and choose a new password (minimum 8 characters)."
        confirmLabel="Update Password"
        loading={submitting}
        onConfirm={() => void handleChangeMyPassword()}
        onCancel={() => setPasswordModalOpen(false)}
      >
        <div className="space-y-3">
          {passwordError && (
            <InlineErrorAlert
              message={passwordError.message}
              requestId={passwordError.requestId}
            />
          )}
          <div>
            <label className="block text-xs font-bold text-[#16202C]">Current Password</label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="mt-1 w-full rounded-[8px] border border-[#747474] bg-white px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#16202C]">New Password</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min. 8 characters"
              className="mt-1 w-full rounded-[8px] border border-[#747474] bg-white px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#16202C]">Confirm New Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="mt-1 w-full rounded-[8px] border border-[#747474] bg-white px-3 py-1.5 text-sm"
            />
          </div>
        </div>
      </ConfirmModal>

      {/* Log Out Confirmation Modal */}
      <ConfirmModal
        open={logoutModalOpen}
        title="Log Out of CAZKA"
        description="Are you sure you want to end your current session? You will need to sign in again to access the dashboard."
        confirmLabel="Log Out"
        danger
        loading={loggingOut}
        onConfirm={async () => {
          setLoggingOut(true);
          try {
            await logout();
            showToast('success', 'You have been signed out.');
            navigate('/login', { replace: true });
          } finally {
            setLoggingOut(false);
            setLogoutModalOpen(false);
          }
        }}
        onCancel={() => setLogoutModalOpen(false)}
      />
    </div>
  );
};
