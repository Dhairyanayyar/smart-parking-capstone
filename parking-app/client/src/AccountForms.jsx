import { useEffect, useState } from "react";
import { api } from "./api";

function AccountForm({ title, fields, submitLabel, onSubmit }) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setNotice(null);
    try {
      const data = await onSubmit(Object.fromEntries(new FormData(form)));
      setNotice({ message: data.message });
      for (const input of form.querySelectorAll('input[type="password"]')) input.value = "";
    } catch (error) {
      setNotice({ message: error.message, error: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <h2>{title}</h2>
      {notice && <p role={notice.error ? "alert" : "status"}>{notice.message}</p>}
      {fields.map(({ name, label, type = "text", autoComplete, value }) => (
        <div className="field" key={name}>
          <label htmlFor={name}>{label}</label>
          <input id={name} name={name} type={type} autoComplete={autoComplete}
            defaultValue={value} required />
        </div>
      ))}
      <button type="submit" disabled={busy}>{busy ? "Saving…" : submitLabel}</button>
    </form>
  );
}

const newPassword = {
  name: "newPassword", label: "New password", type: "password",
  autoComplete: "new-password"
};

export function Profile({ onUpdated }) {
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/profile").then(({ user }) => setProfile(user))
      .catch((error) => setError(error.message));
  }, []);

  if (error) return <p role="alert">{error}</p>;
  if (!profile) return <p role="status">Loading profile…</p>;

  return (
    <>
      <h1>My Profile</h1>
      <p>Email: {profile.email}</p>
      <AccountForm
        title="Edit name" submitLabel="Save name"
        fields={[
          { name: "firstName", label: "First name", value: profile.first_name },
          { name: "lastName", label: "Last name", value: profile.last_name }
        ]}
        onSubmit={async (fields) => {
          const data = await api("/profile", "PUT", fields);
          setProfile(data.user);
          onUpdated(data.user);
          return data;
        }} />
      <AccountForm title="Change password" submitLabel="Update password"
        fields={[
          { name: "currentPassword", label: "Current password", type: "password",
            autoComplete: "current-password" },
          newPassword
        ]}
        onSubmit={(fields) => api("/profile/password", "PUT", fields)} />
    </>
  );
}

export function PasswordReset({ fromLink, onBack }) {
  const token = new URLSearchParams(window.location.search).get("token");
  return (
    <>
      <button type="button" className="link" onClick={onBack}>Back to sign in</button>
      {fromLink && !token ? (
        <p role="alert">This reset link is missing its token. Request a new link.</p>
      ) : fromLink ? (
        <AccountForm title="Choose a new password" submitLabel="Reset password"
          fields={[newPassword]}
          onSubmit={({ newPassword }) => api("/reset-password", "POST", {
            token, password: newPassword
          })} />
      ) : (
        <AccountForm title="Reset your password" submitLabel="Email reset link"
          fields={[{ name: "email", label: "Email", type: "email", autoComplete: "email" }]}
          onSubmit={(fields) => api("/forgot-password", "POST", fields)} />
      )}
    </>
  );
}
