import api, { errorMessage } from "../api/api";
import { saveSession, clearSession, getSession } from "./session";

export async function login(username, password) {
  try {
    const { data } = await api.post("/api/auth/login", { username, password });
    saveSession({ user: data.user, token: data.token });
    return data.user;
  } catch (err) {
    throw new Error(errorMessage(err, "Sign in failed."), { cause: err });
  }
}

export async function register({ username, password, location }) {
  try {
    await api.post("/api/auth/register", { username, password, location });
  } catch (err) {
    throw new Error(errorMessage(err, "Could not create the account."), { cause: err });
  }
  return login(username, password);
}

export async function updateProfile(patch) {
  const session = getSession();
  try {
    const { data } = await api.post("/api/auth/update", { username: session.user.username, ...patch });
    saveSession({ ...session, user: data.user });
    return data.user;
  } catch (err) {
    throw new Error(errorMessage(err, "Could not update your profile."), { cause: err });
  }
}

export function logout() {
  clearSession();
}
