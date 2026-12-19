import React, { FormEvent, useCallback, useEffect, useState } from 'react';
import { BadgeCheck, Check, CircleAlert, Clock3, KeyRound, LockKeyhole, Mail, Phone, RefreshCw, ShieldCheck, Trash2, UserPlus, UserRound, Users, X } from 'lucide-react';
import { adminApi, ApiError } from '../lib/adminApi';
import './AdminProfileSettings.css';

type Profile = {
  id: number;
  fullName: string;
  email: string;
  role: string;
  createdAt: string | null;
  profileImageUrl: string | null;
  lastLoginAt: string | null;
  sessionSecurity: { httpOnly: boolean; sameSite: string; secure: boolean; revokeOnPasswordChange: boolean; otherSessionsListed: boolean };
};

type Props = {
  user: { id: number; fullName: string; email: string; isAdmin: boolean; profileImageUrl?: string | null };
  onUserUpdated: (user: { id: number; fullName: string; email: string; isAdmin: boolean; profileImageUrl?: string | null }) => void;
  onPasswordChanged: () => void;
};

type Administrator = { id: number; fullName: string; email: string; createdAt: string | null };

function displayDate(value: string | null | undefined) {
  if (!value) return 'Not available';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Not available' : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

function errorMessage(error: unknown) {
  return error instanceof ApiError || error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

export default function AdminProfileSettings({ user, onUserUpdated, onPasswordChanged }: Props) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [fullName, setFullName] = useState(user.fullName);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [administrators, setAdministrators] = useState<Administrator[]>([]);
  const [adminEmail, setAdminEmail] = useState('');
  const [adminAccessPassword, setAdminAccessPassword] = useState('');
  const [adminAccessError, setAdminAccessError] = useState('');
  const [adminAccessNotice, setAdminAccessNotice] = useState('');
  const [adminAccessLoading, setAdminAccessLoading] = useState(true);
  const [whatsAppNumber, setWhatsAppNumber] = useState('');
  const [whatsAppLoading, setWhatsAppLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await adminApi.profile();
      setProfile(result.profile as Profile);
      setFullName(result.profile.fullName);
      onUserUpdated(result.user);
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, [onUserUpdated]);

  useEffect(() => {
    let active = true;
    adminApi.profile().then(result => {
      if (!active) return;
      setProfile(result.profile as Profile);
      setFullName(result.profile.fullName);
      onUserUpdated(result.user);
    }).catch(loadError => {
      if (active) setError(errorMessage(loadError));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [onUserUpdated]);

  useEffect(() => {
    let active = true;
    adminApi.storeWhatsApp().then((result) => {
      if (active) setWhatsAppNumber(`+${result.whatsAppNumber}`);
    }).catch((loadError) => {
      if (active) setError(errorMessage(loadError));
    }).finally(() => {
      if (active) setWhatsAppLoading(false);
    });
    return () => { active = false; };
  }, []);

  const loadAdministrators = useCallback(async () => {
    try {
      const result = await adminApi.administratorAccessList();
      setAdministrators(result.administrators || []);
    } catch (loadError) {
      setAdminAccessError(errorMessage(loadError));
    } finally {
      setAdminAccessLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    adminApi.administratorAccessList().then(result => {
      if (active) setAdministrators(result.administrators || []);
    }).catch(loadError => {
      if (active) setAdminAccessError(errorMessage(loadError));
    }).finally(() => {
      if (active) setAdminAccessLoading(false);
    });
    return () => { active = false; };
  }, []);

  const updateProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving('profile'); setError(''); setNotice('');
    try {
      const result = await adminApi.updateProfile(fullName.trim());
      setProfile(result.profile as Profile);
      setFullName(result.profile.fullName);
      onUserUpdated(result.user);
      setNotice('Profile information saved.');
    } catch (saveError) { setError(errorMessage(saveError)); }
    finally { setSaving(''); }
  };

  const updateWhatsAppNumber = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving('whatsapp'); setError(''); setNotice('');
    try {
      const result = await adminApi.saveStoreWhatsApp(whatsAppNumber);
      setWhatsAppNumber(`+${result.whatsAppNumber}`);
      setNotice('Store WhatsApp number updated. Store links now use the new number.');
    } catch (saveError) { setError(errorMessage(saveError)); }
    finally { setSaving(''); }
  };

  const changePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving('password'); setError(''); setNotice('');
    try {
      await adminApi.changeProfilePassword(currentPassword, newPassword, confirmPassword);
      setNotice('Password updated. Previous sessions have been revoked; sign in again to continue.');
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
      window.setTimeout(onPasswordChanged, 900);
    } catch (saveError) { setError(errorMessage(saveError)); }
    finally { setSaving(''); }
  };

  const grantAdminAccess = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = adminEmail.trim().toLowerCase();
    if (!window.confirm(`Grant administrator access to ${email}? They will be able to manage the VYRO dashboard.`)) return;
    setSaving('admin-access'); setAdminAccessError(''); setAdminAccessNotice('');
    try {
      const result = await adminApi.grantAdministratorAccess(email, adminAccessPassword);
      setAdminEmail(''); setAdminAccessPassword('');
      setAdminAccessNotice(result.message || 'Administrator access granted. The account owner must sign in again.');
      setAdminAccessLoading(true);
      await loadAdministrators();
    } catch (grantError) {
      setAdminAccessError(errorMessage(grantError));
    } finally { setSaving(''); }
  };

  const removePhoto = async () => {
    if (!profile?.profileImageUrl || !window.confirm('Remove your profile picture and restore the default avatar?')) return;
    setSaving('photo'); setError(''); setNotice('');
    try {
      const result = await adminApi.removeProfileImage();
      setProfile(result.profile as Profile); onUserUpdated(result.user);
      setNotice('Profile picture removed.');
    } catch (removeError) { setError(errorMessage(removeError)); }
    finally { setSaving(''); }
  };

  const avatarUrl = profile?.profileImageUrl || user.profileImageUrl || '';

  return <section className="admin-view-enter admin-profile-page">
    <header className="admin-profile-heading"><div><p className="admin-eyebrow admin-eyebrow-accent"><ShieldCheck size={13}/> ACCOUNT CONTROL</p><h1>Profile <em>&amp; Security</em></h1><p>Manage your administrator identity and protect your VYRO account.</p></div><span className="admin-profile-protected"><LockKeyhole size={14}/> Protected admin settings</span></header>
    {(error || notice) && <div className={`admin-profile-feedback ${error ? 'is-error' : 'is-success'}`} role={error ? 'alert' : 'status'}>{error ? <CircleAlert size={16}/> : <Check size={16}/>}<span>{error || notice}</span>{error && <button type="button" onClick={() => void loadProfile()} disabled={loading}>Retry</button>}<button type="button" className="admin-profile-dismiss" onClick={() => { setError(''); setNotice(''); }} aria-label="Dismiss message"><X size={14}/></button></div>}
    {loading && !profile ? <div className="admin-profile-loading admin-panel" role="status"><RefreshCw size={17} className="animate-spin"/> Loading secure profile…</div> : !profile && error ? <div className="admin-profile-loading admin-panel">Profile could not be loaded.</div> : <>
      <div className="admin-profile-grid">
        <section className="admin-profile-card admin-panel admin-profile-identity"><header className="admin-profile-card-heading"><span className="admin-profile-icon is-pink"><UserRound size={17}/></span><div><p className="admin-eyebrow">PROFILE INFORMATION</p><h2>Your administrator profile</h2></div></header>
          <div className="admin-profile-avatar-row"><div className="admin-profile-avatar">{avatarUrl ? <img src={avatarUrl} alt="Administrator profile"/> : <span>{(profile?.fullName || user.fullName || 'A').slice(0,1).toUpperCase()}</span>}</div><div className="admin-profile-photo-actions">{profile?.profileImageUrl && <button type="button" className="admin-profile-remove" onClick={() => void removePhoto()} disabled={saving === 'photo'}><Trash2 size={13}/> Remove</button>}<small>Picture uploads are temporarily unavailable until server-side image decoding and re-encoding are configured.</small></div></div>
          <form className="admin-profile-form" onSubmit={event => void updateProfile(event)}><label className="admin-profile-field">Display name<input value={fullName} onChange={event => setFullName(event.target.value)} autoComplete="name" minLength={2} maxLength={150} required disabled={saving === 'profile'}/></label><div className="admin-profile-readonly"><span>Login email</span><b>{profile?.email || user.email}</b></div><div className="admin-profile-facts"><span>Account role<b>{profile?.role || 'Administrator'}</b></span><span>Account created<b>{displayDate(profile?.createdAt)}</b></span></div><button type="submit" className="admin-profile-save" disabled={saving === 'profile' || fullName.trim() === profile?.fullName}>{saving === 'profile' ? 'Saving…' : 'Save profile details'}</button></form>
        </section>

        <section className="admin-profile-card admin-panel admin-profile-email"><header className="admin-profile-card-heading"><span className="admin-profile-icon is-purple"><Mail size={17}/></span><div><p className="admin-eyebrow">LOGIN EMAIL</p><h2>Email address</h2></div></header><div className="admin-profile-form"><label className="admin-profile-field">Current email<input type="email" value={profile?.email || user.email} readOnly/></label><p className="admin-profile-note" role="status">Email changes are unavailable because this project has no email verification or delivery service. Your login email cannot be changed here.</p></div></section>

        <section className="admin-profile-card admin-panel admin-profile-whatsapp"><header className="admin-profile-card-heading"><span className="admin-profile-icon is-green"><Phone size={17}/></span><div><p className="admin-eyebrow">STORE CONTACT</p><h2>WhatsApp number</h2></div></header><p className="admin-profile-description">Change the WhatsApp number used by store order and support links.</p><form className="admin-profile-form" onSubmit={(event) => void updateWhatsAppNumber(event)}><label className="admin-profile-field">Number with country code<input type="tel" inputMode="tel" autoComplete="tel" value={whatsAppNumber} onChange={(event) => setWhatsAppNumber(event.target.value)} placeholder="+212 6 12 34 56 78" pattern="[+0-9(). -]{8,24}" minLength={8} maxLength={24} required disabled={whatsAppLoading || saving === 'whatsapp'} /></label><p className="admin-profile-note">Use an international number. Moroccan numbers starting with 0 are converted automatically. Changes update storefront WhatsApp links.</p><button type="submit" className="admin-profile-save" disabled={whatsAppLoading || saving === 'whatsapp' || !whatsAppNumber.trim()}>{saving === 'whatsapp' ? 'Saving…' : 'Save WhatsApp number'}</button></form></section>

        <section className="admin-profile-card admin-panel admin-admin-access">
          <header className="admin-profile-card-heading"><span className="admin-profile-icon is-pink"><Users size={17}/></span><div><p className="admin-eyebrow">DASHBOARD ACCESS</p><h2>Administrators</h2></div></header>
          <p className="admin-profile-description">Grant dashboard access to another existing VYRO account. They must create a normal storefront account first; this does not create an account or send an invitation.</p>
          {adminAccessError && <div className="admin-access-feedback is-error" role="alert"><CircleAlert size={14}/><span>{adminAccessError}</span><button type="button" onClick={() => { setAdminAccessError(''); setAdminAccessLoading(true); void loadAdministrators(); }} disabled={adminAccessLoading}>Retry</button></div>}
          {adminAccessNotice && <div className="admin-access-feedback" role="status"><Check size={14}/><span>{adminAccessNotice}</span></div>}
          <div className="admin-access-list" aria-label="Current administrators">
            {adminAccessLoading ? <p className="admin-profile-note" role="status">Loading administrator accounts…</p> : administrators.length ? administrators.map(account => <div className="admin-access-row" key={account.id}><span className="admin-access-avatar">{(account.fullName || account.email || 'A').slice(0, 1).toUpperCase()}</span><span className="admin-access-identity"><b>{account.fullName || 'VYRO administrator'}{account.id === user.id && <small>You</small>}</b><span>{account.email}</span></span><span className="admin-access-role">Administrator</span></div>) : <p className="admin-profile-note">No administrator accounts were returned.</p>}
          </div>
          <form className="admin-profile-form admin-access-form" onSubmit={event => void grantAdminAccess(event)}>
            <label className="admin-profile-field">Existing VYRO account email<input type="email" value={adminEmail} onChange={event => setAdminEmail(event.target.value)} autoComplete="off" maxLength={190} placeholder="name@example.com" required disabled={saving === 'admin-access'}/></label>
            <label className="admin-profile-field">Your current password<input type="password" value={adminAccessPassword} onChange={event => setAdminAccessPassword(event.target.value)} autoComplete="current-password" maxLength={128} required disabled={saving === 'admin-access'}/></label>
            <p className="admin-profile-note">Your password is checked by the server. The added account’s existing sessions will be revoked; they must sign in again to access admin tools.</p>
            <button type="submit" className="admin-profile-save" disabled={saving === 'admin-access' || !adminEmail.trim() || !adminAccessPassword}>{saving === 'admin-access' ? <><RefreshCw size={13} className="animate-spin"/> Granting access…</> : <><UserPlus size={14}/> Grant administrator access</>}</button>
          </form>
        </section>

        <section className="admin-profile-card admin-panel admin-profile-password"><header className="admin-profile-card-heading"><span className="admin-profile-icon is-blue"><KeyRound size={17}/></span><div><p className="admin-eyebrow">PASSWORD</p><h2>Change password</h2></div></header><p className="admin-profile-description">Use a new password you do not use elsewhere. Updating it revokes all previous sessions.</p><form className="admin-profile-form" onSubmit={event => void changePassword(event)}><label className="admin-profile-field">Current password<input type="password" value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} autoComplete="current-password" required disabled={saving === 'password'}/></label><label className="admin-profile-field">New password<input type="password" value={newPassword} onChange={event => setNewPassword(event.target.value)} autoComplete="new-password" minLength={12} maxLength={128} required disabled={saving === 'password'}/></label><label className="admin-profile-field">Confirm new password<input type="password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} autoComplete="new-password" minLength={12} maxLength={128} required disabled={saving === 'password'}/></label><p className="admin-profile-note">At least 12 characters, with one letter and one number. Your password is hashed by the server.</p><button type="submit" className="admin-profile-save" disabled={saving === 'password'}>{saving === 'password' ? 'Updating…' : 'Update password'}</button></form></section>

        <section className="admin-profile-card admin-panel admin-profile-security"><header className="admin-profile-card-heading"><span className="admin-profile-icon is-green"><BadgeCheck size={17}/></span><div><p className="admin-eyebrow">ACCOUNT SECURITY</p><h2>Session protection</h2></div></header><div className="admin-security-list"><div><span><LockKeyhole size={14}/> Signed admin session</span><b>Active</b></div><div><span><ShieldCheck size={14}/> CSRF validation</span><b>Enabled</b></div><div><span><Clock3 size={14}/> Last sign-in</span><b>{displayDate(profile?.lastLoginAt)}</b></div><div><span><UserRound size={14}/> Other sessions</span><b>{profile?.sessionSecurity.otherSessionsListed ? 'Available' : 'Not individually tracked'}</b></div></div><p className="admin-profile-note">Sessions use a signed, HttpOnly cookie. Password changes revoke previous sessions at every protected account and admin endpoint; this app does not store a session list or last-login timestamp.</p></section>
      </div>
    </>}
  </section>;
}
