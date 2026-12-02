import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, Trash2, UserPlus } from 'lucide-react';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { HighlightText } from '@/components/ui/HighlightText';
import {
  PageToolbar,
  ToolbarPrimaryButton,
  ToolbarRefreshButton,
  ToolbarSearchInput,
} from '@/components/ui/PageToolbar';
import { ErrorBanner, InlineErrorAlert, LoadingBlock } from '@/components/ui/StateFeedback';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { authApi, extractArray } from '@/services/cazkaApi';
import type { AuthUser, UserRole } from '@/types/api';
import { formatWibDateTime } from '@/utils/format';
import { getSafeErrorState, type SafeErrorState } from '@/utils/safeError';

export const UsersPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const isOwner = user?.role === 'OWNER';

  const [users, setUsers] = useState<AuthUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<SafeErrorState | null>(null);
  const [search, setSearch] = useState('');

  const [addUserOpen, setAddUserOpen] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newUserFullName, setNewUserFullName] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserRole, setNewUserRole] = useState<UserRole>('OPERATOR');

  const [managingUser, setManagingUser] = useState<AuthUser | null>(null);
  const [editUserRole, setEditUserRole] = useState<UserRole>('OPERATOR');
  const [editUserActive, setEditUserActive] = useState(true);
  const [editUserFullName, setEditUserFullName] = useState('');
  const [deletingUser, setDeletingUser] = useState<AuthUser | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<SafeErrorState | null>(null);

  const loadUsers = useCallback(async () => {
    if (!isOwner) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await authApi.listUsers();
      setUsers(extractArray<AuthUser>(res.data));
    } catch (err) {
      setError(getSafeErrorState(err, 'Failed to load users.'));
    } finally {
      setLoading(false);
    }
  }, [isOwner]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const visibleUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        (u.fullName ?? '').toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q) ||
        (u.isActive === false ? 'inactive' : 'active').includes(q)
    );
  }, [users, search]);

  if (!isOwner) {
    return (
      <div className="cazka-card flex flex-col items-center justify-center gap-2 py-14 text-center">
        <ShieldAlert className="h-10 w-10 text-[#FF170F]" />
        <h2 className="text-base font-bold text-[#16202C]">Access Restricted</h2>
        <p className="max-w-md text-xs text-[#747474]">
          You do not have permission to view this page.
        </p>
      </div>
    );
  }

  const handleCreateUser = async () => {
    if (newUsername.trim().length < 3) {
      setFormError({ message: 'Username must be at least 3 characters.' });
      return;
    }
    if (newUserPassword.length < 8) {
      setFormError({ message: 'Password must be at least 8 characters.' });
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const uname = newUsername.trim();
      const res = await authApi.createUser({
        username: uname,
        fullName: newUserFullName.trim() || undefined,
        password: newUserPassword,
        role: newUserRole,
      });
      setAddUserOpen(false);
      setNewUsername('');
      setNewUserFullName('');
      setNewUserPassword('');
      setNewUserRole('OPERATOR');
      showToast('success', `User "${uname}" created as ${newUserRole}.`, res.requestId);
      void loadUsers();
    } catch (err) {
      setFormError(getSafeErrorState(err, 'Failed to create user.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateManagedUser = async () => {
    if (!managingUser) return;
    setSubmitting(true);
    setFormError(null);
    try {
      const uname = managingUser.username;
      const res = await authApi.updateUser(managingUser.id, {
        role: editUserRole,
        isActive: editUserActive,
        fullName: editUserFullName.trim(),
      });
      setManagingUser(null);
      showToast('success', `User "${uname}" updated.`, res.requestId);
      void loadUsers();
    } catch (err) {
      setFormError(getSafeErrorState(err, 'Failed to update user.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deletingUser) return;
    setSubmitting(true);
    setFormError(null);
    try {
      const uname = deletingUser.username;
      const res = await authApi.deleteUser(deletingUser.id);
      setDeletingUser(null);
      setManagingUser(null);
      showToast('success', `User "${uname}" has been deleted.`, res.requestId);
      void loadUsers();
    } catch (err) {
      setFormError(getSafeErrorState(err, 'Failed to delete user.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageToolbar title="User Management">
        <ToolbarSearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search user, name, role..."
          ariaLabel="Search users"
        />
        <ToolbarRefreshButton
          onClick={() => void loadUsers()}
          loading={loading && users.length > 0}
          ariaLabel="Refresh users"
        />
        <ToolbarPrimaryButton
          onClick={() => {
            setFormError(null);
            setNewUsername('');
            setNewUserFullName('');
            setNewUserPassword('');
            setNewUserRole('OPERATOR');
            setAddUserOpen(true);
          }}
          icon={<UserPlus className="h-3.5 w-3.5" />}
        >
          Add User
        </ToolbarPrimaryButton>
      </PageToolbar>

      {error && (
        <ErrorBanner
          message={error.message}
          requestId={error.requestId}
          onRetry={() => void loadUsers()}
        />
      )}

      {loading && users.length === 0 ? (
        <LoadingBlock label="Loading users..." />
      ) : (
        <div className="cazka-table-wrap pt-1">
          <table className="cazka-table">
            <thead>
              <tr>
                <th>Username</th>
                <th>Full Name</th>
                <th>Role</th>
                <th>Status</th>
                <th>Created At (WIB)</th>
              </tr>
            </thead>
            <tbody>
              {visibleUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#747474]">
                    {search.trim() ? 'No users match your search.' : 'No users found.'}
                  </td>
                </tr>
              ) : (
                visibleUsers.map((u) => {
                  const isSelf = u.id === user?.id;
                  const active = u.isActive !== false;
                  return (
                    <tr
                      key={u.id}
                      onClick={() => {
                        if (isSelf) {
                          navigate('/settings');
                          return;
                        }
                        setFormError(null);
                        setManagingUser(u);
                        setEditUserRole(u.role);
                        setEditUserActive(active);
                        setEditUserFullName(u.fullName || '');
                      }}
                      title={
                        isSelf
                          ? 'Go to Settings to edit your own profile'
                          : 'Click to change role, status, or delete user'
                      }
                      className="cursor-pointer"
                    >
                      <td className="font-semibold text-[#FF6B00]">
                        <HighlightText text={u.username} query={search} />
                        {isSelf && (
                          <span className="ml-2 rounded-full bg-[#FF6B00]/15 px-2 py-0.5 text-[10px] font-bold text-[#FF6B00]">
                            YOU
                          </span>
                        )}
                      </td>
                      <td>
                        {u.fullName ? (
                          <HighlightText text={u.fullName} query={search} />
                        ) : (
                          <span className="text-[#747474]">-</span>
                        )}
                      </td>
                      <td>
                        <span
                          className={
                            u.role === 'OWNER'
                              ? 'rounded-full bg-[#FF6B00]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#FF6B00]'
                              : 'rounded-full bg-[#08AED6]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#0682A0]'
                          }
                        >
                          <HighlightText text={u.role} query={search} />
                        </span>
                      </td>
                      <td>
                        <span
                          className={
                            active
                              ? 'font-semibold text-[#00C31D]'
                              : 'font-semibold text-[#FF170F]'
                          }
                        >
                          <HighlightText text={active ? 'ACTIVE' : 'INACTIVE'} query={search} />
                        </span>
                      </td>
                      <td className="whitespace-nowrap tabular-nums">
                        {formatWibDateTime(u.createdAt)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Add New User Modal */}
      <ConfirmModal
        open={addUserOpen}
        title="Add New Dashboard User"
        description="Create a new OWNER or OPERATOR account with access to CAZKA Dashboard."
        confirmLabel="Create User"
        loading={submitting}
        onConfirm={() => void handleCreateUser()}
        onCancel={() => setAddUserOpen(false)}
      >
        <div className="space-y-3">
          {formError && (
            <InlineErrorAlert message={formError.message} requestId={formError.requestId} />
          )}
          <div>
            <label className="block text-xs font-bold text-[#16202C]">Username</label>
            <input
              type="text"
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="e.g. operator_sentul"
              className="mt-1 w-full rounded-[8px] border border-[#747474] bg-white px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#16202C]">Full Name</label>
            <input
              type="text"
              value={newUserFullName}
              onChange={(e) => setNewUserFullName(e.target.value)}
              placeholder="e.g. Andi Wijaya"
              className="mt-1 w-full rounded-[8px] border border-[#747474] bg-white px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#16202C]">Initial Password</label>
            <input
              type="password"
              value={newUserPassword}
              onChange={(e) => setNewUserPassword(e.target.value)}
              placeholder="Min. 8 characters"
              className="mt-1 w-full rounded-[8px] border border-[#747474] bg-white px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#16202C]">Role</label>
            <select
              value={newUserRole}
              onChange={(e) => setNewUserRole(e.target.value as UserRole)}
              className="cazka-select mt-1 w-full rounded-[8px] border border-[#747474] bg-white pl-3 pr-9 py-1.5 text-sm font-semibold"
            >
              <option value="OPERATOR">OPERATOR</option>
              <option value="OWNER">OWNER</option>
            </select>
          </div>
        </div>
      </ConfirmModal>

      {/* Manage User Modal (Role / Status / Full Name / Delete) */}
      <ConfirmModal
        open={Boolean(managingUser) && !deletingUser}
        title={managingUser?.username ? `Manage User: ${managingUser.username}` : 'Manage User'}
        description="Update role, account status, or display name. Changing role or deactivating revokes active refresh sessions."
        confirmLabel="Save Changes"
        loading={submitting}
        onConfirm={() => void handleUpdateManagedUser()}
        onCancel={() => setManagingUser(null)}
      >
        <div className="space-y-3">
          {formError && (
            <InlineErrorAlert message={formError.message} requestId={formError.requestId} />
          )}
          <div>
            <label className="block text-xs font-bold text-[#16202C]">Full Name</label>
            <input
              type="text"
              value={editUserFullName}
              onChange={(e) => setEditUserFullName(e.target.value)}
              className="mt-1 w-full rounded-[8px] border border-[#747474] bg-white px-3 py-1.5 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#16202C]">Role</label>
              <select
                value={editUserRole}
                onChange={(e) => setEditUserRole(e.target.value as UserRole)}
                className="cazka-select mt-1 w-full rounded-[8px] border border-[#747474] bg-white pl-3 pr-9 py-1.5 text-sm font-semibold"
              >
                <option value="OPERATOR">OPERATOR</option>
                <option value="OWNER">OWNER</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#16202C]">Status</label>
              <select
                value={editUserActive ? 'ACTIVE' : 'INACTIVE'}
                onChange={(e) => setEditUserActive(e.target.value === 'ACTIVE')}
                className="cazka-select mt-1 w-full rounded-[8px] border border-[#747474] bg-white pl-3 pr-9 py-1.5 text-sm font-semibold"
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>
            </div>
          </div>

          {managingUser && managingUser.id !== user?.id && (
            <div className="mt-2 border-t border-[#16202C]/10 pt-3">
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setDeletingUser(managingUser);
                }}
                className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#FF170F]/40 bg-[#FF170F]/10 px-3 py-1.5 text-xs font-semibold text-[#FF170F] transition-colors hover:bg-[#FF170F] hover:text-white cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete User
              </button>
            </div>
          )}
        </div>
      </ConfirmModal>

      {/* Delete User Confirmation Modal */}
      <ConfirmModal
        open={Boolean(deletingUser)}
        title={`Delete User "${deletingUser?.username ?? ''}"`}
        description="This permanently removes this user account and revokes all active sessions. This action cannot be undone."
        confirmLabel="Confirm Delete"
        danger
        loading={submitting}
        onConfirm={() => void handleDeleteUser()}
        onCancel={() => setDeletingUser(null)}
      >
        {formError && (
          <InlineErrorAlert message={formError.message} requestId={formError.requestId} />
        )}
      </ConfirmModal>
    </div>
  );
};
